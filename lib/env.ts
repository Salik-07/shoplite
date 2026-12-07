import "server-only";
import { z } from "zod";

/**
 * Server-only environment, validated once on first use.
 *
 * Validation is lazy (inside `env()`, not at import time) so that `next build`
 * and pages that don't touch commercetools still work before `.env.local` is filled in.
 * The error lists which variables are wrong, never their values.
 */
const schema = z.object({
  CTP_PROJECT_KEY: z.string().min(1),
  CTP_REGION: z.string().min(1), // e.g. us-central1.gcp
  CTP_CLIENT_ID: z.string().min(1),
  CTP_CLIENT_SECRET: z.string().min(1),
  CTP_SCOPES: z.string().min(1), // space-separated, e.g. "view_products:key manage_orders:key"
  CTP_LOCALE: z.string().min(2), // e.g. en-US
  CTP_COUNTRY: z.string().length(2), // e.g. US
  CTP_CURRENCY: z.string().length(3), // e.g. USD
  SESSION_SECRET: z.string().min(32),
  EXTENSION_SECRET: z.string().min(16),
  ADMIN_TOKEN: z.string().min(16), // password for /admin/events
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      `Invalid or missing environment variables (check .env.local):\n${z.prettifyError(result.error)}`,
    );
  }
  cached = result.data;
  return cached;
}
