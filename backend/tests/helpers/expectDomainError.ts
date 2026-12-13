import { DomainError } from "../../src/domain/errors";

type DomainErrorClass = new () => DomainError;

function captureThrown(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  return undefined;
}

export async function captureRejection(action: () => Promise<unknown>): Promise<unknown> {
  try {
    await action();
  } catch (error) {
    return error;
  }
  return undefined;
}

// Asserts both the class and the machine-readable code, because the HTTP
// error mapper will key off the code.
function assertDomainError(thrown: unknown, errorClass: DomainErrorClass, code: string): void {
  expect(thrown).toBeInstanceOf(errorClass);
  expect(thrown).toHaveProperty("code", code);
}

export function expectDomainError(
  action: () => unknown,
  errorClass: DomainErrorClass,
  code: string,
): void {
  assertDomainError(captureThrown(action), errorClass, code);
}

export async function expectDomainErrorAsync(
  action: () => Promise<unknown>,
  errorClass: DomainErrorClass,
  code: string,
): Promise<void> {
  assertDomainError(await captureRejection(action), errorClass, code);
}