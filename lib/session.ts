import { ME } from "./seed-data";

/**
 * The assignment assumes a single logged-in user, so there is no auth.
 * Every route goes through this one function, which is where a real
 * session lookup would plug in.
 */
export function currentUserId(): string {
  return ME.id;
}
