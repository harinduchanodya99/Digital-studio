import { createHash } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import {
  FieldValue,
  Timestamp,
  getFirestore,
} from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { defineString } from "firebase-functions/params";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";

initializeApp();

const database = getFirestore();
const primaryOwnerUid = defineString("PRIMARY_OWNER_UID");
const roles = ["OWNER", "ADMIN", "CUSTOMER"] as const;
type UserRole = (typeof roles)[number];

async function requireRole(request: CallableRequest<unknown>, allowed: UserRole[]) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const { role, accountStatus } = request.auth.token;
  const profile = await database.doc(`users/${request.auth.uid}`).get();
  if (
    accountStatus !== "ACTIVE" ||
    !allowed.includes(role as UserRole) ||
    !profile.exists ||
    profile.data()?.accountStatus !== "ACTIVE" ||
    profile.data()?.role !== role
  ) {
    throw new HttpsError("permission-denied", "You do not have permission to perform this action.");
  }
  return request.auth;
}

function text(value: unknown, maximum: number) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

export const initializeProfile = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const authContext = request.auth;
  const userRef = database.doc(`users/${authContext.uid}`);
  const [userRecord, profile] = await Promise.all([
    getAuth().getUser(authContext.uid),
    userRef.get(),
  ]);
  if (profile.exists) {
    const data = profile.data();
    const profileRole = data?.role;
    const profileStatus = data?.accountStatus;
    const nameLower = text(data?.name, 100).toLowerCase();
    if (
      userRecord.customClaims?.role !== profileRole ||
      userRecord.customClaims?.accountStatus !== profileStatus
    ) {
      await getAuth().setCustomUserClaims(authContext.uid, {
        ...userRecord.customClaims,
        role: profileRole,
        accountStatus: profileStatus,
      });
    }
    if (data?.nameLower !== nameLower) {
      await userRef.update({ nameLower });
    }
    return { initialized: false };
  }

  const currentRole = authContext.token.role;
  const role: UserRole = roles.includes(currentRole as UserRole)
    ? (currentRole as UserRole)
    : "CUSTOMER";
  const accountStatus = authContext.token.accountStatus === "DISABLED" ? "DISABLED" : "ACTIVE";
  await userRef.create({
    uid: authContext.uid,
    email: userRecord.email ?? "",
    emailLower: userRecord.email?.toLowerCase() ?? "",
    name: text(request.data?.name, 100) || userRecord.displayName || "",
    nameLower: (text(request.data?.name, 100) || userRecord.displayName || "").toLowerCase(),
    role,
    accountStatus,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  if (!userRecord.customClaims?.role) {
    await getAuth().setCustomUserClaims(authContext.uid, { role, accountStatus });
  }
  return { initialized: true };
});

export const submitEnquiry = onCall(async (request) => {
  const name = text(request.data?.name, 100);
  const email = text(request.data?.email, 254).toLowerCase();
  const whatsapp = text(request.data?.whatsapp, 30);
  const service = text(request.data?.service, 100);
  const description = text(request.data?.description, 3000);
  const honeypot = text(request.data?.website, 200);

  if (honeypot) return { submitted: true };
  if (
    name.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    whatsapp.length < 7 ||
    !service ||
    description.length < 10
  ) {
    throw new HttpsError("invalid-argument", "Please check your details and project description.");
  }
  if (request.auth) {
    const profile = await database.doc(`users/${request.auth.uid}`).get();
    if (
      request.auth.token.accountStatus !== "ACTIVE" ||
      !profile.exists ||
      profile.data()?.accountStatus !== "ACTIVE" ||
      profile.data()?.role !== request.auth.token.role
    ) {
      throw new HttpsError("permission-denied", "This account is currently inactive.");
    }
  }

  const networkAddress = request.rawRequest.ip ?? "unknown";
  const actor = request.auth?.uid ?? networkAddress;
  const actorHash = createHash("sha256").update(actor).digest("hex");
  const window = Math.floor(Date.now() / (60 * 60 * 1000));
  const limitRef = database.doc(`rateLimits/${actorHash}`);
  const allowed = await database.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(limitRef);
    const currentCount = snapshot.data()?.window === window ? Number(snapshot.data()?.count ?? 0) : 0;
    if (currentCount >= 5) return false;
    transaction.set(limitRef, { window, count: currentCount + 1, expiresAt: Timestamp.fromMillis((window + 2) * 60 * 60 * 1000) });
    return true;
  });
  if (!allowed) throw new HttpsError("resource-exhausted", "Please wait before submitting another enquiry.");

  await database.collection("enquiries").add({
    name,
    email,
    whatsapp,
    service,
    description,
    status: "New",
    userId: request.auth?.uid ?? null,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { submitted: true };
});

