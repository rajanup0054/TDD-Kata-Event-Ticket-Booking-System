import { screen } from "@testing-library/react";
import { aSession } from "../test/factories";
import { EVENTS_HEADING, findPageHeading, SIGN_IN_HEADING } from "../test/authUi";
import { createFakeApiWithEmptyCatalog, renderApp } from "../test/renderApp";

describe("the session", () => {
  it("is cleared by Log out, which returns the user to Sign in", async () => {
    const { user, sessionStore } = renderApp({
      api: createFakeApiWithEmptyCatalog(),
      session: aSession(),
    });
    await findPageHeading(EVENTS_HEADING);
    expect(sessionStore.load()).not.toBeNull();

    await user.click(screen.getByRole("button", { name: /log out/i }));

    expect(await findPageHeading(SIGN_IN_HEADING)).toBeInTheDocument();
    expect(sessionStore.load()).toBeNull();
  });

  it("ends when the API layer reports an expired session", async () => {
    const { sessionStore, expireSession } = renderApp({
      api: createFakeApiWithEmptyCatalog(),
      session: aSession(),
    });
    await findPageHeading(EVENTS_HEADING);

    expireSession();

    expect(await findPageHeading(SIGN_IN_HEADING)).toBeInTheDocument();
    expect(sessionStore.load()).toBeNull();
  });

  it("is what the API layer sends as its token, and nothing once signed out", async () => {
    const session = aSession();
    const { user, getToken } = renderApp({ api: createFakeApiWithEmptyCatalog(), session });
    await findPageHeading(EVENTS_HEADING);
    expect(getToken()).toBe(session.token);

    await user.click(screen.getByRole("button", { name: /log out/i }));

    await findPageHeading(SIGN_IN_HEADING);
    expect(getToken()).toBeNull();
  });
});