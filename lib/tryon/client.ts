import { ClothsyClient } from "./clothsy";
import { MockTryOnClient } from "./mock";
import type { TryOnClient } from "./types";

/**
 * Factory: picks the try-on implementation.
 *
 *  - CLOTHSY_API_KEY set    -> real ClothsyAI client (server-side only)
 *  - CLOTHSY_API_KEY missing -> mock client (clearly labelled in the UI)
 *
 * Swapping mock -> real is automatic the moment the key arrives in the env.
 * No client component ever imports this: only the API route does.
 */
export function getTryOnClient(): TryOnClient {
  const key = process.env.CLOTHSY_API_KEY;
  if (key && key.trim().length > 0) {
    return new ClothsyClient(key.trim());
  }
  return new MockTryOnClient();
}

/** True while the app is running on the mock (no API key yet). */
export function isMockMode(): boolean {
  return !process.env.CLOTHSY_API_KEY;
}
