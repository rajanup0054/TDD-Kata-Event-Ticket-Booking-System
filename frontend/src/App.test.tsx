import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

describe("App placeholder", () => {
  it("renders the page heading and a disabled sold-out button", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: /event tickets/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled();
  });

  it("accepts typing in the search field", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/search events/i), "jazz");

    expect(screen.getByLabelText(/search events/i)).toHaveValue("jazz");
  });
});