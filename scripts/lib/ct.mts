/**
 * Shared commercetools clients for scripts/ (run with `node --env-file=.env.local`).
 * The app itself uses lib/ct/client.ts instead.
 */
import { ClientBuilder } from "@commercetools/ts-client";
import { createApiBuilderFromCtpClient, type ByProjectKeyRequestBuilder } from "@commercetools/platform-sdk";

export function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
}

export const projectKey = need("CTP_PROJECT_KEY");
export const region = need("CTP_REGION");
export const country = need("CTP_COUNTRY");
export const currency = need("CTP_CURRENCY");
export const locale = need("CTP_LOCALE");

/** "CTP" = storefront-bff (what the app uses), "CTP_ADMIN" = admin-setup (scripts only). */
export function apiFor(prefix: "CTP" | "CTP_ADMIN"): ByProjectKeyRequestBuilder {
  const client = new ClientBuilder()
    .withProjectKey(projectKey)
    .withClientCredentialsFlow({
      host: `https://auth.${region}.commercetools.com`,
      projectKey,
      credentials: {
        clientId: need(`${prefix}_CLIENT_ID`),
        clientSecret: need(`${prefix}_CLIENT_SECRET`),
      },
      scopes: need(`${prefix}_SCOPES`).split(/\s+/).filter(Boolean),
      httpClient: fetch,
    })
    .withHttpMiddleware({ host: `https://api.${region}.commercetools.com`, httpClient: fetch })
    .build();
  return createApiBuilderFromCtpClient(client).withProjectKey({ projectKey });
}
