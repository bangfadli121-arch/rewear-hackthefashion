import { NextRequest, NextResponse } from "next/server";
import { getTryOnClient, isMockMode } from "@/lib/tryon/client";
import type { TryOnRequest } from "@/lib/tryon/types";

/**
 * POST /api/tryon — chained try-on endpoint (server-side only).
 *
 * The Clothsy API key (CLOTHSY_API_KEY) lives ONLY here, on the server.
 * The browser never sees it: the client component posts the photos to this
 * route and gets back the rendered look.
 *
 * Body (JSON):
 *   { personImage: string (data URL), garments: [{ title, image, id? }],
 *     consent: true }
 *
 * Response (JSON):
 *   { mode: "mock" | "live", resultImage, steps, creditsUsed, durationMs }
 *
 * While the API key is pending this runs the mock client: same interface,
 * same response shape, clearly labelled "mock".
 */

// A live chained try-on can take ~5 min end to end (slow first upload
// through the VM proxy + up to 180 s of polling per garment), which far
// exceeds Vercel Hobby's 60 s serverless limit. 300 s is the Vercel Pro
// max; on Hobby this route will still time out at 60 s, so a Hobby deploy
// needs the sync-endpoint + client-polling switch instead.
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<TryOnRequest>;

    if (body.consent !== true) {
      return NextResponse.json(
        { error: "Consent is required: the person in the photo must agree to AI try-on." },
        { status: 400 },
      );
    }
    if (!body.personImage || typeof body.personImage !== "string") {
      return NextResponse.json({ error: "personImage is required." }, { status: 400 });
    }
    if (!Array.isArray(body.garments) || body.garments.length === 0) {
      return NextResponse.json(
        { error: "At least one garment is required." },
        { status: 400 },
      );
    }
    if (body.garments.length > 3) {
      return NextResponse.json(
        { error: "At most 3 garments per look (2 recommended)." },
        { status: 400 },
      );
    }

    const client = getTryOnClient();
    const result = await client.runChainedTryOn({
      personImage: body.personImage,
      garments: body.garments,
      consent: true,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Try-on failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** GET /api/tryon — tells the UI whether it is running on mock or live. */
export async function GET() {
  return NextResponse.json({
    mode: isMockMode() ? "mock" : "live",
    message: isMockMode()
      ? "Mock mode: CLOTHSY_API_KEY is not set yet. Results are labelled mock previews."
      : "Live mode: rendering with the ClothsyAI API.",
  });
}
