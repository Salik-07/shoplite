import "server-only";
import { ClientBuilder } from "@commercetools/ts-client";
import {
  createApiBuilderFromCtpClient,
  type ByProjectKeyRequestBuilder,
} from "@commercetools/platform-sdk";
import { env } from "@/lib/env";

/**
 * The one commercetools client for the storefront (the `storefront-bff` API client).
 *
 * Client-credentials flow: the SDK trades the client ID + secret for an OAuth
 * access token at the auth host, caches it, and refreshes it when it expires.
 * Every request then goes to the API host with `Authorization: Bearer <token>`.
 *
 * Usage (only inside lib/ct/*): `ct().categories().get().execute()`
 */
let apiRoot: ByProjectKeyRequestBuilder | undefined;

export function ct(): ByProjectKeyRequestBuilder {
  if (apiRoot) return apiRoot;

  const { CTP_PROJECT_KEY, CTP_REGION, CTP_CLIENT_ID, CTP_CLIENT_SECRET, CTP_SCOPES } = env();

  const client = new ClientBuilder()
    .withProjectKey(CTP_PROJECT_KEY)
    .withClientCredentialsFlow({
      host: `https://auth.${CTP_REGION}.commercetools.com`,
      projectKey: CTP_PROJECT_KEY,
      credentials: { clientId: CTP_CLIENT_ID, clientSecret: CTP_CLIENT_SECRET },
      scopes: CTP_SCOPES.split(/\s+/).filter(Boolean),
      httpClient: fetch,
    })
    .withHttpMiddleware({
      host: `https://api.${CTP_REGION}.commercetools.com`,
      httpClient: fetch,
    })
    .build();

  apiRoot = createApiBuilderFromCtpClient(client).withProjectKey({
    projectKey: CTP_PROJECT_KEY,
  });
  return apiRoot;
}
