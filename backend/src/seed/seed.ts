import "dotenv/config";
import mongoose from "mongoose";
import { bootstrapContainer } from "../bootstrap";
import { ConfigError, loadConfig } from "../config";
import { AdminCredentials, seedDatabase } from "./seedDatabase";

const MIN_ADMIN_PASSWORD_LENGTH = 8;

function loadAdminCredentials(env: NodeJS.ProcessEnv): AdminCredentials {
  const email = env.SEED_ADMIN_EMAIL?.trim();
  const password = env.SEED_ADMIN_PASSWORD?.trim();
  if (!email || !password) {
    throw new ConfigError("Missing required environment variable(s): SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD.");
  }
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new ConfigError(`SEED_ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`);
  }
  return { email, password };
}

async function main(): Promise<void> {
  const config = loadConfig();
  const admin = loadAdminCredentials(process.env);
  const container = await bootstrapContainer(config);

  const report = await seedDatabase(container, admin, new Date());

  console.log(
    `Admin ${report.adminCreated ? "created" : "already present"}; ` +
      `${report.eventsCreated} events created, ${report.eventsAlreadyPresent} already present.`,
  );
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error instanceof ConfigError ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());