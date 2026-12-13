import type {
  TryOnClient,
  TryOnRequest,
  TryOnResult,
  TryOnStep,
} from "./types";

/**
 * Real ClothsyAI client — HTTP contract VERIFIED against the live docs on
 * 10 Dec 2026 ~18:00 WIB (docs/api, docs/api/endpoints/create-try-on,
 * docs/api/endpoints/get-try-on, docs/api/quickstart, docs/api/examples).
 *
 *  - Base URL: https://api.clothsyai.fabricvton.com/api/v1
 *  - Auth: Authorization: Bearer <key> — server-side only, never in the browser.
 *  - POST /images: multipart/form-data, field `file` = (filename, bytes,
 *    contentType image/jpeg|image/png, max 4 MB). Response 201:
 *    { id: "img_...", expiresAt }. Free; id reusable for 24 h.
 *  - POST /tryons: JSON + REQUIRED `Idempotency-Key` header (8-128 chars,
 *    letters/digits/_/-; a UUID per try-on). Body — exactly one person ref
 *    and exactly one garment ref:
 *      { personImageId | personImageUrl, garmentImageId | garmentImageUrl,
 *        title?: string (max 120 chars), consent: true }
 *    Response 202: { id, status: "pending", pollUrl }.
 *    Errors: 400 MISSING_IDEMPOTENCY_KEY / INVALID_IMAGE_URL /
 *    IMAGE_DOWNLOAD_FAILED / UNSUPPORTED_IMAGE / INVALID_IMAGE_ID,
 *    401 INVALID_API_KEY, 402 INSUFFICIENT_CREDITS, 403 CONSENT_REQUIRED,
 *    413 IMAGE_TOO_LARGE, 422 PERSON_PHOTO_REJECTED / IMAGE_REJECTED /
 *    GARMENT_REJECTED, 429 RATE_LIMITED (max 12 try-ons/min),
 *    500 INTERNAL_ERROR, 502 START_FAILED, 503 UNAVAILABLE.
 *  - GET /tryons/{id}: poll every 2-3 s. status is ONLY
 *    "pending" | "success" | "failed". On success: { resultUrl } (valid
 *    24 h). On failed: { resultUrl: null, message } — still HTTP 200, and
 *    the credit is already refunded. Rate limit 60 polls/min.
 *  - Cost: 1 credit per finished try-on; failures refunded automatically.
 *  - Images: JPEG/PNG, max 4 MB. URLs must be HTTPS, HTTP 200, no
 *    redirects, respond within 12 s.
 *  - Send the garment TITLE — the engine places the garment better with a
 *    title than with the image alone.
 *  - Every result carries a machine-readable "made with AI" label — the UI
 *    must also show an "AI-generated" label on screen.
 *
 * Chaining: garment 1 is tried on the person photo; the resulting image
 * (resultUrl, a public HTTPS URL) becomes the person image for garment 2
 * via personImageUrl — no re-upload needed. MVP caps the chain at 2
 * garments per look because quality degrades with each hop.
 *
 * NOT called until CLOTHSY_API_KEY is set (see lib/tryon/client.ts).
 * No live call has been made from this code yet — the first real call must
 * be watched (1 credit) once the key arrives.
 */

export const CLOTHSY_BASE_URL = "https://api.clothsyai.fabricvton.com/api/v1";

const POLL_INTERVAL_MS = 2500;
const POLL_TIMEOUT_MS = 180_000; // docs: give up after a few minutes
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One image reference for POST /tryons: exactly one of id / url. */
type ImageRef = { imageId: string } | { imageUrl: string };

interface ClothsyTryonResponse {
  id?: string;
  status?: string;
  resultUrl?: string | null;
  message?: string;
  pollUrl?: string;
}

function newIdempotencyKey(): string {
  // crypto.randomUUID() is [0-9a-f-], all allowed by the API (8-128 chars).
  return crypto.randomUUID();
}

/** Decode a data URL into bytes + content type. Throws on bad input / >4 MB. */
function decodeDataUrl(dataUrl: string): { bytes: Buffer; contentType: string } {
  const m = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(dataUrl);
  if (!m) {
    throw new Error(
      "Clothsy needs a JPEG or PNG image (data URL). Convert the photo first.",
    );
  }
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(
      `Image is ${(bytes.length / 1024 / 1024).toFixed(1)} MB — Clothsy accepts at most 4 MB.`,
    );
  }
  return { bytes, contentType: m[1] };
}

/**
 * Turn any image the app holds into a POST /tryons reference:
 * data URL -> upload once, use the returned img_... id;
 * img_... id -> use as-is; public HTTPS URL -> use as-is.
 */
async function toImageRef(
  image: string,
  upload: (dataUrl: string) => Promise<string>,
): Promise<ImageRef> {
  if (image.startsWith("data:")) return { imageId: await upload(image) };
  if (image.startsWith("img_")) return { imageId: image };
  if (image.startsWith("https://")) return { imageUrl: image };
  throw new Error("Image must be a data URL, an uploaded img_... id, or an HTTPS URL.");
}

