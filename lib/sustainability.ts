/**
 * Sustainability counter — ROUGH ESTIMATES ONLY, labelled as such in the UI.
 *
 * Basis (documented assumptions, not claims):
 *  - Buying one new mid-range garment costs ~Rp 600.000 on average.
 *  - Producing one new garment emits ~10 kg CO2e on average (fashion-industry
 *    lifecycle estimates vary widely, roughly 5-25 kg CO2e per item depending
 *    on fabric and origin; we use a conservative 10 kg).
 *  - Wearing an item you already own instead of buying new avoids that
 *    purchase and its production footprint.
 *
 * Every number shown to the user is prefixed with "estimate". These are
 * conversation starters, not verified lifecycle data.
 */

export interface SustainabilityEstimate {
  /** Number of looks worn from the existing closet. */
  looksWorn: number;
  /** Estimated money NOT spent on new clothes (IDR). */
  savedIdrEstimate: number;
  /** Estimated CO2e avoided (kg). */
  co2AvoidedKgEstimate: number;
  /** Estimated new garments NOT bought. */
  garmentsNotBoughtEstimate: number;
}

const AVG_NEW_GARMENT_PRICE_IDR = 600_000;
const AVG_CO2E_PER_GARMENT_KG = 10;
/** Each look reuses ~1.5 garments on average that might otherwise be bought new. */
const GARMENTS_PER_LOOK = 1.5;

export function estimateSavings(looksWorn: number): SustainabilityEstimate {
  const garments = Math.round(looksWorn * GARMENTS_PER_LOOK);
  return {
    looksWorn,
    savedIdrEstimate: garments * AVG_NEW_GARMENT_PRICE_IDR,
    co2AvoidedKgEstimate: garments * AVG_CO2E_PER_GARMENT_KG,
    garmentsNotBoughtEstimate: garments,
  };
}

export function formatIdr(n: number): string {
  return `Rp ${n.toLocaleString("en-US").replace(/,/g, ".")}`;
}
