import { clamp, type Device, type Profile, type Layer } from "./model";
import { points, world, place } from "./hardware/geometry";

export type RGB = [number, number, number];
export const rgb = (hex: string): RGB =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
export const hex = (c: RGB) =>
  "#" +
  c
    .map((x) =>
      Math.round(clamp(x, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const fract = (x: number) => x - Math.floor(x);
const tau = Math.PI * 2;
export function hsv([r, g, b]: RGB): RGB {
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    diff = hi - lo;
  const h =
    diff === 0
      ? 0
      : hi === r
        ? (g - b) / diff
        : hi === g
          ? 2 + (b - r) / diff
          : 4 + (r - g) / diff;
  return [
    Math.round((h * 60 + 360) % 360),
    hi ? Math.round((100 * diff) / hi) : 0,
    Math.round((100 * hi) / 255),
  ];
}
export function fromHsv([h, s, v]: RGB): RGB {
  return [5, 3, 1].map((i) => {
    const k = (i + h / 60) % 6;
    return 2.55 * v * (1 - (s / 100) * clamp(Math.min(k, 4 - k), 0, 1));
  }) as RGB;
}
export function blend(a: RGB, b: RGB, layer: Layer, level: number): RGB {
  return a.map((v, k) => {
    const c = (b[k] * level * layer.brightness) / 100;
    const out =
      layer.blend === "Screen"
        ? 255 - ((255 - v) * (255 - c)) / 255
        : layer.blend === "Multiply"
          ? (v * c) / 255
          : layer.blend === "Add"
            ? Math.min(v + c, 255)
            : c;
    return mix(v, out, layer.opacity / 100);
  }) as RGB;
}
export type Input = {
  time: number;
  temperature?: number;
  hit?: { id: string; index: number; time: number };
};
export function compile(p: Profile, d: Device, index: number) {
  const pos = place(p, d, index);
  const layers = p.layers
    .filter((l) => l.show && (!l.targets.length || l.targets.includes(d.id)))
    .reverse()
    .map((l) => ({
      l,
      palette: l.palette.map(rgb),
      angle: (l.angle * Math.PI) / 180,
      set: l.leds[d.id] ? new Set(l.leds[d.id]) : null,
    }));
  const dim = (p.dim[d.id] ?? 100) / 100;
  const solid = p.overrides[d.id] ? rgb(p.overrides[d.id]) : null;
  const coords = points(d).map(([x, y]) => world(d, pos, x, y));
  return ({ time, temperature, hit }: Input) =>
    coords.map(({ x, y }, i): RGB => {
      let color: RGB = [0, 0, 0];
      for (const { l, palette, angle, set } of layers) {
        if (solid) break;
        if (set && !set.has(i)) continue;
        const s = (time * l.speed) / 440;
        const axis = (x - 500) * Math.cos(angle) + (y - 320) * Math.sin(angle);
        const radial = Math.hypot(x - 500, y - 320);
        const seed = fract(Math.sin(i * 947.2 + index) * 17345.6);
        let phase = 0,
          level = 1,
          wrap = true;
        switch (l.effect) {
          case "Static":
            break;
          case "Breathing":
            level = 0.1 + 0.9 * (0.5 + 0.5 * Math.cos(s * tau));
            break;
          case "Spectrum Wave":
            phase =
              axis / 880 +
              0.53 -
              s +
              (d.kind === "hub" ? i / d.leds.length : 0);
            break;
          case "Gradient":
            phase = clamp(axis / 900 + 0.5, 0, 1);
            wrap = false;
            break;
          case "Rainbow":
            phase = i / Math.max(d.leds.length, 1) - s;
            break;
          case "Color Cycle":
            phase = s;
            break;
          case "Sequence":
            phase = Math.floor(s * palette.length) / palette.length;
            break;
          case "Ripple":
            phase = radial / 360 - s;
            level =
              0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(phase * tau), 4);
            break;
          case "Reactive":
            if (
              !hit ||
              hit.id !== d.id ||
              hit.index !== i ||
              time - hit.time > 1.2
            )
              continue;
            level = clamp(1 - (time - hit.time) / 1.2, 0, 1);
            break;
          case "Aurora":
            phase = x / 900 + 0.26 * Math.sin(y / 110 + x / 147 + s * tau) - s;
            break;
          case "Fire":
            phase =
              0.5 +
              0.25 * Math.sin(s * 67 + i) +
              0.24 * Math.sin(s * 120 + seed * 52);
            wrap = false;
            level = 0.4 + 0.6 * phase;
            break;
          case "Starfield":
            phase = seed;
            level = Math.pow(0.5 + 0.5 * Math.sin(seed * 64 + s * 18), 16);
            break;
          case "Temperature":
            if (temperature == null) continue;
            phase = clamp((temperature - 30) / 55, 0, 1);
            wrap = false;
            break;
        }
        const t = wrap
          ? fract(phase) * palette.length
          : phase * (palette.length - 1);
        const k = Math.floor(t),
          first = palette[k],
          second = palette[(k + 1) % palette.length];
        const next = first.map((v, j) => mix(v, second[j], t - k)) as RGB;
        color = blend(color, next, l, level);
      }
      return (solid ?? color).map((v) =>
        Math.round(clamp(v * dim, 0, 255)),
      ) as RGB;
    });
}
