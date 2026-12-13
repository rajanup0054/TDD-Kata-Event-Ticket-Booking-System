import { DomainError } from "../../src/domain/errors";

// Asserts both the class and the machine-readable code, because the HTTP
// error mapper will key off the code.
export function expectDomainError(
  action: () => unknown,
  errorClass: new () => DomainError,
  code: string,
): void {
  let thrown: unknown;
  try {
    action();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(errorClass);
  expect(thrown).toHaveProperty("code", code);
}