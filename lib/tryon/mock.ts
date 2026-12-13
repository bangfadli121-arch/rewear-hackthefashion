import type {
  TryOnClient,
  TryOnGarment,
  TryOnRequest,
  TryOnResult,
  TryOnStep,
} from "./types";

/**
 * Mock try-on client — used while the Clothsy API key is pending.
 *
 * It simulates the real chained flow faithfully:
 *  - validates consent (the real API requires consent:true)
 *  - "renders" one garment at a time with a realistic delay (~1.2s per garment)
 *  - feeds each step's result image in as the base for the next garment
 *  - calls onStep after every garment so the UI can stream progress
 *
 * The mock result is a clearly labelled SVG composite: the person's photo with
 * the applied garment names overlaid, plus a "MOCK PREVIEW" banner and the
 * required "AI-generated" label. It is NOT a real try-on — it only proves the
 * end-to-end flow (upload -> chain -> lookbook) until the real API is wired.
 */

const MOCK_DELAY_MS = 1200;

/** Escape text for embedding inside an SVG. */
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Build a mock result image: the base photo with garment chips overlaid.
 * Returned as an SVG data URL so it renders anywhere an <img> does.
 */
export function buildMockResultImage(
  baseImage: string,
  appliedGarments: TryOnGarment[],
  stepNumber: number,
): string {
  const chips = appliedGarments
    .map((g, i) => {
      const y = 640 + i * 44;
      return `<rect x="24" y="${y}" width="552" height="34" rx="17" fill="rgba(0,0,0,0.65)"/>
        <text x="42" y="${y + 23}" font-family="sans-serif" font-size="17" fill="#fff">${i + 1}. ${esc(g.title)}</text>`;
    })
    .join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.55"/>
    </linearGradient>
  </defs>
  <image href="${esc(baseImage)}" x="0" y="0" width="600" height="800" preserveAspectRatio="xMidYMid slice"/>
  <rect x="0" y="0" width="600" height="800" fill="url(#fade)"/>
  <rect x="0" y="0" width="600" height="44" fill="#7c3aed"/>
  <text x="300" y="29" text-anchor="middle" font-family="sans-serif" font-size="17" font-weight="bold" fill="#fff">MOCK PREVIEW — not a real try-on</text>
  <text x="24" y="600" font-family="sans-serif" font-size="15" fill="#fff" opacity="0.9">AI-generated image</text>
  <text x="24" y="624" font-family="sans-serif" font-size="13" fill="#fff" opacity="0.75">Step ${stepNumber} of chained try-on · ReWear</text>
  ${chips}
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class MockTryOnClient implements TryOnClient {
  readonly mode = "mock" as const;

  async runChainedTryOn(
    request: TryOnRequest,
    onStep?: (step: TryOnStep) => void,
  ): Promise<TryOnResult> {
    const started = Date.now();

    if (!request.consent) {
      throw new Error(
        "Consent is required: the person in the photo must agree to AI try-on.",
      );
    }
    if (!request.personImage) {
      throw new Error("A photo of the person is required.");
    }
    if (request.garments.length === 0) {
      throw new Error("At least one garment is required.");
    }
    if (request.garments.length > 3) {
      throw new Error("MVP supports at most 3 garments per look (2 recommended).");
    }

    const steps: TryOnStep[] = [];
    let currentBase = request.personImage;
    const applied: TryOnGarment[] = [];

    for (let i = 0; i < request.garments.length; i++) {
      const garment = request.garments[i];
      const step: TryOnStep = {
        garmentIndex: i,
        garmentTitle: garment.title,
        status: "rendering",
      };
      onStep?.({ ...step });
      await sleep(MOCK_DELAY_MS);

      applied.push(garment);
      const resultImage = buildMockResultImage(currentBase, applied, i + 1);
      currentBase = resultImage;

      const done: TryOnStep = { ...step, status: "done", resultImage };
      steps.push(done);
      onStep?.({ ...done });
    }

    return {
      resultImage: currentBase,
      steps,
      mode: "mock",
      creditsUsed: 0,
      durationMs: Date.now() - started,
    };
  }
}
