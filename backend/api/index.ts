import type { IncomingMessage, ServerResponse } from "node:http";
import type { Express } from "express";
import { createApp } from "../src/app";
import { bootstrapContainer } from "../src/bootstrap";
import { loadConfig } from "../src/config";

async function buildApp(): Promise<Express> {
  const config = loadConfig();
  const container = await bootstrapContainer(config);
  return createApp(container, { corsOrigin: config.corsOrigin });
}

// Kept at module level so warm invocations reuse the app and its MongoDB
// connection. A failed start is not cached, so the next request retries.
let appPromise: Promise<Express> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  appPromise ??= buildApp().catch((error: unknown) => {
    appPromise = undefined;
    throw error;
  });
  const app = await appPromise;
  app(req, res);
}