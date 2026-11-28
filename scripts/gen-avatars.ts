// Yer tutucu karakter görselleri: 7 duygu × 2 karakter, sade soyut yüz (SVG).
// Çalıştır: npm run gen:avatars → public/characters/<karakter>-<duygu>.svg
// Ekip gerçek illüstrasyonları hazırlayınca aynı isimlerle üzerine yazılır (Ek A madde 19).
import { mkdirSync, writeFileSync } from "node:fs";
import type { Emotion } from "../lib/types";

interface Face { brow: number; browY: number; mouth: string; eyes: "open" | "wide" | "closed" | "narrow"; tears?: boolean; flush?: string; sweat?: boolean }

const FACES: Record<Emotion, Face> = {
  sakin: { brow: 0, browY: 0, mouth: "M84 140 Q100 150 116 140", eyes: "open" },
  rahatlamis: { brow: -4, browY: -2, mouth: "M82 138 Q100 154 118 138", eyes: "closed" },
  endiseli: { brow: 10, browY: -2, mouth: "M86 146 Q100 140 114 146", eyes: "open", sweat: true },
  uzgun: { brow: 16, browY: 2, mouth: "M84 150 Q100 136 116 150", eyes: "narrow" },
  agliyor: { brow: 20, browY: 2, mouth: "M84 152 Q100 134 116 152", eyes: "closed", tears: true },
  ofkeli: { brow: -18, browY: 6, mouth: "M84 148 L116 148", eyes: "narrow", flush: "#e3641455" },
  sokta: { brow: 0, browY: -8, mouth: "M100 142 m-9 0 a9 11 0 1 0 18 0 a9 11 0 1 0 -18 0", eyes: "wide" },
};

const CHARS = {
  elif: { skin: "#f2d4c2", hair: "#3b2a22", bg: "#dbe8ec", longHair: true },
  murat: { skin: "#e3b896", hair: "#2a2420", bg: "#efe2d3", longHair: false },
};

function eyes(kind: Face["eyes"]): string {
  const at = [80, 120];
  return at
    .map((x) => {
      switch (kind) {
        case "closed": return `<path d="M${x - 8} 108 Q${x} 114 ${x + 8} 108" stroke="#1f2933" stroke-width="3" fill="none" stroke-linecap="round"/>`;
        case "narrow": return `<ellipse cx="${x}" cy="108" rx="7" ry="3.5" fill="#1f2933"/>`;
        case "wide": return `<circle cx="${x}" cy="107" r="8" fill="#fff" stroke="#1f2933" stroke-width="2"/><circle cx="${x}" cy="107" r="3.5" fill="#1f2933"/>`;
        default: return `<circle cx="${x}" cy="108" r="5" fill="#1f2933"/>`;
      }
    })
    .join("");
}

function brows(f: Face): string {
  // brow > 0: iç uçlar yukarı (üzgün/endişeli); < 0: iç uçlar aşağı (öfkeli)
  const y = 92 + f.browY;
  return [
    `<line x1="70" y1="${y}" x2="90" y2="${y - f.brow / 2}" stroke="#2a2420" stroke-width="4" stroke-linecap="round"/>`,
    `<line x1="110" y1="${y - f.brow / 2}" x2="130" y2="${y}" stroke="#2a2420" stroke-width="4" stroke-linecap="round"/>`,
  ].join("");
}

function svg(c: (typeof CHARS)[keyof typeof CHARS], f: Face): string {
  const hairBack = c.longHair ? `<path d="M48 110 Q40 40 100 36 Q160 40 152 110 L156 170 Q100 180 44 170 Z" fill="${c.hair}"/>` : "";
  const hairTop = c.longHair
    ? `<path d="M56 92 Q60 46 100 44 Q140 46 144 92 Q120 66 100 70 Q78 66 56 92 Z" fill="${c.hair}"/>`
    : `<path d="M58 88 Q60 48 100 46 Q140 48 142 88 Q128 70 100 70 Q72 70 58 88 Z" fill="${c.hair}"/><path d="M78 160 Q100 172 122 160 L120 150 Q100 160 80 150 Z" fill="${c.hair}" opacity=".55"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img">
<circle cx="100" cy="100" r="98" fill="${c.bg}"/>
${hairBack}
<path d="M70 168 Q100 200 130 168 L134 200 L66 200 Z" fill="#0f4c5c"/>
<ellipse cx="100" cy="112" rx="44" ry="52" fill="${c.skin}"/>
${hairTop}
${f.flush ? `<ellipse cx="76" cy="128" rx="10" ry="6" fill="${f.flush}"/><ellipse cx="124" cy="128" rx="10" ry="6" fill="${f.flush}"/>` : ""}
${brows(f)}
${eyes(f.eyes)}
<path d="${f.mouth}" stroke="#7a3b2e" stroke-width="3.5" fill="${f.eyes === "wide" ? "#7a3b2e" : "none"}" stroke-linecap="round"/>
${f.tears ? `<path d="M80 116 q-4 10 0 16 q4 -6 0 -16" fill="#6fb3d8"/><path d="M120 116 q-4 10 0 16 q4 -6 0 -16" fill="#6fb3d8"/>` : ""}
${f.sweat ? `<path d="M140 84 q-5 9 0 13 q5 -4 0 -13" fill="#6fb3d8"/>` : ""}
</svg>
`;
}

mkdirSync("public/characters", { recursive: true });
let n = 0;
for (const [name, c] of Object.entries(CHARS)) {
  for (const [emotion, f] of Object.entries(FACES)) {
    writeFileSync(`public/characters/${name}-${emotion}.svg`, svg(c, f));
    n++;
  }
}
console.log(`${n} görsel yazıldı → public/characters/`);
