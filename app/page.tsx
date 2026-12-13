"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEMO_LOOKS } from "@/lib/demo";
import { getCatalogItem, MISSING_PIECE_CATALOG } from "@/lib/catalog";
import {
  OCCASIONS,
  planLooks,
  type ClosetItem,
  type GarmentCategory,
  type Occasion,
  type OutfitLook,
} from "@/lib/planner";
import { estimateSavings, formatIdr } from "@/lib/sustainability";
import type { TryOnStep } from "@/lib/tryon/types";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Read a file as a data URL, downscaled to maxDim px to keep localStorage small. */
function fileToDataUrl(file: File, maxDim = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Not a readable image."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(reader.result as string);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/** Placeholder garment image for catalog items (a labelled colour swatch). */
function catalogItemImage(name: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
    <rect width="600" height="800" fill="${color}"/>
    <text x="300" y="400" text-anchor="middle" font-family="sans-serif" font-size="34" font-weight="bold" fill="#fff">${name}</text>
    <text x="300" y="440" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#fff" opacity="0.8">Catalog item · mock image</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const CATEGORY_LABELS: Record<GarmentCategory, string> = {
  top: "Top",
  bottom: "Bottom",
  dress: "Dress",
  outerwear: "Outerwear",
  shoes: "Shoes",
  accessory: "Accessory",
};

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

interface SavedLook {
  id: string;
  name: string;
  occasion: string;
  resultImage: string;
  beforeImage: string;
  garments: string[];
  createdAt: string;
}

interface RenderState {
  status: "idle" | "rendering" | "done" | "error";
  steps: TryOnStep[];
  resultImage?: string;
  error?: string;
  lookId?: string;
}

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function SectionTitle({ kicker, title, blurb }: { kicker: string; title: string; blurb: string }) {
  return (
    <div className="mb-6">
      <p className="text-xs font-bold uppercase tracking-widest text-violet-600">{kicker}</p>
      <h2 className="mt-1 text-2xl font-bold text-zinc-900">{title}</h2>
      <p className="mt-1 text-sm text-zinc-600">{blurb}</p>
    </div>
  );
}

function AiLabel() {
  return (
    <span className="inline-flex items-center rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
      AI-generated
    </span>
  );
}

function MockBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      MOCK PREVIEW — real try-on once the API key arrives
    </span>
  );
}

/** Before / after slider: drag to compare the original photo with the rendered look. */
function BeforeAfter({ before, after, label }: { before: string; after: string; label: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div>
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-zinc-200 select-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={after} alt={`${label} — after`} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ width: `${pos}%` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={before}
            alt={`${label} — before`}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ width: `${100 / (pos / 100 || 1)}%`, maxWidth: "none" }}
            draggable={false}
          />
        </div>
        <div className="absolute inset-y-0 bg-white shadow" style={{ left: `${pos}%`, width: 2 }} />
        <span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">Before</span>
        <span className="absolute right-2 top-2 rounded bg-violet-600 px-2 py-0.5 text-xs font-semibold text-white">After · AI</span>
      </div>
      <input
        type="range"
        min={5}
        max={95}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Before / after slider"
        className="mt-3 w-full accent-violet-600"
      />
      <p className="text-center text-xs text-zinc-500">Drag the slider to compare your photo with the rendered look.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main page                                                           */
/* ------------------------------------------------------------------ */

