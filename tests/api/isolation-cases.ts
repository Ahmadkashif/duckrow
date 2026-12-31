import { pdf, type Person, upload } from "./helpers";
import { teacher } from "./center";

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/rooms/[id]": { make: async (p) => `/api/rooms/${(await p.ok("POST", "/api/rooms", { name: "SECRET-A" })).room.id}`, change: { name: "stolen" } },
  "/api/staff/[id]": { make: async (p) => `/api/staff/${(await p.ok("POST", "/api/staff", { staff: [teacher("SECRET-A")] })).staff[0].id}`, change: teacher("stolen") },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];
