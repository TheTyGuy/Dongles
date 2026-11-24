// Player colors. Everyone picks one from the list in the lobby. When two or more
// players pick the same color, each gets a different shade of it (by join order)
// so they're still easy to tell apart.

export const PLAYER_COLORS = [
  { id: 'red', name: 'Red', hex: '#e63946' },
  { id: 'orange', name: 'Orange', hex: '#f77f00' },
  { id: 'yellow', name: 'Yellow', hex: '#f4c20d' },
  { id: 'green', name: 'Green', hex: '#2a9d4f' },
  { id: 'teal', name: 'Teal', hex: '#1a9e9e' },
  { id: 'blue', name: 'Blue', hex: '#1d6fd8' },
  { id: 'purple', name: 'Purple', hex: '#8e44c9' },
  { id: 'pink', name: 'Pink', hex: '#f15bb5' },
  { id: 'brown', name: 'Brown', hex: '#8d5a2b' },
  { id: 'slate', name: 'Slate', hex: '#5a6b7d' },
] as const;

export type ColorId = (typeof PLAYER_COLORS)[number]['id'];

export const isColorId = (v: unknown): v is ColorId => PLAYER_COLORS.some((c) => c.id === v);

export const baseHex = (id: string) => PLAYER_COLORS.find((c) => c.id === id)?.hex ?? PLAYER_COLORS[0].hex;

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

// Shade steps for the 1st, 2nd, 3rd… player on the same color: base, darker, lighter, …
const SHADE_STEPS = [0, -16, 16, -28, 26, -38, 34];

/** The exact shade a player on color `id` gets when they are the `nth` (0-based) on it. */
export function shade(id: string, nth: number): string {
  if (nth === 0) return baseHex(id);
  const [h, s, l] = hexToHsl(baseHex(id));
  const step = SHADE_STEPS[nth % SHADE_STEPS.length] + Math.floor(nth / SHADE_STEPS.length) * 6;
  // Nudge the hue a little too, so close shades still read as different.
  const hue = (h + (nth % 2 ? 8 : -8) * Math.ceil(nth / 2) + 360) % 360;
  return hslToHex(hue, s, Math.max(18, Math.min(82, l + step)));
}

/** playerId → the color they're shown in, with shared picks split into shades by join order. */
export function playerColors(players: { id: string; color: string; joinedAt: number }[]): Record<string, string> {
  const byColor = new Map<string, { id: string; joinedAt: number }[]>();
  for (const p of players) {
    const list = byColor.get(p.color) ?? [];
    list.push(p);
    byColor.set(p.color, list);
  }
  const out: Record<string, string> = {};
  for (const [color, list] of byColor) {
    list.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
    list.forEach((p, nth) => (out[p.id] = shade(color, nth)));
  }
  return out;
}

/** The first color nobody has picked yet (or the least-used one). */
export function freeColor(taken: string[]): ColorId {
  const counts = PLAYER_COLORS.map((c) => taken.filter((t) => t === c.id).length);
  const min = Math.min(...counts);
  return PLAYER_COLORS[counts.indexOf(min)].id;
}
