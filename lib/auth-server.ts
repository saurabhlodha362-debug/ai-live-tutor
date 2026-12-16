import { NextRequest } from "next/server";

/**
 * Server-side check that a request carries a valid, live Firebase ID token.
 * Every route that calls the paid Gemini API must call this first — without
 * it, anyone who finds the URL (no login needed) can hit /api/generate etc.
 * directly and burn the API key's quota.
 *
 * Verifies via Identity Toolkit's accounts:lookup (Google verifies the
 * token's signature/expiry server-side) instead of pulling in firebase-admin,
 * which needs a service-account key we don't have configured here.
 */
export async function requireAuth(req: NextRequest): Promise<boolean> {
  const idToken = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!idToken || !apiKey) return false;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { users?: unknown[] };
    return Boolean(data.users?.length);
  } catch {
    return false;
  }
}
