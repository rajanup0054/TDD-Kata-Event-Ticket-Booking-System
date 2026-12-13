/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  testMatch: ["**/*.test.ts"],
  // The first run may download a mongod binary for mongodb-memory-server.
  testTimeout: 60_000,
  clearMocks: true,
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/server.ts",
    "!src/seed/**",
  ],
  coverageDirectory: "coverage",
};