import { vi } from "vitest";
import { createApiClient, type ApiClient, type FetchLike } from "../api/apiClient";
import { ApiError } from "../api/apiError";

export const BASE_URL = "http://localhost:4000/api";

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

export function textResponse(status: number, text: string): Response {
  return new Response(text, { status });
}

// The factory runs once per request, because a Response body can be read
// only once. A factory that throws simulates a network failure.
export function mockFetch(makeResponse: () => Response = () => jsonResponse(200, {})) {
  return vi.fn<FetchLike>(async () => makeResponse());
}

export type FetchMock = ReturnType<typeof mockFetch>;

export interface RecordedRequest {
  url: URL;
  method: string | undefined;
  headers: Record<string, string>;
  /** Parsed JSON, or undefined when the request had no body. */
  body: unknown;
}

export function lastRequest(fetchMock: FetchMock): RecordedRequest {
  const call = fetchMock.mock.lastCall;
  if (!call) {
    throw new Error("fetch was not called.");
  }
  const [input, init] = call;
  return {
    url: new URL(input),
    method: init?.method,
    headers: (init?.headers ?? {}) as Record<string, string>,
    body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
  };
}

export interface BuildClientOptions {
  token?: string | null;
  baseUrl?: string;
  respond?: () => Response;
}

export function buildClient({ token = null, baseUrl = BASE_URL, respond }: BuildClientOptions = {}) {
  let currentToken = token;
  const fetchImpl = mockFetch(respond);
  const onUnauthorized = vi.fn<() => void>();
  const client: ApiClient = createApiClient({
    baseUrl,
    getToken: () => currentToken,
    onUnauthorized,
    fetchImpl,
  });
  return {
    client,
    fetchImpl,
    onUnauthorized,
    setToken(next: string | null) {
      currentToken = next;
    },
  };
}

// Fails the test, rather than passing silently, when the promise resolves
// or rejects with something other than an ApiError.
export async function apiErrorFrom(pending: Promise<unknown>): Promise<ApiError> {
  try {
    await pending;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error("Expected the request to be rejected with an ApiError, but it resolved.");
}