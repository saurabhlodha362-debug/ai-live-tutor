"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { usePathname, useRouter } from "next/navigation";
import { auth, signInWithGoogle, signOutUser, completeGoogleRedirect } from "@/lib/firebase";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!auth) {
      // Firebase not configured yet — treat as signed out rather than crash.
      setLoading(false);
      return;
    }
    // Picks up the user after signInWithGoogle's redirect comes back.
    completeGoogleRedirect().catch((err) => console.error("redirect sign-in failed", err));
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
      // ProtectedRoute handles the signed-out case; this only handles landing
      // back on /login after signInWithGoogle's redirect completes.
      if (firebaseUser && pathname === "/login") router.replace("/dashboard");
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = async () => {
    await signInWithGoogle(); // navigates away to Google; resolves only on failure
  };

  const signOut = async () => {
    await signOutUser();
    router.push("/login");
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
