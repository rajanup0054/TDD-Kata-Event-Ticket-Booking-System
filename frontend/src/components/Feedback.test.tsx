import { render, screen } from "@testing-library/react";
import { ErrorAlert, LoadingNotice } from "./Feedback";

describe("ErrorAlert", () => {
  it("announces its message as an alert", () => {
    render(<ErrorAlert message="Something broke." />);

    expect(screen.getByRole("alert")).toHaveTextContent("Something broke.");
  });
});

describe("LoadingNotice", () => {
  it("announces a default label as a status", () => {
    render(<LoadingNotice />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  });

  it("shows a custom label", () => {
    render(<LoadingNotice label="Loading events…" />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading events…");
  });
});