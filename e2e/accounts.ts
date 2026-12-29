/** The accounts `auth.setup.ts` makes on the local database for one run. The passwords protect nothing outside it. */
export const OWNER = { email: "e2e-owner@lime.test", password: "e2e-owner-password" };
/** Registered like anyone could be, and not an owner. */
export const STRANGER = { email: "e2e-stranger@lime.test", password: "e2e-stranger-password" };
export const OWNER_SESSION = "test-results/owner-session.json";
