import { Clock } from "../../src/application/ports/clock";
import { NOW } from "./builders";

export class FakeClock implements Clock {
  constructor(private current: Date = NOW) {}

  now(): Date {
    // A copy, so a caller mutating the result cannot move the clock.
    return new Date(this.current.getTime());
  }

  advanceBy(milliseconds: number): void {
    this.current = new Date(this.current.getTime() + milliseconds);
  }

  setTo(instant: Date): void {
    this.current = new Date(instant.getTime());
  }
}