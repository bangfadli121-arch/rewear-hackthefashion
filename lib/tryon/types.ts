/**
 * ReWear — try-on client interface.
 *
 * One interface, two implementations:
 *  - `lib/tryon/mock.ts`    — local mock (used while the Clothsy API key is pending)
 *  - `lib/tryon/clothsy.ts` — real ClothsyAI API client (stub: wired up, not called
 *                              until CLOTHSY_API_KEY is set)
 *
 * Swapping mock -> real is a one-line change in `lib/tryon/client.ts`.
 * Client components NEVER see an API key: only the Next.js API route
 * (`app/api/tryon/route.ts`) calls the client, server-side.
 */

/** One garment to try on. `image` is a data URL (data:image/...) or a public HTTPS URL. */
export interface TryOnGarment {
  /** Human-readable product title, e.g. "Cropped denim jacket". Sent to the engine. */
  title: string;
  /** Garment image: data URL or public HTTPS URL. */
  image: string;
  /** Optional stable id from the closet / catalog. */
  id?: string;
}

export interface TryOnRequest {
  /** Photo of the person (adult, consented). Data URL or public HTTPS URL. */
  personImage: string;
  /** Garments applied in order — garment 1 first, then garment 2 on the result, etc. */
  garments: TryOnGarment[];
  /** Explicit consent from the person in the photo. Required by Clothsy rules. */
  consent: boolean;
}

/** One step of a chained try-on. */
export interface TryOnStep {
  /** 0-based index of the garment in this chain. */
  garmentIndex: number;
  garmentTitle: string;
  status: "pending" | "rendering" | "done" | "failed";
  /** Result image for this step (data URL or https URL). Present when done. */
  resultImage?: string;
  /** Clothsy try-on id, when running against the real API. */
  tryonId?: string;
  error?: string;
}

export interface TryOnResult {
  /** Final image after the whole chain (data URL in mock mode, resultUrl in live mode). */
  resultImage: string;
  /** Per-garment step trace, so the UI can show progress. */
  steps: TryOnStep[];
  /** "mock" while the API key is pending, "live" once Clothsy is wired up. */
  mode: "mock" | "live";
  /** Credits spent on the real API (1 per completed try-on). Always 0 in mock mode. */
  creditsUsed: number;
  /** How long the chain took, in ms. */
  durationMs: number;
}

/** The shared client contract. Both mock and real clients implement this. */
export interface TryOnClient {
  readonly mode: "mock" | "live";
  /**
   * Run a chained try-on: garment[0] on the person photo, then garment[1] on
   * that result, and so on. `onStep` is called after each garment finishes so
   * the UI can stream progress.
   */
  runChainedTryOn(
    request: TryOnRequest,
    onStep?: (step: TryOnStep) => void,
  ): Promise<TryOnResult>;
}
