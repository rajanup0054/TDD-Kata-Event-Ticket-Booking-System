import { screen, within } from "@testing-library/react";
import { findPageHeading, SIGN_IN_HEADING } from "../test/authUi";
import { aSession, aUser, anAdmin } from "../test/factories";
import { createFakeApiWithEmptyCatalog, renderApp } from "../test/renderApp";

describe("Navbar", () => {
  it("shows the signed-in user's email and a Log out button, without an admin badge", async () => {
    const session = aSession({ user: aUser({ email: "alice@example.com" }) });
    renderApp({ api: createFakeApiWithEmptyCatalog(), session });

    const header = within(await screen.findByRole("banner"));

    expect(header.getByText("alice@example.com")).toBeInTheDocument();
    expect(header.getByRole("button", { name: /log out/i })).toBeInTheDocument();
    expect(header.queryByText("Admin")).not.toBeInTheDocument();
  });

  it("marks an admin", async () => {
    renderApp({ api: createFakeApiWithEmptyCatalog(), session: aSession({ user: anAdmin() }) });

    const header = within(await screen.findByRole("banner"));

    expect(header.getByText("Admin")).toBeInTheDocument();
  });

  it("offers no Log out button when signed out", async () => {
    renderApp({ api: createFakeApiWithEmptyCatalog() });
    await findPageHeading(SIGN_IN_HEADING);

    expect(screen.queryByRole("button", { name: /log out/i })).not.toBeInTheDocument();
  });
});