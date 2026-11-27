// Writes one illustrated placeholder avatar per seed profile to public/avatars.
// Uses DiceBear's "notionists" style (CC0), so no stock photos of real people
// are needed and the app runs without fetching any external images.
// Run: npm run avatars
import fs from "node:fs";
import path from "node:path";
import { createAvatar } from "@dicebear/core";
import { notionists } from "@dicebear/collection";

// Hair variants picked by eye from the style's contact sheet, so each
// placeholder roughly fits the profile's name.
const FEMININE_HAIR = [58, 41, 47, 37, 28, 46, 59, 23, 43, 39, 10, 48, 36, 2, 57, 8, 45, 63];
const MASCULINE_HAIR = [60, 44, 33, 52, 25, 40, 19, 29, 13, 35, 55, 21, 49, 5, 27, 16];
const WOMEN = new Set([
  "p01",
  "p03",
  "p05",
  "p07",
  "p09",
  "p11",
  "p13",
  "p15",
  "p17",
  "p19",
  "p21",
  "p23",
  "p25",
  "p27",
  "p28",
  "p30",
  "p32",
]);
const variant = (n) => `variant${String(n).padStart(2, "0")}`;

const BACKGROUNDS = ["ffd6c9", "ffe7a8", "cdeccf", "c8e3ff", "e3d4ff", "ffd1e8", "d4f1ee", "fde2c4"];
const out = path.join(import.meta.dirname, "..", "public", "avatars");
fs.mkdirSync(out, { recursive: true });

let women = 0;
let men = 0;
for (let i = 1; i <= 32; i++) {
  const id = `p${String(i).padStart(2, "0")}`;
  const isWoman = WOMEN.has(id);
  const hair = isWoman ? FEMININE_HAIR[women++ % FEMININE_HAIR.length] : MASCULINE_HAIR[men++ % MASCULINE_HAIR.length];
  const svg = createAvatar(notionists, {
    seed: `coy-${id}`,
    hair: [variant(hair)],
    beardProbability: isWoman ? 0 : 35,
    backgroundColor: [BACKGROUNDS[i % BACKGROUNDS.length]],
    scale: 100,
  }).toString();
  fs.writeFileSync(path.join(out, `${id}.svg`), svg);
}
console.log("wrote 32 avatars to", out);
