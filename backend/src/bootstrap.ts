import mongoose from "mongoose";
import { Container, createContainer } from "./compositionRoot";
import { AppConfig } from "./config";
import { SystemClock } from "./infrastructure/clock/systemClock";

const BCRYPT_COST = 10;

export async function bootstrapContainer(config: AppConfig): Promise<Container> {
  await mongoose.connect(config.mongodbUri);
  const container = createContainer({
    jwtSecret: config.jwtSecret,
    jwtExpiresIn: config.jwtExpiresIn,
    bcryptCost: BCRYPT_COST,
    clock: new SystemClock(),
  });
  // Unique indexes build in the background; waiting means the first
  // duplicate-key request cannot slip past an index that does not exist yet.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  return container;
}