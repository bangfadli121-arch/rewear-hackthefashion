# ReWear — Stop buying. Start wearing.

**HackTheFashion Global '26 · Track: Styling & Wardrobe · Sponsor API: ClothsyAI**

ReWear is an AI stylist for the clothes you already own. Upload one photo of
yourself plus 3–6 pieces from your closet, pick an occasion, and get three
outfits styled from your own wardrobe — each rendered on your photo with
**chained AI try-on** (garment 1 on your photo → result becomes the base for
garment 2). Favourite looks go to a lookbook with a before/after slider, and
a sustainability counter estimates what you save by wearing what you own
instead of buying new.

## Status: LIVE API verified (11 Dec 2026)

The ClothsyAI hackathon key is in place (server-side env only). A real
try-on was verified end-to-end on 11 Dec 2026: upload → `POST /tryons` →
poll → success in ~18 s, and the result is the **Weekend Uniform** demo look
(`public/demo/weekend-uniform.jpg`, a real render). The other two demo looks
are still clearly labelled mock previews. Without a key the app falls back
to a mock try-on client that reproduces the full flow with labelled previews;
swapping to the real API is automatic: set `CLOTHSY_API_KEY` and restart.

## Run it

```bash
cd rewear
npm install        # already done on the build VM
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
```

## Environment

```bash
cp .env.example .env.local   # then fill in the key when it arrives
```

| Variable | Purpose |
|---|---|
| `CLOTHSY_API_KEY` | ClothsyAI key — **server-side only**. Never put it in the browser bundle. Empty = mock mode. |

`.env*` is gitignored. No key is committed anywhere.

## How it works

```
Browser (no key ever)                Server (API route, key lives here)
┌──────────────────────┐             ┌──────────────────────────────────┐
│ page.tsx             │  POST       │ app/api/tryon/route.ts         │
│ photo + closet       │ ──────────▶ │  getTryOnClient()              │
│ (localStorage)       │  JSON       │   ├─ key? → ClothsyClient      │
│                      │ ◀────────── │   └─ no key → MockTryOnClient  │
│ result + lookbook    │  resultImage│  chained: g1 → base → g2       │
└──────────────────────┘             └──────────────────────────────────┘
```

### Try-on architecture (`lib/tryon/`)

- `types.ts` — one shared interface: `TryOnClient`, `TryOnRequest`, `TryOnResult`, `TryOnStep`.
- `mock.ts` — mock client: consent validation, ~1.2 s per garment, chains results, returns a labelled SVG composite.
- `clothsy.ts` — real ClothsyAI client (live-verified 11 Dec 2026): multipart `POST /images` → `POST /tryons` (`consent: true`, `Idempotency-Key`) → `GET /tryons/{id}` polling, `resultUrl` valid 24 h, 1 credit per completed try-on.
- `client.ts` — factory: live client iff `CLOTHSY_API_KEY` is set, else mock.

### Other modules

- `lib/planner.ts` — rule-based outfit planner: 5 occasions (Work / Date / Formal / Travel / Casual), 3 looks each from the closet contents.
- `lib/catalog.ts` — "the missing piece": 5 hardcoded items with estimated IDR prices.
- `lib/sustainability.ts` — savings estimates (labelled "estimate": ~Rp 600.000 + ~10 kg CO₂e per new garment avoided).
- `lib/demo.ts` — 3 pre-rendered demo looks, viewable with no upload and no credits.

## Contest rules baked into the UI

- Only photos of **consenting adults** — explicit checkbox, "no minors" warning shown on the onboarding screen.
- Every result carries an on-screen **"AI-generated"** label (required by Clothsy rules) plus a **"MOCK PREVIEW"** banner while in mock mode.
- Sustainability numbers are always labelled **estimates**, never claims.

## Credit budget (100 try-ons per team)

- Dev + testing: ~30 · demo renders + video: ~10 · reserve for judges: ~40 · buffer: ~20.
- Demo mode exists so judges can see the product without spending credits.

## What is still TODO

1. Deploy to Vercel (free Hobby plan, `CLOTHSY_API_KEY` as a server env var), take screenshots, record the 1–3 min demo video.
2. Join on Devpost + submit before **31 Dec 2026 23:45 UTC (1 Jan 2027 06:45 WIB)** — only with fadli's go-ahead.

## License

MIT — see `LICENSE`.

## Verification

See `BUILD-REPORT.md` for the build + end-to-end mock verification log.