export class ClothsyClient implements TryOnClient {
  readonly mode = "live" as const;

  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error("CLOTHSY_API_KEY is required for the live client.");
    this.apiKey = apiKey;
  }

  private authHeaders(): Record<string, string> {
    return { Authorization: `Bearer ${this.apiKey}` };
  }

  /**
   * Upload a data-URL image to Clothsy and get back an image id (img_...).
   * POST /images is multipart/form-data with the file in field `file`
   * (NOT a JSON body — that was the old stub's bug).
   */
  private async uploadImage(dataUrl: string): Promise<string> {
    const { bytes, contentType } = decodeDataUrl(dataUrl);
    const form = new FormData();
    form.append(
      "file",
      // BlobPart wants a plain Uint8Array view; Buffer's ArrayBufferLike
      // is not assignable under the current @types/node.
      new Blob([Uint8Array.from(bytes)], { type: contentType }),
      contentType === "image/png" ? "photo.png" : "photo.jpg",
    );
    const res = await fetch(`${CLOTHSY_BASE_URL}/images`, {
      method: "POST",
      headers: this.authHeaders(), // no Content-Type: fetch sets the multipart boundary
      body: form,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Clothsy POST /images failed: ${res.status} ${text}`.trim());
    }
    const body = (await res.json()) as { id?: string; expiresAt?: string };
    if (!body.id) throw new Error("Clothsy POST /images returned no image id.");
    return body.id;
  }

  /** Create one try-on job. Returns the job id. */
  private async createTryon(person: ImageRef, garment: ImageRef, title: string): Promise<string> {
    const body: Record<string, unknown> = {
      ...( "imageId" in person
        ? { personImageId: person.imageId }
        : { personImageUrl: person.imageUrl }),
      ...( "imageId" in garment
        ? { garmentImageId: garment.imageId }
        : { garmentImageUrl: garment.imageUrl }),
      title: title.slice(0, 120), // API max: 120 chars
      consent: true,
    };
    const res = await fetch(`${CLOTHSY_BASE_URL}/tryons`, {
      method: "POST",
      headers: {
        ...this.authHeaders(),
        "Idempotency-Key": newIdempotencyKey(), // REQUIRED — missing key = 400
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Clothsy POST /tryons failed: ${res.status} ${text}`.trim());
    }
    const data = (await res.json()) as { id?: string };
    if (!data.id) throw new Error("Clothsy POST /tryons returned no try-on id.");
    return data.id;
  }

  /** Poll GET /tryons/{id} until success/failed or timeout. Returns resultUrl. */
  private async pollTryon(id: string): Promise<string> {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const res = await fetch(`${CLOTHSY_BASE_URL}/tryons/${id}`, {
        headers: this.authHeaders(),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`Clothsy GET /tryons/${id} failed: ${res.status} ${text}`.trim());
      }
      const body = (await res.json()) as ClothsyTryonResponse;
      const status = (body.status ?? "").toLowerCase();
      if (status === "success") {
        if (!body.resultUrl) throw new Error(`Clothsy try-on ${id} succeeded with no resultUrl.`);
        return body.resultUrl;
      }
      if (status === "failed") {
        // Still HTTP 200 — the try-on itself failed; the credit is refunded.
        throw new Error(
          `Clothsy try-on ${id} failed${body.message ? `: ${body.message}` : "."}`,
        );
      }
      // "pending" (the only other real status) — keep waiting.
      await sleep(POLL_INTERVAL_MS);
    }
    throw new Error(`Clothsy try-on ${id} timed out after ${POLL_TIMEOUT_MS / 1000}s.`);
  }

  async runChainedTryOn(
    request: TryOnRequest,
    onStep?: (step: TryOnStep) => void,
  ): Promise<TryOnResult> {
    const started = Date.now();
    if (!request.consent) {
      throw new Error("Consent is required: the person in the photo must agree to AI try-on.");
    }
    if (request.garments.length === 0 || request.garments.length > 3) {
      throw new Error("Chained try-on needs 1-3 garments.");
    }

    // Person photo: upload once if it is a data URL, else pass id/URL through.
    // The returned img_... id is reusable for every garment in the chain.
    let currentBase: ImageRef = await toImageRef(request.personImage, (d) =>
      this.uploadImage(d),
    );

    const steps: TryOnStep[] = [];
    let creditsUsed = 0;

    for (let i = 0; i < request.garments.length; i++) {
      const garment = request.garments[i];
      const step: TryOnStep = {
        garmentIndex: i,
        garmentTitle: garment.title,
        status: "rendering",
      };
      onStep?.({ ...step });

      const garmentRef = await toImageRef(garment.image, (d) => this.uploadImage(d));
      const tryonId = await this.createTryon(currentBase, garmentRef, garment.title);
      const resultUrl = await this.pollTryon(tryonId);
      creditsUsed += 1;

      // The result becomes the base for the next garment in the chain
      // (public HTTPS URL -> personImageUrl, no re-upload needed).
      currentBase = { imageUrl: resultUrl };

      const done: TryOnStep = {
        ...step,
        status: "done",
        resultImage: resultUrl,
        tryonId,
      };
      steps.push(done);
      onStep?.({ ...done });
    }

    return {
      resultImage: "imageUrl" in currentBase ? currentBase.imageUrl : request.personImage,
      steps,
      mode: "live",
      creditsUsed,
      durationMs: Date.now() - started,
    };
  }
}
