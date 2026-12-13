export interface AppConfig {
  port: number;
  mongodbUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin: string;
}

// Not a DomainError: a bad configuration stops the process at startup and
// never becomes an HTTP response.
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

const DEFAULT_PORT = "4000";
const DEFAULT_JWT_EXPIRES_IN = "1d";
const DEFAULT_CORS_ORIGIN = "http://localhost:5173";
const MAX_PORT = 65535;

// A blank value counts as absent, because .env files often contain "PORT=".
function readVariable(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

function parsePort(text: string): number {
  const port = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isInteger(port) || port < 1 || port > MAX_PORT) {
    throw new ConfigError(`PORT must be a whole number between 1 and ${MAX_PORT}.`);
  }
  return port;
}

// Messages name variables but never echo values: a Mongo URI usually
// embeds credentials.
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const mongodbUri = readVariable(env, "MONGODB_URI");
  const jwtSecret = readVariable(env, "JWT_SECRET");

  if (mongodbUri === undefined || jwtSecret === undefined) {
    const missing = [
      mongodbUri === undefined ? "MONGODB_URI" : null,
      jwtSecret === undefined ? "JWT_SECRET" : null,
    ].filter((name) => name !== null);
    throw new ConfigError(`Missing required environment variable(s): ${missing.join(", ")}.`);
  }

  return {
    port: parsePort(readVariable(env, "PORT") ?? DEFAULT_PORT),
    mongodbUri,
    jwtSecret,
    jwtExpiresIn: readVariable(env, "JWT_EXPIRES_IN") ?? DEFAULT_JWT_EXPIRES_IN,
    corsOrigin: readVariable(env, "CORS_ORIGIN") ?? DEFAULT_CORS_ORIGIN,
  };
}