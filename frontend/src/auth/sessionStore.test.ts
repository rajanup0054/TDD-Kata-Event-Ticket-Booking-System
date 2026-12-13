import { aSession } from "../test/factories";
import {
  createLocalStorageSessionStore,
  SESSION_STORAGE_KEY,
  type StorageLike,
} from "./localStorageSessionStore";
import { createMemorySessionStore } from "./memorySessionStore";

describe("createMemorySessionStore", () => {
  it("starts empty", () => {
    expect(createMemorySessionStore().load()).toBeNull();
  });

  it("starts with the session it is given", () => {
    const session = aSession();

    expect(createMemorySessionStore(session).load()).toBe(session);
  });

  it("returns what was saved until it is cleared", () => {
    const store = createMemorySessionStore();
    const session = aSession();

    store.save(session);
    expect(store.load()).toBe(session);

    store.clear();
    expect(store.load()).toBeNull();
  });
});

describe("createLocalStorageSessionStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("loads nothing when nothing was saved", () => {
    expect(createLocalStorageSessionStore().load()).toBeNull();
  });

  it("keeps a saved session for the next store, as after a page reload", () => {
    const session = aSession();
    createLocalStorageSessionStore().save(session);

    expect(createLocalStorageSessionStore().load()).toEqual(session);
  });

  it("forgets a cleared session, also for the next store", () => {
    const store = createLocalStorageSessionStore();
    store.save(aSession());

    store.clear();

    expect(store.load()).toBeNull();
    expect(createLocalStorageSessionStore().load()).toBeNull();
  });

  it("ignores stored text that is not JSON", () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, "{not json");

    expect(createLocalStorageSessionStore().load()).toBeNull();
  });

  const validUser = { id: "user-1", email: "a@b.co", role: "user" };

  it.each<[string, unknown]>([
    ["a string", "text"],
    ["null", null],
    ["a missing token", { user: validUser }],
    ["an empty token", { token: "", user: validUser }],
    ["a missing user", { token: "t" }],
    ["an unknown role", { token: "t", user: { ...validUser, role: "root" } }],
    ["a non-string id", { token: "t", user: { ...validUser, id: 7 } }],
  ])("ignores stored data with %s", (_label, stored) => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(stored));

    expect(createLocalStorageSessionStore().load()).toBeNull();
  });

  describe("when storage is broken", () => {
    const fail = () => {
      throw new Error("Storage is unavailable.");
    };
    const brokenStorage: StorageLike = { getItem: fail, setItem: fail, removeItem: fail };

    it("loads nothing instead of throwing when reading fails", () => {
      expect(createLocalStorageSessionStore(() => brokenStorage).load()).toBeNull();
    });

    it("loads nothing when the storage cannot even be reached", () => {
      const store = createLocalStorageSessionStore(() => {
        throw new DOMException("Access denied", "SecurityError");
      });

      expect(store.load()).toBeNull();
    });

    it("keeps a saved session for the visit when writing fails", () => {
      const store = createLocalStorageSessionStore(() => brokenStorage);
      const session = aSession();

      expect(() => store.save(session)).not.toThrow();
      expect(store.load()).toEqual(session);
    });

    it("forgets the session on clear even when removing it from storage fails", () => {
      const store = createLocalStorageSessionStore(() => brokenStorage);
      store.save(aSession());

      expect(() => store.clear()).not.toThrow();
      expect(store.load()).toBeNull();
    });
  });
});