import {
  createContext,
  type FormEvent,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { auth, functions } from "./firebase";
import type { AccountStatus, Role } from "./types";

interface Session {
  user: User | null;
  role: Role | null;
  accountStatus: AccountStatus | null;
  loading: boolean;
  configured: boolean;
  register: (name: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshClaims: () => Promise<void>;
}

const AuthContext = createContext<Session | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatus | null>(null);
  const [loading, setLoading] = useState(Boolean(auth));

  useEffect(() => {
    if (!auth) return;
    return onIdTokenChanged(auth, async (current) => {
      setUser(current);
      if (current) {
        const token = await current.getIdTokenResult();
        const claimedRole = token.claims.role;
        setRole(
          claimedRole === "OWNER" || claimedRole === "ADMIN" || claimedRole === "CUSTOMER"
            ? claimedRole
            : null,
        );
        setAccountStatus(token.claims.accountStatus === "DISABLED" ? "DISABLED" : "ACTIVE");
      } else {
        setRole(null);
        setAccountStatus(null);
      }
      setLoading(false);
    });
  }, []);

  const value = useMemo<Session>(
    () => ({
      user,
      role,
      accountStatus,
      loading,
      configured: Boolean(auth && functions),
      register: async (name, email, password) => {
        if (!auth || !functions) throw new Error("Firebase is not configured.");
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: name.trim() });
        const initializeProfile = httpsCallable(functions, "initializeProfile");
        await initializeProfile({ name: name.trim() });
        await credential.user.getIdToken(true);
      },
      login: async (email, password) => {
        if (!auth || !functions) throw new Error("Firebase is not configured.");
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const initializeProfile = httpsCallable(functions, "initializeProfile");
        await initializeProfile({ name: credential.user.displayName ?? "" });
        await credential.user.getIdToken(true);
      },
      logout: async () => {
        if (!auth) return;
        await signOut(auth);
      },
      resetPassword: async (email) => {
        if (!auth) throw new Error("Firebase is not configured.");
        await sendPasswordResetEmail(auth, email.trim());
      },
      refreshClaims: async () => {
        if (auth?.currentUser) await auth.currentUser.getIdToken(true);
      },
    }),
    [accountStatus, loading, role, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

export function AuthForm({
  mode,
  onSuccess,
}: {
  mode: "login" | "register" | "reset";
  onSuccess?: () => void;
}) {
  const { login, register, resetPassword, configured } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (mode === "register") await register(name, email, password);
      else if (mode === "login") await login(email, password);
      else {
        await resetPassword(email);
        setMessage("If an account exists for this address, a reset link is on its way.");
      }
      onSuccess?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      {!configured && <div className="notice">Connect Firebase to enable account features.</div>}
      {mode === "register" && (
        <label>
          Full name
          <input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
      )}
      <label>
        Email address
        <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {mode !== "reset" && (
        <label>
          Password
          <input required type="password" minLength={8} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="form-success" role="status">{message}</p>}
      <button className="button button-primary button-full" disabled={busy || !configured}>
        {busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}
      </button>
    </form>
  );
}
