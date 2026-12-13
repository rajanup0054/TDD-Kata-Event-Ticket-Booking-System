import { AppConfig, ConfigError, loadConfig } from "../src/config";

const MONGODB_URI = "mongodb+srv://app-user:hunter2-db-password@cluster0.example.mongodb.net/events";
const JWT_SECRET = "test-secret-that-is-at-least-32-characters";

type Env = Record<string, string | undefined>;

const REQUIRED: Env = { MONGODB_URI, JWT_SECRET };

function envWith(overrides: Env = {}): Env {
  return { ...REQUIRED, ...overrides };
}

// Fails the test, rather than passing silently, when loadConfig does not throw.
function configErrorFor(env: Env): ConfigError {
  try {
    loadConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return error as ConfigError;
  }
  throw new Error("Expected loadConfig to throw a ConfigError, but it returned.");
}

describe("loadConfig", () => {
  it("reads every variable when all are set", () => {
    const config = loadConfig(
      envWith({ PORT: "8080", JWT_EXPIRES_IN: "2h", CORS_ORIGIN: "https://tickets.example.com" }),
    );

    expect(config).toEqual<AppConfig>({
      port: 8080,
      mongodbUri: MONGODB_URI,
      jwtSecret: JWT_SECRET,
      jwtExpiresIn: "2h",
      corsOrigin: "https://tickets.example.com",
    });
  });

  it("applies the defaults when only the required variables are set", () => {
    expect(loadConfig(envWith())).toEqual<AppConfig>({
      port: 4000,
      mongodbUri: MONGODB_URI,
      jwtSecret: JWT_SECRET,
      jwtExpiresIn: "1d",
      corsOrigin: "http://localhost:5173",
    });
  });

  it("uses the defaults for optional variables that are present but blank", () => {
    const config = loadConfig(envWith({ PORT: "", JWT_EXPIRES_IN: "   ", CORS_ORIGIN: "" }));

    expect(config).toMatchObject({
      port: 4000,
      jwtExpiresIn: "1d",
      corsOrigin: "http://localhost:5173",
    });
  });

  it("trims whitespace around values", () => {
    const config = loadConfig(
      envWith({ MONGODB_URI: `  ${MONGODB_URI}  `, JWT_SECRET: `\t${JWT_SECRET}\n`, PORT: " 5000 " }),
    );

    expect(config).toMatchObject({ mongodbUri: MONGODB_URI, jwtSecret: JWT_SECRET, port: 5000 });
  });

  describe("required variables", () => {
    it.each(["MONGODB_URI", "JWT_SECRET"])("fails fast naming %s when it is missing", (name) => {
      const error = configErrorFor(envWith({ [name]: undefined }));

      expect(error.message).toContain(name);
    });

    it.each([
      ["MONGODB_URI", ""],
      ["MONGODB_URI", "   "],
      ["JWT_SECRET", ""],
      ["JWT_SECRET", "   "],
    ])("treats %s set to %p as missing", (name, value) => {
      const error = configErrorFor(envWith({ [name]: value }));

      expect(error.message).toContain(name);
    });

    it("names every missing required variable in one error", () => {
      const error = configErrorFor({});

      expect(error.message).toContain("MONGODB_URI");
      expect(error.message).toContain("JWT_SECRET");
    });
  });

  describe("PORT", () => {
    it.each([
      ["1", 1],
      ["3000", 3000],
      ["65535", 65535],
    ])("accepts %p", (value, expected) => {
      expect(loadConfig(envWith({ PORT: value })).port).toBe(expected);
    });

    it.each(["abc", "0", "-5", "80.5", "65536", "3000abc", "1e3"])(
      "rejects %p with a ConfigError naming PORT",
      (value) => {
        const error = configErrorFor(envWith({ PORT: value }));

        expect(error.message).toContain("PORT");
      },
    );
  });

  it("never puts secret values in an error message", () => {
    const error = configErrorFor(envWith({ PORT: "abc" }));

    expect(error.message).not.toContain(JWT_SECRET);
    expect(error.message).not.toContain("hunter2-db-password");
  });
});