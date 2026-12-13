import "dotenv/config";
import { Server } from "node:http";
import mongoose from "mongoose";
import { createApp } from "./app";
import { bootstrapContainer } from "./bootstrap";
import { ConfigError, loadConfig } from "./config";

function fail(error: unknown): never {
  console.error("Failed to start:", error instanceof ConfigError ? error.message : error);
  process.exit(1);
}

// Stop accepting connections, let in-flight requests finish, then close the
// database. This is what `docker stop` (SIGTERM) triggers.
function shutDownOnSignals(server: Server): void {
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      console.log(`${signal} received, shutting down.`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    });
  }
}

async function main(): Promise<void> {
  const config = loadConfig();
  const container = await bootstrapContainer(config);
  const app = createApp(container, { corsOrigin: config.corsOrigin });

  const server = app.listen(config.port, (error?: Error) => {
    if (error) {
      fail(error);
    }
    console.log(`API listening on port ${config.port}`);
  });
  shutDownOnSignals(server);
}

main().catch(fail);