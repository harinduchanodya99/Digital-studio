import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const projectId = process.env.FIREBASE_PROJECT_ID;
const ownerUid = process.env.PRIMARY_OWNER_UID;

if (!projectId || !ownerUid || !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error(
    "Set FIREBASE_PROJECT_ID, PRIMARY_OWNER_UID, and GOOGLE_APPLICATION_CREDENTIALS before running this script.",
  );
}
const configuredProjectId = projectId;
const configuredOwnerUid = ownerUid;

initializeApp({ credential: applicationDefault(), projectId: configuredProjectId });

const auth = getAuth();
const database = getFirestore();

const starterContent = {
  services: [
    ["website-development", "Website development", "Fast, thoughtful websites that turn curious visitors into customers."],
    ["graphic-design", "Graphic design", "Distinctive visual identities and graphics that feel like your brand."],
    ["social-media-design", "Social media post design", "Scroll-stopping social posts, designed to work together."],
    ["youtube-thumbnails", "YouTube thumbnail design", "Clear, compelling thumbnails that earn the next click."],
    ["video-editing", "Video editing", "Polished stories, cut with intention and ready to share."],
    ["youtube-shorts", "YouTube Shorts editing", "Short-form edits shaped for vertical screens and quick attention."],
    ["digital-products", "Digital product creation", "Useful templates, guides, and digital products made with care."],
  ],
  pricing: [
    ["one-page-website", "One-page website", "A focused, beautiful home for your business.", 7500],
    ["business-website", "Business website", "A complete multi-page website for growing teams.", 10000],
    ["social-media-designs", "Five social media designs", "A coordinated set of five branded posts.", 2000],
    ["short-videos", "Five short videos", "Five edited vertical videos, ready to publish.", 3000],
  ],
  portfolio: [
    ["sample-website-concept", "Modern business website concept", "A sample website direction showing a clean, confident digital presence for a local business.", "Website"],
    ["sample-visual-identity", "Bright visual identity concept", "A sample graphic design direction exploring color, typography, and a consistent brand system.", "Graphic design"],
    ["sample-short-video", "Short-form video edit concept", "A sample video editing concept for a vertical social campaign, presented as illustrative studio work.", "Video editing"],
  ],
};

async function seedStarterContent() {
  const batch = database.batch();
  const definitions = [
    ...starterContent.services.map(([id, name, description], order) => ({
      collection: "services",
      id,
      data: { name, description, enabled: true, order, createdAt: FieldValue.serverTimestamp() },
    })),
    ...starterContent.pricing.map(([id, name, description, price], order) => ({
      collection: "pricing",
      id,
      data: {
        name,
        description,
        price: Number(price),
        currency: "LKR",
        featured: id === "business-website",
        enabled: true,
        order,
        createdAt: FieldValue.serverTimestamp(),
      },
    })),
    ...starterContent.portfolio.map(([id, name, description, category], order) => ({
      collection: "portfolio",
      id,
      data: {
        name,
        description,
        category,
        sample: true,
        enabled: true,
        order,
        createdAt: FieldValue.serverTimestamp(),
      },
    })),
  ];

  for (const item of definitions) {
    const reference = database.doc(`${item.collection}/${item.id}`);
    const existing = await reference.get();
    if (!existing.exists) batch.set(reference, item.data);
  }
  await batch.commit();
}

async function initializePrimaryOwner() {
  const user = await auth.getUser(configuredOwnerUid);
  if (!user.emailVerified) {
    throw new Error("The configured primary owner must have a verified email address.");
  }

  const existing = await database.doc(`users/${configuredOwnerUid}`).get();
  if (existing.exists && existing.data()?.role === "OWNER") {
    await seedStarterContent();
    console.log("The configured primary owner is already initialized.");
    return;
  }

  await auth.setCustomUserClaims(configuredOwnerUid, {
    ...user.customClaims,
    role: "OWNER",
    accountStatus: "ACTIVE",
  });
  await database.doc(`users/${configuredOwnerUid}`).set(
    {
      uid: configuredOwnerUid,
      email: user.email ?? "",
      emailLower: user.email?.toLowerCase() ?? "",
      name: user.displayName ?? "",
      nameLower: user.displayName?.toLowerCase() ?? "",
      role: "OWNER",
      accountStatus: "ACTIVE",
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: existing.data()?.createdAt ?? FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await seedStarterContent();

  console.log(`Initialized the verified primary owner account (${configuredOwnerUid}) and starter website content.`);
}

initializePrimaryOwner().catch((error: unknown) => {
  console.error("Owner initialization failed:", error);
  process.exitCode = 1;
});
