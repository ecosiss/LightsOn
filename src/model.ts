import { z } from "zod";

export type Kind =
  | "keyboard"
  | "mouse"
  | "headset"
  | "memory"
  | "hub"
  | "board"
  | "gpu"
  | "cooler"
  | "strip"
  | "other"
  | "pad";
export interface Device {
  id: string;
  name: string;
  kind: Kind;
  vendor: string;
  firmware: string;
  direct: boolean;
  modes: string[];
  zones: { name: string; start: number; count: number }[];
  leds: string[];
}
export interface Capability {
  name: string;
  color: boolean;
  brightness: boolean;
  speed: boolean;
}
export interface Light extends Device {
  effects: Capability[];
  provider: "OpenRGB" | "OpenRazer";
  product: string;
  color: [number, number, number] | null;
  current: string | null;
  brightness: number | null;
  native_dim: boolean;
}
export const effects = [
  "Spectrum Wave",
  "Static",
  "Breathing",
  "Rainbow",
  "Color Cycle",
  "Gradient",
  "Ripple",
  "Reactive",
  "Aurora",
  "Starfield",
  "Fire",
  "Temperature",
  "Sequence",
] as const;
export const curveNames = [
  "Manufacturer Default",
  "Quiet",
  "Balanced",
  "Performance",
  "Custom",
] as const;
export const curves: number[][] = [
  [],
  [20, 25, 36, 65, 100],
  [25, 35, 55, 80, 100],
  [40, 55, 76, 95, 100],
];
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const pct = z.number().min(0).max(100);
const title = z
  .string()
  .trim()
  .min(1)
  .max(52)
  .regex(/^[^\x00-\x1f]+$/);
// Read historic profile IDs for round trips only. Never use a saved ID for discovery.
const id = z.string().regex(/^(sim-[a-z]+|(?:rgb|rz)-[a-f0-9]{16})$/);
const index = z.number().int().min(0).max(4095);
const light = z.strictObject({
  effect: title,
  color: hex,
  brightness: pct.int(),
  speed: pct.int(),
  zone: index.nullable(),
  enabled: z.boolean(),
});
export type Choice = z.infer<typeof light>;
const uid = z.string().regex(/^[a-z0-9-]{1,50}$/i);
const layerSchema = z.strictObject({
  id: uid,
  name: title,
  effect: z.enum(effects),
  show: z.boolean(),
  group: z.string().max(32),
  speed: pct,
  angle: z.number().min(0).max(360),
  opacity: pct,
  brightness: pct,
  blend: z.enum(["Normal", "Screen", "Multiply", "Add"]),
  palette: z.array(hex).min(1).max(12),
  targets: z.array(id).max(64),
  leds: z.record(id, z.array(index).max(4096)),
});
const position = z.strictObject({
  x: z.number().min(-2000).max(3000),
  y: z.number().min(-2000).max(3000),
  scale: z.number().min(0.2).max(3),
  angle: z.number().min(-360).max(360),
});
export const profileSchema = z.strictObject({
  version: z.literal(1),
  id: uid,
  name: title,
  layers: z
    .array(layerSchema)
    .min(1)
    .max(32)
    .refine((xs) => new Set(xs.map((x) => x.id)).size === xs.length),
  layout: z.record(id, position),
  hidden: z.array(id).max(128),
  dim: z.record(id, pct),
  overrides: z.record(id, hex),
  labels: z.record(id, title),
  cooling: z.enum(curveNames),
  curve: z.array(pct).length(5),
  fans: z.array(title).length(3),
  lights: z.record(id, light).optional(),
});
export type Profile = z.infer<typeof profileSchema>;
export type Layer = z.infer<typeof layerSchema>;
export type Position = z.infer<typeof position>;
export const uuid = () => crypto.getRandomValues(new Uint32Array(3)).join("-");
export const clamp = (n: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, n));
export const spectrum = [
  "#ff194f",
  "#ff810d",
  "#ffef23",
  "#36ff52",
  "#00ffdb",
  "#1687ff",
  "#7d42ff",
  "#ed27ff",
];
export function makeLayer(
  effect: Layer["effect"] = "Spectrum Wave",
  targets: string[] = [],
): Layer {
  return {
    effect,
    id: uuid(),
    name: effect,
    show: true,
    group: "",
    speed: 35,
    angle: 0,
    brightness: 95,
    opacity: 100,
    blend: "Normal",
    palette:
      effect === "Aurora"
        ? ["#5affbd", "#00bcff", "#8541ff", "#db32ff"]
        : effect === "Fire"
          ? ["#fe2810", "#ff8910", "#fff499"]
          : effect === "Temperature"
            ? ["#399dff", "#ff3b18"]
            : effect === "Static" || effect === "Breathing"
              ? ["#55d94a"]
              : [...spectrum],
    targets,
    leds: {},
  };
}
export function preset(
  name: string,
  effect: Layer["effect"],
  color?: string,
): Profile {
  const layer = makeLayer(effect);
  if (color) layer.palette = [color];
  const layers = [layer];
  return {
    version: 1,
    name,
    id: uuid(),
    layers,
    layout: {},
    hidden: [],
    dim: {},
    labels: {},
    overrides: {},
    cooling: "Manufacturer Default",
    curve: curves[2],
    fans: ["1", "2", "3"],
    lights: {},
  };
}
export function load<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    return schema.parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return fallback;
  }
}
export const prefs = z.object({
  theme: z.enum(["Graphite", "System"]).default("Graphite"),
  device: z.string().default(""),
  razer: z.boolean().default(true),
  poll: z.number().min(1).max(30),
  tray: z.boolean(),
  sdk: z.boolean(),
  monitor: z.boolean(),
  startup: z.string(),
  schedule: z.record(uid, z.string().regex(/^\d\d:\d\d$/)),
  apps: z.record(uid, z.string().max(15)).default({}),
  recent: z.array(hex).max(8),
  profiles: z.array(profileSchema).min(1).max(64),
  active: uid,
});
export type Prefs = z.infer<typeof prefs>;
const profiles = [preset("Default", "Static")];
const defaults: Prefs = {
  device: "",
  theme: "Graphite",
  razer: true,
  poll: 3,
  tray: false,
  sdk: true,
  monitor: true,
  startup: "",
  schedule: {},
  apps: {},
  recent: [],
  profiles,
  active: profiles[0].id,
};
export const settings = load(
  "lights-on-v2",
  prefs,
  load("lights-on-v1", prefs, defaults),
);
