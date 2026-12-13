import { screen, within } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { GENERIC_MESSAGE } from "../api/errorResponse";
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
const SIGN_IN_BUTTON = /^sign in$/i;

describe("signing in", () => {
  it.each(["/", "/bookings"])("sends a signed-out visitor who opens %s to Sign in", async (route) => {
    renderApp({ route, api: createFakeApiWithEmptyCatalog() });

    expect(await findPageHeading(SIGN_IN_HEADING)).toBeInTheDocument();
  });

  it("signs in, lands on Upcoming events and stores the session", async () => {
    const api = createFakeApiWithEmptyCatalog();
    const session = aSession();
    api.login.mockResolvedValue(session);
    const { user, sessionStore } = renderApp({ route: "/login", api });
    await findPageHeading(SIGN_IN_HEADING);

    await submitCredentials(user, SIGN_IN_BUTTON, CREDENTIALS);

    expect(await findPageHeading(EVENTS_HEADING)).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith(CREDENTIALS);
    expect(sessionStore.load()).toEqual(session);
  });

  it("shows the server's message in an alert and stays on Sign in when the credentials are wrong", async () => {
    const api = createFakeApiWithEmptyCatalog();
    api.login.mockRejectedValue(new ApiError("Invalid email or password.", 401, "INVALID_CREDENTIALS"));
    const { user, sessionStore } = renderApp({ route: "/login", api });
    await findPageHeading(SIGN_IN_HEADING);

    await submitCredentials(user, SIGN_IN_BUTTON, CREDENTIALS);

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(screen.getByRole("heading", { level: 1, name: SIGN_IN_HEADING })).toBeInTheDocument();
    expect(sessionStore.load()).toBeNull();
  });

  it("hides the details of an unexpected failure behind a generic message", async () => {
    const api = createFakeApiWithEmptyCatalog();
    api.login.mockRejectedValue(new Error("connect ECONNREFUSED 10.0.0.5:27017"));
    const { user } = renderApp({ route: "/login", api });
    await findPageHeading(SIGN_IN_HEADING);

    await submitCredentials(user, SIGN_IN_BUTTON, CREDENTIALS);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(GENERIC_MESSAGE);
    expect(alert).not.toHaveTextContent("ECONNREFUSED");
  });

  it("links to the registration page", async () => {
    const { user } = renderApp({ route: "/login", api: createFakeApiWithEmptyCatalog() });
    await findPageHeading(SIGN_IN_HEADING);

    await user.click(within(screen.getByRole("main")).getByRole("link", { name: /create an account/i }));

    expect(await findPageHeading(REGISTER_HEADING)).toBeInTheDocument();
  });

  it.each(["/login", "/register"])("redirects a signed-in user away from %s", async (route) => {
    renderApp({ route, api: createFakeApiWithEmptyCatalog(), session: aSession() });

    expect(await findPageHeading(EVENTS_HEADING)).toBeInTheDocument();
  });
});