export const manageUserAccess = onCall(async (request) => {
  const actor = await requireRole(request, ["OWNER"]);
  const uid = text(request.data?.uid, 128);
  const requestedRole = text(request.data?.role, 20);
  const requestedStatus = text(request.data?.accountStatus, 20);
  const ownerUid = primaryOwnerUid.value();

  if (!uid || uid === actor.uid || uid === ownerUid) {
    throw new HttpsError("failed-precondition", "The primary owner and your own account cannot be changed here.");
  }
  if (!["ADMIN", "CUSTOMER"].includes(requestedRole) || !["ACTIVE", "DISABLED"].includes(requestedStatus)) {
    throw new HttpsError("invalid-argument", "Choose a valid role and account status.");
  }

  const [user, profile] = await Promise.all([
    getAuth().getUser(uid),
    database.doc(`users/${uid}`).get(),
  ]);
  if (!profile.exists) throw new HttpsError("not-found", "Registered user not found.");
  if (user.customClaims?.role === "OWNER" || profile.data()?.role === "OWNER") {
    throw new HttpsError("failed-precondition", "An owner account cannot be changed.");
  }

  await getAuth().setCustomUserClaims(uid, {
    ...user.customClaims,
    role: requestedRole,
    accountStatus: requestedStatus,
  });
  await profile.ref.update({
    role: requestedRole,
    accountStatus: requestedStatus,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await getAuth().revokeRefreshTokens(uid);
  return { updated: true };
});

export const searchUsers = onCall(async (request) => {
  await requireRole(request, ["OWNER"]);
  const query = text(request.data?.query, 100).toLowerCase();
  if (query.length < 2) return { users: [] };
  const users = database.collection("users");
  const [emailMatches, nameMatches] = await Promise.all([
    users.orderBy("emailLower").startAt(query).endAt(`${query}\uf8ff`).limit(20).get(),
    users.orderBy("nameLower").startAt(query).endAt(`${query}\uf8ff`).limit(20).get(),
  ]);
  const matches = new Map(
    [...emailMatches.docs, ...nameMatches.docs].map((document) => [document.id, document]),
  );
  return {
    users: [...matches.values()].slice(0, 20).map((document) => {
      const { uid, name, email, role, accountStatus } = document.data();
      return { uid, name, email, role, accountStatus };
    }),
  };
});

export const getDashboardStats = onCall(async (request) => {
  await requireRole(request, ["OWNER", "ADMIN"]);
  const counts = await Promise.all([
    database.collection("users").count().get(),
    database.collection("services").where("enabled", "==", true).count().get(),
    database.collection("services").where("enabled", "==", false).count().get(),
    database.collection("pricing").where("enabled", "==", true).count().get(),
    database.collection("pricing").where("enabled", "==", false).count().get(),
    database.collection("portfolio").count().get(),
    database.collection("enquiries").count().get(),
  ]);
  const [
    userCount,
    serviceCount,
    disabledServiceCount,
    pricingCount,
    disabledPricingCount,
    portfolioCount,
    enquiryCount,
  ] = counts.map((result) => result.data().count);
  let adminCount: number | null = null;
  if (request.auth?.token.role === "OWNER") {
    const admins = await database.collection("users").where("role", "==", "ADMIN").count().get();
    adminCount = admins.data().count;
  }
  return {
    userCount,
    serviceCount,
    disabledServiceCount,
    pricingCount,
    disabledPricingCount,
    portfolioCount,
    enquiryCount,
    adminCount,
  };
});
