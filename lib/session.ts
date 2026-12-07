import "server-only";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";
import { env } from "@/lib/env";

/**
 * What we keep in the encrypted, httpOnly session cookie.
 * Only IDs: the cart and customer themselves always come fresh from commercetools.
 */
export type SessionData = {
  cartId?: string;
  customerId?: string;
};

function sessionOptions(): SessionOptions {
  return {
    password: env().SESSION_SECRET,
    cookieName: "shoplite_session",
    cookieOptions: {
      httpOnly: true, // JavaScript in the browser can't read it
      secure: process.env.NODE_ENV === "production", // HTTPS only on Vercel
      sameSite: "lax",
      path: "/",
    },
  };
}

/**
 * Read the session anywhere on the server (inside <Suspense>, since it reads cookies).
 * Only call `session.save()` / `session.destroy()` from a Server Action or Route Handler:
 * Next.js doesn't allow Server Components to write cookies.
 */
export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}
