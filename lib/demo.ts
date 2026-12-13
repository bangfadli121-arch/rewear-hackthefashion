/**
 * Demo mode — 3 pre-rendered looks so anyone can see ReWear work without
 * uploading a photo or spending try-on credits.
 *
 * The Weekend Uniform is already a real ClothsyAI render
 * (`public/demo/weekend-uniform.jpg`, try-on 53e72ad8…). The other two
 * still use the labelled mock SVG generator until their live renders land
 * (see BUILD-REPORT.md, "Demo looks — real renders"). Once all three are
 * real, `demoImage` can be deleted.
 */

export interface DemoLook {
  id: string;
  name: string;
  occasion: string;
  garments: string[];
  /** Rendered look image (data-URI SVG placeholder while in mock mode). */
  image: string;
  note: string;
}

function demoImage(
  gradientFrom: string,
  gradientTo: string,
  name: string,
  garments: string[],
): string {
  const chips = garments
    .map((g, i) => {
      const y = 620 + i * 44;
      return `<rect x="24" y="${y}" width="552" height="34" rx="17" fill="rgba(0,0,0,0.65)"/>
        <text x="42" y="${y + 23}" font-family="sans-serif" font-size="17" fill="#fff">${i + 1}. ${g}</text>`;
    })
    .join("\n");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="${gradientFrom}"/><stop offset="100%" stop-color="${gradientTo}"/>
  </linearGradient></defs>
  <rect width="600" height="800" fill="url(#g)"/>
  <circle cx="300" cy="300" r="120" fill="rgba(255,255,255,0.25)"/>
  <text x="300" y="315" text-anchor="middle" font-family="sans-serif" font-size="64">👤</text>
  <text x="300" y="480" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="bold" fill="#fff">${name}</text>
  <text x="300" y="516" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#fff" opacity="0.85">Demo look · AI-generated · MOCK PREVIEW</text>
  ${chips}
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const DEMO_LOOKS: DemoLook[] = [
  {
    id: "demo-work",
    name: "The Monday Uniform",
    occasion: "Work",
    garments: ["White Oxford Shirt", "Black Straight Trousers"],
    image: demoImage("#1e3a5f", "#7c3aed", "The Monday Uniform", [
      "White Oxford Shirt",
      "Black Straight Trousers",
    ]),
    note: "A closet-only work look: the shirt you already own, the trousers you forgot you had.",
  },
  {
    id: "demo-date",
    name: "Golden Hour",
    occasion: "Date",
    garments: ["Black Slip Dress", "Navy Tailored Blazer"],
    image: demoImage("#b45309", "#be185d", "Golden Hour", [
      "Black Slip Dress",
      "Navy Tailored Blazer",
    ]),
    note: "One dress, one blazer — dinner-ready without buying anything new.",
  },
  {
    id: "demo-casual",
    name: "Weekend Uniform",
    occasion: "Casual",
    garments: ["Classic Denim Jacket"],
    image: "/demo/weekend-uniform.jpg",
    note: "The easiest look in the closet: your denim jacket, tried on live — real ClothsyAI render.",
  },
];