export default function Home() {
  const [mode, setMode] = useState<"mock" | "live">("mock");
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [closet, setCloset] = useState<ClosetItem[]>([]);
  const [occasion, setOccasion] = useState<Occasion>("work");
  const [render, setRender] = useState<RenderState>({ status: "idle", steps: [] });
  const [activeLook, setActiveLook] = useState<OutfitLook | null>(null);
  const [favorites, setFavorites] = useState<SavedLook[]>([]);
  const [looksWorn, setLooksWorn] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<GarmentCategory>("top");
  const [hydrated, setHydrated] = useState(false);
  const personInputRef = useRef<HTMLInputElement>(null);
  const closetInputRef = useRef<HTMLInputElement>(null);

  /* Load persisted state + mode flag. */
  useEffect(() => {
    try {
      const savedCloset = localStorage.getItem("rewear:closet");
      if (savedCloset) setCloset(JSON.parse(savedCloset) as ClosetItem[]);
      const savedPerson = localStorage.getItem("rewear:person");
      if (savedPerson) setPersonImage(savedPerson);
      const savedFavs = localStorage.getItem("rewear:favorites");
      if (savedFavs) setFavorites(JSON.parse(savedFavs) as SavedLook[]);
      const savedWorn = localStorage.getItem("rewear:looksWorn");
      if (savedWorn) setLooksWorn(Number(savedWorn) || 0);
      const savedConsent = localStorage.getItem("rewear:consent");
      if (savedConsent === "true") setConsent(true);
    } catch {
      /* Corrupt localStorage is not fatal — start fresh. */
    }
    // Mark hydration done AFTER the load above: the save effects below must
    // not run with the initial empty state, or they would overwrite the
    // stored closet/lookbook with [] on mount (StrictMode double-mount in
    // dev made this wipe saved data on every reload).
    setHydrated(true);
    fetch("/api/tryon")
      .then((r) => r.json())
      .then((d: { mode?: "mock" | "live" }) => {
        if (d.mode) setMode(d.mode);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!hydrated) return; // don't clobber stored data before the load above
    try {
      localStorage.setItem("rewear:closet", JSON.stringify(closet));
    } catch {
      /* localStorage full — closet stays in-memory for this session. */
    }
  }, [closet, hydrated]);

  useEffect(() => {
    if (!hydrated) return; // don't clobber stored data before the load above
    try {
      localStorage.setItem("rewear:favorites", JSON.stringify(favorites));
      localStorage.setItem("rewear:looksWorn", String(looksWorn));
    } catch {
      /* ignore */
    }
  }, [favorites, looksWorn, hydrated]);

  const looks = useMemo(() => planLooks(closet, occasion), [closet, occasion]);
  const savings = useMemo(() => estimateSavings(looksWorn), [looksWorn]);
  const activeMissingPiece = activeLook?.missingPieceId
    ? getCatalogItem(activeLook.missingPieceId)
    : undefined;

  const onPersonFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file, 900);
      setPersonImage(dataUrl);
      try {
        localStorage.setItem("rewear:person", dataUrl);
      } catch {
        /* photo too large for localStorage — kept in memory only */
      }
    } catch {
      setNotice("Could not read that photo. Please try a JPEG or PNG.");
    }
  }, []);

  const onClosetFiles = useCallback(
    async (files: FileList | null) => {
      if (!files) return;
      if (closet.length + files.length > 6) {
        setNotice("Your closet holds 3–6 items in this prototype. Remove one first.");
        return;
      }
      const items: ClosetItem[] = [];
      for (const file of Array.from(files)) {
        try {
          const image = await fileToDataUrl(file, 700);
          items.push({
            id: uid(),
            title: newTitle.trim() || file.name.replace(/\.[^.]+$/, "") || "Closet item",
            category: newCategory,
            image,
          });
        } catch {
          setNotice("One file could not be read — skipped.");
        }
      }
      if (items.length > 0) {
        setCloset((prev) => [...prev, ...items]);
        setNewTitle("");
      }
    },
    [closet.length, newCategory, newTitle],
  );

  /** Run the chained try-on for a look via the server route. */
  const renderLook = useCallback(
    async (look: OutfitLook, extraGarment?: { title: string; image: string; id?: string }) => {
      if (!personImage) {
        setNotice("Upload your photo first (step 1).");
        return;
      }
      if (!consent) {
        setNotice("Please tick the consent checkbox first — the person in the photo must agree.");
        return;
      }
      setActiveLook(look);
      setRender({ status: "rendering", steps: [], lookId: look.id });
      try {
        const garments = [
          ...look.garments.map((g) => ({ title: g.title, image: g.image, id: g.id })),
          ...(extraGarment ? [extraGarment] : []),
        ].slice(0, 2);
        const res = await fetch("/api/tryon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ personImage, garments, consent: true }),
        });
        const data = (await res.json()) as {
          resultImage?: string;
          steps?: TryOnStep[];
          mode?: "mock" | "live";
          error?: string;
        };
        if (!res.ok || !data.resultImage) {
          throw new Error(data.error ?? "Try-on failed.");
        }
        setRender({
          status: "done",
          steps: data.steps ?? [],
          resultImage: data.resultImage,
          lookId: look.id,
        });
        setLooksWorn((n) => n + 1);
      } catch (err) {
        setRender({
          status: "error",
          steps: [],
          error: err instanceof Error ? err.message : "Try-on failed.",
          lookId: look.id,
        });
      }
    },
    [personImage, consent],
  );

  const saveFavorite = useCallback(() => {
    if (!render.resultImage || !activeLook || !personImage) return;
    const fav: SavedLook = {
      id: uid(),
      name: activeLook.name,
      occasion: activeLook.occasion,
      resultImage: render.resultImage,
      beforeImage: personImage,
      garments: activeLook.garments.map((g) => g.title),
      createdAt: new Date().toISOString(),
    };
    setFavorites((prev) => [fav, ...prev]);
    setNotice(`Saved “${activeLook.name}” to your lookbook.`);
  }, [render.resultImage, activeLook, personImage]);

  const shareLook = useCallback(async (look: SavedLook) => {
    const url = `${window.location.origin}${window.location.pathname}#look-${look.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Look link copied — share it anywhere.");
    } catch {
      setNotice(`Share link: ${url}`);
    }
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900">
      {/* ------------------------------------------------ Header */}
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div>
            <p className="text-lg font-black tracking-tight">
              ReWear <span className="text-violet-600">· Stop buying. Start wearing.</span>
            </p>
            <p className="text-xs text-zinc-500">HackTheFashion Global &apos;26 — Styling &amp; Wardrobe · powered by ClothsyAI</p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              mode === "mock" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {mode === "mock" ? "MOCK MODE — no API key yet" : "LIVE — ClothsyAI connected"}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24">
        {notice && (
          <div className="mt-4 flex items-start justify-between gap-4 rounded-lg border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} className="font-bold" aria-label="Dismiss">
              ✕
            </button>
          </div>
        )}

        {/* ------------------------------------------------ Hero + demo */}
        <section className="py-10 text-center">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
            Your closet is full.
            <br />
            <span className="text-violet-600">Wear it.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-zinc-600">
            ReWear is your AI stylist for the clothes you already own. Pick an occasion,
            get three outfits from your own closet, and see each look on your own photo
            with chained AI try-on — before you ever buy anything new.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <a href="#onboarding" className="rounded-full bg-violet-600 px-6 py-3 text-sm font-bold text-white hover:bg-violet-700">
              Start with my photo
            </a>
            <a href="#demo" className="rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-bold hover:bg-zinc-100">
              Try the demo — no upload
            </a>
          </div>
        </section>

        <section id="demo" className="scroll-mt-20">
          <SectionTitle
            kicker="Demo mode"
            title="See it work — no upload, no credits"
            blurb="Three pre-rendered looks, rendered live with the ClothsyAI try-on API — no upload, no credits. The Weekend Uniform is a real render; the other two are labelled previews until their live renders land."
          />
          <div className="grid gap-4 sm:grid-cols-3">
            {DEMO_LOOKS.map((d) => (
              <article key={d.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.image} alt={d.name} className="aspect-[3/4] w-full object-cover" />
                <div className="p-4">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold">{d.name}</h3>
                    <AiLabel />
                  </div>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-violet-600">{d.occasion}</p>
                  <p className="mt-2 text-sm text-zinc-600">{d.note}</p>
                  <p className="mt-2 text-xs text-zinc-500">{d.garments.join(" + ")}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------ Step 1: onboarding */}
        <section id="onboarding" className="mt-16 scroll-mt-20 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <SectionTitle
            kicker="Step 1 · You"
            title="Your photo + consent"
            blurb="One clear, front-facing photo of you, good lighting, plain background if possible."
          />
          <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">Important — contest rules (ClothsyAI / Devpost)</p>
            <ul className="mt-1 list-disc pl-5">
              <li>Only photos of <strong>adults</strong> who have given explicit consent may be used.</li>
              <li><strong>No photos of minors</strong> — never upload a photo of anyone under 18.</li>
              <li>Every try-on result is labelled <strong>“AI-generated”</strong> on screen, as required.</li>
              <li>Your photo stays in this browser (localStorage) in this prototype — it is never sold or shared.</li>
            </ul>
          </div>

          <div className="mt-6 flex flex-col items-start gap-6 sm:flex-row">
            <div className="w-full max-w-xs">
              {personImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={personImage} alt="Your uploaded photo" className="aspect-[3/4] w-full rounded-xl object-cover" />
              ) : (
                <div className="flex aspect-[3/4] w-full items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 text-sm text-zinc-500">
                  Your photo will appear here
                </div>
              )}
              <input
                ref={personInputRef}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={(e) => void onPersonFile(e.target.files?.[0])}
              />
              <button
                onClick={() => personInputRef.current?.click()}
                className="mt-3 w-full rounded-full bg-zinc-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-zinc-700"
              >
                {personImage ? "Change photo" : "Upload my photo"}
              </button>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 p-4 text-sm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  try {
                    localStorage.setItem("rewear:consent", String(e.target.checked));
                  } catch {
                    /* ignore */
                  }
                }}
                className="mt-0.5 h-5 w-5 accent-violet-600"
              />
              <span>
                <strong>I confirm:</strong> I am an adult (18+), this is my own photo, and I
                consent to it being processed by an AI try-on service to generate outfit
                previews of me. I understand the results are AI-generated images.
              </span>
            </label>
          </div>
        </section>

        {/* ------------------------------------------------ Step 2: closet */}
        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <SectionTitle
            kicker="Step 2 · Your closet"
            title="Add 3–6 pieces you already own"
            blurb="Photograph each piece on its own. Best results: plain background, bright light, garment laid flat or on a hanger, whole item in frame."
          />
          <div className="grid gap-3 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600 sm:grid-cols-3">
            <p><strong>Photo tips</strong><br />Plain wall or bedsheet behind the item; daylight if you can.</p>
            <p><strong>One item per photo</strong><br />No people wearing it, no piles — the try-on engine reads one garment at a time.</p>
            <p><strong>Stored locally</strong><br />Photos live in your browser only. No account, no database, no upload to us.</p>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 text-sm font-semibold">
              Item name
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. White Oxford Shirt"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 font-normal"
              />
            </label>
            <label className="text-sm font-semibold">
              Category
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as GarmentCategory)}
                className="mt-1 rounded-lg border border-zinc-300 px-3 py-2 font-normal"
              >
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <input
              ref={closetInputRef}
              type="file"
              accept="image/jpeg,image/png"
              multiple
              className="hidden"
              onChange={(e) => void onClosetFiles(e.target.files)}
            />
            <button
              onClick={() => closetInputRef.current?.click()}
              disabled={closet.length >= 6}
              className="rounded-full bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-40"
            >
              Add photo{closet.length >= 6 ? " (closet full)" : ""}
            </button>
          </div>

          {closet.length === 0 ? (
            <p className="mt-5 text-sm text-zinc-500">
              Closet is empty. Add at least 3 pieces to unlock outfit planning — or skip ahead and
              peek at the <a href="#demo" className="font-semibold text-violet-600">demo looks</a>.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
              {closet.map((item) => (
                <article key={item.id} className="overflow-hidden rounded-xl border border-zinc-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt={item.title} className="aspect-square w-full object-cover" />
                  <div className="flex items-center justify-between p-3">
                    <div>
                      <p className="text-sm font-bold">{item.title}</p>
                      <p className="text-xs text-zinc-500">{CATEGORY_LABELS[item.category]}</p>
                    </div>
                    <button
                      onClick={() => setCloset((prev) => prev.filter((i) => i.id !== item.id))}
                      className="text-xs font-bold text-red-600 hover:underline"
                      aria-label={`Remove ${item.title}`}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-zinc-500">{closet.length}/6 items in your closet.</p>
        </section>

        {/* ------------------------------------------------ Step 3: occasion + looks */}
        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <SectionTitle
            kicker="Step 3 · Occasion"
            title="Where are you going?"
            blurb="The planner picks three outfits from your closet for the occasion — no new purchases needed."
          />
          <div className="flex flex-wrap gap-2">
            {OCCASIONS.map((o) => (
              <button
                key={o.id}
                onClick={() => setOccasion(o.id)}
                className={`rounded-full px-4 py-2.5 text-sm font-bold ${
                  occasion === o.id
                    ? "bg-violet-600 text-white"
                    : "border border-zinc-300 bg-white hover:bg-zinc-100"
                }`}
              >
                {o.emoji} {o.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-zinc-500">
            {OCCASIONS.find((o) => o.id === occasion)?.blurb}
          </p>

          {looks.length === 0 ? (
            <p className="mt-6 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600">
              Add at least one top or dress to your closet and the planner will build looks here.
            </p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {looks.map((look) => (
                <article
                  key={look.id}
                  className={`rounded-xl border p-4 ${
                    activeLook?.id === look.id ? "border-violet-500 ring-2 ring-violet-200" : "border-zinc-200"
                  }`}
                >
                  <h3 className="font-bold">{look.name}</h3>
                  <p className="mt-1 text-sm text-zinc-600">{look.note}</p>
                  <ul className="mt-3 space-y-1 text-sm">
                    {look.garments.map((g, i) => (
                      <li key={g.id} className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">{i + 1}</span>
                        {g.title} <span className="text-xs text-zinc-400">({CATEGORY_LABELS[g.category]})</span>
                      </li>
                    ))}
                  </ul>
                  {look.missingPieceId && (
                    <p className="mt-3 rounded bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">
                      Missing piece: {getCatalogItem(look.missingPieceId)?.name ?? look.missingPieceId}
                    </p>
                  )}
                  <button
                    onClick={() => void renderLook(look)}
                    disabled={render.status === "rendering" || !personImage || !consent}
                    className="mt-4 w-full rounded-full bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-40"
                  >
                    {render.status === "rendering" && activeLook?.id === look.id
                      ? "Rendering…"
                      : "Try this look on me"}
                  </button>
                  {!personImage && <p className="mt-2 text-center text-xs text-zinc-400">Upload your photo first.</p>}
                  {!consent && personImage && <p className="mt-2 text-center text-xs text-zinc-400">Tick the consent box first.</p>}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* ------------------------------------------------ Step 4: render result */}
        {(render.status !== "idle" || activeLook) && (
          <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <SectionTitle
              kicker="Step 4 · Chained try-on"
              title={activeLook ? activeLook.name : "Your look"}
              blurb="Garments render one after another — each result becomes the base for the next. Max 2 garments per look in this prototype."
            />
            {render.status === "rendering" && (
              <div className="space-y-3">
                {activeLook?.garments.map((g, i) => {
                  const step = render.steps.find((s) => s.garmentIndex === i);
                  const state = step?.status ?? (i === render.steps.length ? "rendering" : "pending");
                  return (
                    <div key={g.id} className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                        state === "done" ? "bg-emerald-100 text-emerald-700" : "bg-violet-100 text-violet-700"
                      }`}>
                        {state === "done" ? "✓" : state === "rendering" ? "…" : i + 1}
                      </span>
                      <div>
                        <p className="text-sm font-bold">Rendering garment {i + 1}: {g.title}</p>
                        <p className="text-xs text-zinc-500">
                          {state === "done" ? "Done" : state === "rendering" ? "Rendering…" : "Waiting for the previous garment…"}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div className="h-2 overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className="h-full bg-violet-600 transition-all"
                    style={{ width: `${(render.steps.length / Math.max(1, activeLook?.garments.length ?? 1)) * 100}%` }}
                  />
                </div>
              </div>
            )}
            {render.status === "error" && (
              <p className="rounded-lg bg-red-50 p-4 text-sm text-red-800">
                Try-on failed: {render.error} Please try again.
              </p>
            )}
            {render.status === "done" && render.resultImage && personImage && activeLook && (
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <BeforeAfter before={personImage} after={render.resultImage} label={activeLook.name} />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <AiLabel />
                    {mode === "mock" && <MockBadge />}
                  </div>
                </div>
                <div>
                  <h3 className="font-bold">{activeLook.name}</h3>
                  <p className="mt-1 text-sm text-zinc-600">{activeLook.note}</p>
                  <p className="mt-2 text-sm text-zinc-600">
                    Garments: {activeLook.garments.map((g) => g.title).join(" + ")}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={saveFavorite}
                      className="rounded-full bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700"
                    >
                      ♥ Save to lookbook
                    </button>
                    <button
                      onClick={() => void renderLook(activeLook)}
                      className="rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm font-bold hover:bg-zinc-100"
                    >
                      Re-render
                    </button>
                  </div>

                  {/* Missing piece */}
                  {activeMissingPiece && (
                    <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm font-bold text-amber-900">The missing piece</p>
                      <p className="mt-1 text-sm text-amber-900">
                        This look would be even stronger with a{" "}
                        <strong>{activeMissingPiece.name}</strong> — about{" "}
                        <strong>{formatIdr(activeMissingPiece.priceIdr)}</strong> (price estimate).
                      </p>
                      <p className="mt-1 text-xs text-amber-800">{activeMissingPiece.blurb}</p>
                      <button
                        onClick={() =>
                          void renderLook(activeLook, {
                            title: activeMissingPiece.name,
                            image: catalogItemImage(activeMissingPiece.name, activeMissingPiece.color),
                            id: activeMissingPiece.id,
                          })
                        }
                        className="mt-3 rounded-full bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700"
                      >
                        Try the {activeMissingPiece.name} on this look
                      </button>
                      <p className="mt-2 text-xs text-amber-700">
                        Try-on is a mock preview until the API key arrives. Buying is not part of this prototype.
                      </p>
                    </div>
                  )}
                  {!activeMissingPiece && (
                    <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
                      <p className="font-bold text-zinc-800">Complete from your closet ✓</p>
                      <p className="mt-1">Nothing missing — every piece of this look is already yours.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ------------------------------------------------ Lookbook */}
        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <SectionTitle
            kicker="Step 5 · Lookbook"
            title="Your saved looks"
            blurb="Favourite looks live here, with a before/after slider and a shareable local link."
          />
          {favorites.length === 0 ? (
            <p className="rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600">
              Nothing saved yet — render a look and tap “Save to lookbook”.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {favorites.map((fav) => (
                <article key={fav.id} id={`look-${fav.id}`} className="rounded-xl border border-zinc-200 p-4">
                  <BeforeAfter before={fav.beforeImage} after={fav.resultImage} label={fav.name} />
                  <div className="mt-3 flex items-center gap-2">
                    <h3 className="font-bold">{fav.name}</h3>
                    <AiLabel />
                    {mode === "mock" && <MockBadge />}
                  </div>
                  <p className="text-xs text-zinc-500">
                    {fav.occasion} · {fav.garments.join(" + ")} · saved {new Date(fav.createdAt).toLocaleDateString("en-GB")}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => void shareLook(fav)}
                      className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-bold hover:bg-zinc-100"
                    >
                      Copy share link
                    </button>
                    <button
                      onClick={() => setFavorites((prev) => prev.filter((f) => f.id !== fav.id))}
                      className="rounded-full px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* ------------------------------------------------ Sustainability + catalog */}
        <section className="mt-8 grid gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
            <SectionTitle
              kicker="Impact · estimates only"
              title="What wearing your own closet saves"
              blurb="Rough estimates — not verified lifecycle data. Assumptions: one new garment ≈ Rp 600.000 and ≈ 10 kg CO₂e to produce."
            />
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white p-3">
                <p className="text-2xl font-black text-emerald-700">{savings.looksWorn}</p>
                <p className="text-xs text-zinc-500">looks worn (estimate)</p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="text-2xl font-black text-emerald-700">{formatIdr(savings.savedIdrEstimate)}</p>
                <p className="text-xs text-zinc-500">saved vs buying new (estimate)</p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="text-2xl font-black text-emerald-700">{savings.co2AvoidedKgEstimate} kg</p>
                <p className="text-xs text-zinc-500">CO₂e avoided (estimate)</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-emerald-800">
              Every look you render counts as one look worn from your own closet. Wear what you own — the
              most sustainable garment is the one already hanging in your wardrobe.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <SectionTitle
              kicker="The missing piece · catalog"
              title="Complete a look, if you must buy"
              blurb="A tiny static catalog. Prices are estimates; try-on is a mock preview until the API key arrives."
            />
            <ul className="space-y-3">
              {MISSING_PIECE_CATALOG.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <span
                    className="h-10 w-10 shrink-0 rounded-lg border border-zinc-200"
                    style={{ backgroundColor: item.color }}
                    aria-hidden
                  />
                  <div className="flex-1">
                    <p className="text-sm font-bold">{item.name}</p>
                    <p className="text-xs text-zinc-500">{item.blurb}</p>
                  </div>
                  <p className="text-sm font-bold">{formatIdr(item.priceIdr)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------ Footer */}
        <footer className="mt-16 border-t border-zinc-200 pt-6 text-center text-xs text-zinc-500">
          <p>
            ReWear — HackTheFashion Global &apos;26, Styling &amp; Wardrobe track. Built with the
            ClothsyAI try-on API (mock mode until the API key arrives).
          </p>
          <p className="mt-1">
            All try-on results are AI-generated images. Only photos of consenting adults — never minors.
            Sustainability figures are rough estimates, not verified claims.
          </p>
        </footer>
      </main>
    </div>
  );
}
