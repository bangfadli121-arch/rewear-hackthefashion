# ReWear — Devpost submission draft (HackTheFashion Global '26)

Deadline: 31 Dec 2026 23:45 UTC = 1 Jan 2027 06:45 WIB. Track: Styling & Wardrobe.
JANGAN submit sebelum kata fadli. Video + deploy URL menyusul (lihat blocker di bawah).

## Project name
ReWear — Stop buying. Start wearing.

## Tagline (elevator pitch)
An AI stylist for the clothes you already own: three outfits from your own
closet, rendered on your photo with chained ClothsyAI try-on.

## About the project (paste-ready, English)

### Inspiration
Every closet has the same problem: full of clothes, "nothing to wear". Most
virtual try-on demos point the technology at a store catalog — buy this, try
that. We pointed it the other way: at the clothes you already own. If you can
see three complete outfits from your own wardrobe on your own body, you don't
need to buy a fourth.

### What it does
ReWear takes one photo of you (consenting adult, explicit checkbox) plus 3–6
photos of pieces from your closet. Pick an occasion — Work, Date, Formal,
Travel, Casual — and a rule-based planner styles three outfits from what you
own. Each look is rendered on your photo with **chained try-on**: garment 1 is
rendered on your photo, and that result becomes the base for garment 2, so a
full outfit appears on your body, not one floating item. Favourite looks go
to a lookbook with a before/after slider. When an outfit is missing one piece,
ReWear suggests a single catalog item ("the missing piece") and tries that on
over your look. A sustainability counter estimates — always labelled as an
estimate — what wearing your own closet saves versus buying new. A demo mode
shows pre-rendered looks with no upload and no credits, so anyone can see the
product in ten seconds.

### How we built it
Next.js (App Router) + TypeScript + Tailwind. The ClothsyAI key never reaches
the browser: all calls go through a server API route. The try-on layer is one
interface with two clients — a labelled mock client (full flow, zero credits,
used for development and as a safe fallback) and the real ClothsyAI client
(multipart `POST /images` → `POST /tryons` with `consent: true` and an
`Idempotency-Key` → poll `GET /tryons/{id}`). Chaining passes the previous
step's `resultUrl` as the next step's person image, capped at 2 garments per
look to protect render quality. Closet, lookbook and counters persist in
localStorage; no database, no login.

### Challenges we ran into
The first stub of the API client had three wrong payload shapes (JSON image
upload, wrong field names, missing idempotency key) — caught by reading the
live docs and writing a fetch-mocked contract test (16/16 checks) before
spending a single credit. Live testing taught us uploads can take ~70 s on a
cold connection while the render itself finishes in ~12 s, and that
`POST /tryons` can return a transient 502 without consuming credit — so the
client retries with a fresh idempotency key. A localStorage race that wiped
the closet on reload was found by a headless end-to-end UI test (22/22 checks)
and fixed with a hydration guard.

### Accomplishments that we're proud of
A complete product flow, not a proof of concept: onboarding with consent,
closet, occasion planner, chained rendering with per-step progress, lookbook
with before/after, missing-piece commerce hook, and an honest sustainability
estimate. The live API was verified end-to-end (real render in the demo
lookbook), and every result carries the required on-screen "AI-generated"
label.

### What we learned
Try-on quality and latency are dominated by everything around the model —
upload paths, chaining strategy, credit budgeting (100 try-ons per team
forces demo mode and caching discipline), and consent UX. Designing for a
hard credit budget made the product better, not smaller.

### What's next for ReWear
Render all demo looks live, stream per-garment progress, smarter planner
(weather + calendar), and a retailer mode where "the missing piece" becomes a
real shoppable slot — the bridge from Styling & Wardrobe to Try-On Commerce.

## Built with
Next.js, TypeScript, Tailwind CSS, ClothsyAI API, localStorage

## Try it out
- Repo: https://github.com/bangfadli121-arch/rewear-hackthefashion
- Live demo: TODO (Vercel URL — blocker: akun Vercel fadli, gratis tanpa kartu)
- Video: TODO (YouTube, 1–3 menit — naskah di VIDEO-SCRIPT.md)

## Screenshot urutan (ambil setelah deploy)
1. Hero + demo looks (Weekend Uniform render asli terlihat)
2. Onboarding consent + closet terisi
3. Occasion picker + 3 looks planner
4. Hasil render + label AI-generated + slider before/after
5. Lookbook + sustainability counter

## Checklist submit
- [ ] Deploy Vercel + env CLOTHSY_API_KEY (server) — butuh akun fadli
- [ ] Screenshot 4–5 di atas dari URL live
- [ ] Video demo 1–3 menit publik YouTube (naskah siap)
- [ ] Join hackathon Devpost akun fadli
- [ ] Testing access: URL live gratis sampai judging selesai (8 Jan 2027)
- [ ] Submit sebelum 1 Jan 2027 06:45 WIB — atas kata fadli
