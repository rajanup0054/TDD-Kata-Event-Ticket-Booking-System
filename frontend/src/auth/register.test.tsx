import { screen, within } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { aSession } from "../test/factories";
import {
  EVENTS_HEADING,
  findPageHeading,
  REGISTER_HEADING,
  SIGN_IN_HEADING,
  submitCredentials,
} from "../test/authUi";
import { createFakeApiWithEmptyCatalog, renderApp } from "../test/renderApp";

const CREDENTIALS = { email: "alice@example.com", password: "s3cret-passw0rd" };
const REGISTER_BUTTON = /^create account$/i;

describe("registering", () => {
  it("creates the account, lands on Upcoming events and stores the session", async () => {
    const api = createFakeApiWithEmptyCatalog();
    const session = aSession();
    api.register.mockResolvedValue(session);
    const { user, sessionStore } = renderApp({ route: "/register", api });
    await findPageHeading(REGISTER_HEADING);

    await submitCredentials(user, REGISTER_BUTTON, CREDENTIALS);

    expect(await findPageHeading(EVENTS_HEADING)).toBeInTheDocument();
    expect(api.register).toHaveBeenCalledWith(CREDENTIALS);
    expect(sessionStore.load()).toEqual(session);
  });

  it("shows the server's message in an alert when the email is already registered", async () => {
    const api = createFakeApiWithEmptyCatalog();
    api.register.mockRejectedValue(
      new ApiError("An account with this email already exists.", 409, "EMAIL_ALREADY_REGISTERED"),
    );
    const { user, sessionStore } = renderApp({ route: "/register", api });
    await findPageHeading(REGISTER_HEADING);

    await submitCredentials(user, REGISTER_BUTTON, CREDENTIALS);

    expect(await screen.findByRole("alert")).toHaveTextContent("An account with this email already exists.");
    expect(screen.getByRole("heading", { level: 1, name: REGISTER_HEADING })).toBeInTheDocument();
    expect(sessionStore.load()).toBeNull();
  });

  it("links back to the sign in page", async () => {
    const { user } = renderApp({ route: "/register", api: createFakeApiWithEmptyCatalog() });
    await findPageHeading(REGISTER_HEADING);

    await user.click(within(screen.getByRole("main")).getByRole("link", { name: /sign in/i }));

    expect(await findPageHeading(SIGN_IN_HEADING)).toBeInTheDocument();
  });
});