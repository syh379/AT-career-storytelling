/*
 * holo-cards.js — the "7b · Holographic cards" colors (light and dark) as a tiny module.
 * No dependencies, no extra DOM: everything is one `background` + a transparent border.
 *
 *   import { holoCardStyle, applyHoloCard, popularityFromRank } from './holo-cards.js';
 *
 *   applyHoloCard(el, 0.8);                               // light theme
 *   applyHoloCard(el, 0.8, { theme: 'dark', seed: id });  // dark theme, varied by card id
 *   <div style={holoCardStyle(0.8, { seed: id })}>…</div> // React: returns a style object
 *
 * popularity: 0..1 (or 0..100). Feed it a percentile within the community, not raw counts;
 *             popularityFromRank(rank, total) does that for you (rank 0 = most popular).
 * seed:       any number or string (a card id works). Picks which colors and angle a card gets,
 *             so a feed has variety. The same seed always gives the same look.
 * Returned style also sets --holo-secondary for secondary text: color: var(--holo-secondary).
 */

const COLORS = [[233, 178, 127], [240, 203, 124], [164, 199, 149], [127, 178, 127], [139, 155, 224]]; // amande, honey, sage, fern, periwinkle
const EDGE = COLORS.map((c) => c.join(', '));

const mix = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function seedToInt(seed) {
  if (typeof seed === 'number') return Math.abs(Math.floor(seed));
  let h = 0;
  for (const ch of String(seed ?? '')) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

function edgeLayer(alpha, angle) {
  const a = alpha.toFixed(3);
  return `linear-gradient(${angle}deg, ${EDGE.map((c) => `rgba(${c}, ${a})`).join(', ')}) border-box`;
}

function sheenLayer(alpha) {
  const a = (0.5 * alpha).toFixed(3);
  return `linear-gradient(115deg, rgba(255, 255, 255, 0) 35%, rgba(255, 255, 255, ${a}) 50%, rgba(255, 255, 255, 0) 65%) padding-box`;
}

/** Returns a style object (works as React inline style; use styleToCss() for a CSS string). */
export function holoCardStyle(popularity, { theme = 'light', seed = 0 } = {}) {
  let p = Number(popularity) || 0;
  if (p > 1) p /= 100;
  p = clamp01(p);
  const n = seedToInt(seed), rot = (n * 2) % 5;
  const order = COLORS.slice(rot).concat(COLORS.slice(0, rot));

  if (theme === 'dark') {
    const base = mix([19, 34, 25], [42, 61, 49], p); // #132219 → #2a3d31
    const a = 0.05 + 0.5 * Math.pow(p, 1.2);
    const corner = ['100% 100%', '0% 100%', '100% 0%'][n % 3];
    const glow = `radial-gradient(120% 130% at ${corner}, rgba(${order[0].join(', ')}, ${a.toFixed(3)}) 0%, rgba(${order[1].join(', ')}, ${(a * 0.55).toFixed(3)}) 45%, rgba(${order[2].join(', ')}, 0) 80%) padding-box`;
    const baseRgb = `rgb(${base.join(', ')})`;
    return {
      background: [sheenLayer(Math.pow(p, 2) * 0.18), glow, `linear-gradient(${baseRgb}, ${baseRgb}) padding-box`, edgeLayer(0.08 + 0.72 * p, 120), `linear-gradient(${baseRgb}, ${baseRgb}) border-box`].join(', '),
      border: '1px solid transparent',
      boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.05)',
      color: '#ffffff',
      '--holo-secondary': '#d6e3cf'
    };
  }

  const base = mix([248, 250, 246], [230, 236, 226], p); // #f8faf6 → #e6ece2
  const a = (0.02 + 0.66 * Math.pow(p, 1.25)).toFixed(3);
  const angle = 115 + ((n * 23) % 40);
  const tint = `linear-gradient(${angle}deg, ${order.slice(0, 3).map((c, k) => `rgba(${c.join(', ')}, ${a}) ${k * 50}%`).join(', ')}) padding-box`;
  const baseRgb = `rgb(${base.join(', ')})`;
  return {
    background: [sheenLayer(Math.pow(p, 2) * 0.55), tint, `linear-gradient(${baseRgb}, ${baseRgb}) padding-box`, edgeLayer(0.85 * Math.pow(p, 1.3), 120), `linear-gradient(${baseRgb}, ${baseRgb}) border-box`].join(', '),
    border: '1.5px solid transparent',
    boxShadow: '0 0 0 1px rgba(11, 8, 41, 0.07)',
    color: '#0b0829',
    '--holo-secondary': '#3a3656'
  };
}

/** Applies the style to a DOM element. */
export function applyHoloCard(el, popularity, options) {
  const s = holoCardStyle(popularity, options);
  el.style.background = s.background;
  el.style.border = s.border;
  el.style.boxShadow = s.boxShadow;
  el.style.color = s.color;
  el.style.setProperty('--holo-secondary', s['--holo-secondary']);
  return el;
}

/** "background: …; border: …; color: …; --holo-secondary: …" for templates or server rendering. */
export function styleToCss(style) {
  return Object.entries(style).map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}: ${v}`).join('; ');
}

/** Rank within a community (0 = most popular) → popularity 0..1. */
export function popularityFromRank(rank, total) {
  if (total <= 1) return 1;
  return clamp01(1 - rank / (total - 1));
}
