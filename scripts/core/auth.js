/* Compatibilidade: módulos antigos importam getAuthenticatedUserId daqui. */
import { getCurrentUserId, ensureCurrentUserId } from "./session.js";
export function getAuthenticatedUserId() { return getCurrentUserId(); }
export { ensureCurrentUserId };
