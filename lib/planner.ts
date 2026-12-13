/**
 * Rule-based outfit planner (no AI model needed for the MVP).
 *
 * Given the closet contents and an occasion, it picks up to 3 outfit
 * combinations. Rules are simple and explainable:
 *  - every look needs a top (or dress) + a bottom, unless it is a dress
 *  - outerwear (jacket/blazer/coat) is added as the 2nd chained garment
 *  - formal occasions prefer blazer/dress + darker pieces; casual prefers tees
 *  - the same garment is not reused across the 3 looks if the closet allows it
 */

export type GarmentCategory =
  | "top"
  | "bottom"
  | "dress"
  | "outerwear"
  | "shoes"
  | "accessory";

export interface ClosetItem {
  id: string;
  title: string;
  category: GarmentCategory;
  /** data URL of the garment photo (localStorage / in-memory only). */
  image: string;
  /** Free-form colour label, e.g. "navy", "white". */
  color?: string;
}

export type Occasion = "work" | "date" | "formal" | "travel" | "casual";

export const OCCASIONS: {
  id: Occasion;
  label: string;
  blurb: string;
  emoji: string;
}[] = [
  { id: "work", label: "Work", blurb: "Polished, office-ready", emoji: "💼" },
  { id: "date", label: "Date", blurb: "Effortless, a little special", emoji: "🌙" },
  { id: "formal", label: "Formal event", blurb: "Dress to impress", emoji: "🎩" },
  { id: "travel", label: "Travel", blurb: "Comfort that still looks good", emoji: "✈️" },
  { id: "casual", label: "Casual", blurb: "Everyday, relaxed", emoji: "☀️" },
];

export interface OutfitLook {
  id: string;
  name: string;
  occasion: Occasion;
  /** Garments in chain order (max 2 in the MVP). */
  garments: ClosetItem[];
  /** Which catalog item (if any) would complete this look. */
  missingPieceId?: string;
  note: string;
}

const OCCASION_OUTERWEAR: Record<Occasion, GarmentCategory[]> = {
  work: ["outerwear"],
  date: ["outerwear"],
  formal: ["outerwear"],
  travel: ["outerwear"],
  casual: ["outerwear"],
};

/** Prefer these categories as the "hero" piece per occasion. */
const OCCASION_TOP_PREFERENCE: Record<Occasion, GarmentCategory[]> = {
  work: ["top", "dress"],
  date: ["dress", "top"],
  formal: ["dress", "top"],
  travel: ["top", "dress"],
  casual: ["top", "dress"],
};

export function planLooks(
  closet: ClosetItem[],
  occasion: Occasion,
): OutfitLook[] {
  if (closet.length === 0) return [];

  const byCat = (c: GarmentCategory) => closet.filter((i) => i.category === c);
  const tops = byCat("top");
  const dresses = byCat("dress");
  const bottoms = byCat("bottom");
  const outerwear = byCat("outerwear");

  const heroPool = OCCASION_TOP_PREFERENCE[occasion].flatMap((c) => byCat(c));
  const looks: OutfitLook[] = [];
  const used = new Set<string>();

  const pickUnused = (pool: ClosetItem[]): ClosetItem | undefined =>
    pool.find((i) => !used.has(i.id)) ?? pool[0];

  const lookNames: Record<Occasion, string[]> = {
    work: ["The Monday Uniform", "Boardroom, But You", "Smart Casual Friday"],
    date: ["Golden Hour", "Dinner Downtown", "Coffee & Chemistry"],
    formal: ["Black-Tie Energy", "The Gala Look", "Wedding Guest Star"],
    travel: ["Airport to Old Town", "One Bag, Three Days", "Window Seat Chic"],
    casual: ["Weekend Uniform", "Errands, Elevated", "Park Day Easy"],
  };

  for (let n = 0; n < 3; n++) {
    const hero = pickUnused(heroPool);
    if (!hero) break;

    const garments: ClosetItem[] = [hero];
    used.add(hero.id);

    let missingPieceId: string | undefined;
    let note: string;

    if (hero.category === "dress") {
      const outer = pickUnused(outerwear);
      if (outer && outer.id !== hero.id) {
        garments.push(outer);
        used.add(outer.id);
        note = `${hero.title} carries the look; ${outer.title} adds polish on top.`;
      } else {
        missingPieceId = "blazer-navy";
        note = `${hero.title} on its own is already a full look — a navy blazer would sharpen it.`;
      }
    } else {
      // top + bottom, then outerwear as the chained 2nd garment
      const bottom = pickUnused(bottoms);
      if (bottom) {
        garments.push(bottom);
        used.add(bottom.id);
        note = `${hero.title} + ${bottom.title} — a balanced base for ${occasion}.`;
      } else {
        missingPieceId = "trousers-black";
        note = `${hero.title} needs a bottom to become a look — black trousers would finish it.`;
      }
      // MVP chains max 2 garments, so outerwear replaces the bottom in the
      // render chain only when we already have 2; we keep the note instead.
      if (garments.length === 2 && outerwear.length > 0) {
        const outer = pickUnused(outerwear);
        if (outer) {
          note += ` Layer ${outer.title} over it when you head out.`;
        }
      }
    }

    // Cap the chain at 2 garments for the MVP render.
    const chain = garments.slice(0, 2);

    looks.push({
      id: `${occasion}-${n + 1}`,
      name: lookNames[occasion][n] ?? `Look ${n + 1}`,
      occasion,
      garments: chain,
      missingPieceId,
      note,
    });

    void OCCASION_OUTERWEAR;
    void dresses;
    void tops;
  }

  return looks;
}
