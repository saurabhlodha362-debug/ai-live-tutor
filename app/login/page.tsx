"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const { signIn } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignIn = async () => {
    setError("");
    setLoading(true);
    try {
      await signIn();
    } catch (err) {
      console.error(err);
      setError("Couldn't sign in. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="relative flex items-center justify-center min-h-screen bg-background px-4 overflow-hidden">
      {/* ambient background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-accent/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>

      <ThemeToggle className="absolute top-6 right-6" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-sm z-10"
      >
        <Card className="p-10 flex flex-col items-center text-center shadow-soft-lg">
          <div className="w-14 h-14 rounded-2xl bg-accent/10 flex items-center justify-center mb-5">
            <Sparkles className="text-accent" size={26} />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight mb-1.5">
            AI Live Tutor
          </h1>
          <p className="text-sm text-muted mb-8 text-balance">
            Your personal tutor that explains, draws, and quizzes — live.
          </p>

          <Button
            onClick={handleSignIn}
            disabled={loading}
            size="lg"
            className="w-full"
          >
            <GoogleIcon />
            {loading ? "Signing in…" : "Continue with Google"}
          </Button>

          {error && (
            <p className="text-xs text-red-500 mt-4">{error}</p>
          )}
        </Card>

        <p className="text-center text-xs text-muted mt-6">
          By continuing, you agree to our Terms & Privacy Policy.
        </p>
      </motion.div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.9 6.1 29.7 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.6 16 19 13 24 13c3.1 0 5.8 1.1 8 3l5.7-5.7C34.9 6.1 29.7 4 24 4c-7.4 0-13.8 4.2-17.7 10.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.6 0 10.6-1.9 14.5-5.2l-6.7-5.7C29.7 34.9 27 36 24 36c-5.3 0-9.7-3.4-11.3-8l-6.6 5.1C9.9 39.6 16.4 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.5.001 0 .001 0 0 0l6.7 5.7C37.5 40.1 44 35 44 24c0-1.3-.1-2.7-.4-3.5z"
      />
    </svg>
  );
}
