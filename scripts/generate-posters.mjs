// One-off generator for the 10 local placeholder poster images used by the movie
// catalog seed (real posters aren't available from the TMDB ID export file).
import { mkdirSync, writeFileSync } from "node:fs";

const OUT_DIR = new URL("../public/img/posters/", import.meta.url);
mkdirSync(OUT_DIR, { recursive: true });

const POSTER_COUNT = 10;
const WIDTH = 300;
const HEIGHT = 450;

function poster(index) {
  const hue = Math.round((360 / POSTER_COUNT) * index);
  const hue2 = (hue + 40) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="hsl(${hue},60%,32%)" />
      <stop offset="100%" stop-color="hsl(${hue2},50%,14%)" />
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#g)" />
  <circle cx="${WIDTH / 2}" cy="${HEIGHT / 2 - 20}" r="48" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="6" />
  <polygon points="${WIDTH / 2 - 16},${HEIGHT / 2 - 44} ${WIDTH / 2 - 16},${HEIGHT / 2 + 4} ${WIDTH / 2 + 24},${HEIGHT / 2 - 20}" fill="rgba(255,255,255,0.6)" />
  <text x="${WIDTH / 2}" y="${HEIGHT - 32}" text-anchor="middle" font-family="sans-serif" font-size="20" fill="rgba(255,255,255,0.7)">Poster ${index + 1}</text>
</svg>`;
}

for (let i = 0; i < POSTER_COUNT; i++) {
  const name = `poster-${String(i + 1).padStart(2, "0")}.svg`;
  writeFileSync(new URL(name, OUT_DIR), poster(i));
  console.log(`wrote ${name}`);
}
