/**
 * "The missing piece" — a tiny static catalog of items the user might NOT own.
 * When a planned look needs one item the closet lacks, we suggest one of these
 * and let the user try it on over the look (mock until the API key arrives).
 *
 * Prices are rough retail estimates in IDR, labelled as estimates.
 */

export interface CatalogItem {
  id: string;
  name: string;
  /** Rough retail price estimate (IDR). Labelled as an estimate in the UI. */
  priceIdr: number;
  category: string;
  blurb: string;
  /** Placeholder swatch colour for the mock tile. */
  color: string;
}

export const MISSING_PIECE_CATALOG: CatalogItem[] = [
  {
    id: "blazer-navy",
    name: "Navy Tailored Blazer",
    priceIdr: 899_000,
    category: "outerwear",
    blurb: "Sharpens any dress or tee-and-trousers base in one layer.",
    color: "#1e3a5f",
  },
  {
    id: "trousers-black",
    name: "Black Straight Trousers",
    priceIdr: 549_000,
    category: "bottom",
    blurb: "The one bottom that pairs with almost every top you own.",
    color: "#1a1a1a",
  },
  {
    id: "shirt-white",
    name: "White Oxford Shirt",
    priceIdr: 429_000,
    category: "top",
    blurb: "Crisp under a blazer, relaxed untucked on weekends.",
    color: "#f5f5f0",
  },
  {
    id: "dress-slip",
    name: "Black Slip Dress",
    priceIdr: 649_000,
    category: "dress",
    blurb: "A one-piece look: add a jacket and it is dinner-ready.",
    color: "#111111",
  },
  {
    id: "jacket-denim",
    name: "Classic Denim Jacket",
    priceIdr: 699_000,
    category: "outerwear",
    blurb: "The casual layer that makes jeans-and-tee feel finished.",
    color: "#3b6ea5",
  },
];

export function getCatalogItem(id: string): CatalogItem | undefined {
  return MISSING_PIECE_CATALOG.find((c) => c.id === id);
}
