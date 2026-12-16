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
const id = z.string().regex(/^(sim-[a-z]+|rgb-[a-f0-9]{16})$/);
const uid = z.string().regex(/^[a-z0-9-]{1,50}$/i);
const index = z.number().int().min(0).max(4095);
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
  if (name === "Gaming") {
    layers.push(
      {
        ...makeLayer("Breathing", ["sim-mouse"]),
        name: "Pulse",
        palette: ["#29c6ff"],
      },
      { ...makeLayer("Static"), name: "Base Color", palette: ["#a24bff"] },
    );
  }
  return {
    version: 1,
    name,
    id: uuid(),
    layers,
    layout: {},
    hidden: [
      "sim-tkl",
      "sim-headset",
      "sim-board",
      "sim-gpu",
      "sim-cooler",
      "sim-strip",
    ],
    dim: {},
    labels: {},
    overrides: {},
    cooling: "Balanced",
    curve: curves[2],
    fans: ["Front intake 1", "Front intake 2", "Front intake 3"],
  };
}
export function examples() {
  return [
    preset("Gaming", "Spectrum Wave"),
    preset("Productivity", "Static", "#d1eeff"),
    preset("Minimal", "Static", "#79ffbd"),
    preset("Rainbow", "Rainbow"),
    preset("Aurora", "Aurora"),
    preset("Night Mode", "Static", "#66310b"),
    preset("Lights Off", "Static", "#000000"),
  ];
}
export function load<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    return schema.parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return fallback;
  }
}
export const prefs = z.object({
  accent: hex,
  scale: z.number().min(0.85).max(1.25),
  animate: z.boolean(),
  fps: z.number().min(1).max(30),
  poll: z.number().min(1).max(30),
  tray: z.boolean(),
  sdk: z.boolean(),
  monitor: z.boolean(),
  grid: z.boolean(),
  snap: z.boolean(),
  left: z.number().min(180).max(420),
  right: z.number().min(235).max(440),
  startup: z.string(),
  schedule: z.record(uid, z.string().regex(/^\d\d:\d\d$/)),
  apps: z.record(uid, z.string().max(15)).default({}),
  swatches: z.array(hex).max(12),
  recent: z.array(hex).max(8),
  simulation: z.boolean().nullable(),
  profiles: z.array(profileSchema).min(1).max(64),
  active: uid,
});
export type Prefs = z.infer<typeof prefs>;
const profiles = examples();
export const settings = load("lights-on-v1", prefs, {
  accent: "#55d94a",
  scale: 1,
  animate: true,
  fps: 15,
  poll: 2,
  tray: false,
  sdk: true,
  monitor: true,
  grid: true,
  snap: true,
  left: 225,
  right: 282,
  startup: "",
  schedule: {},
  apps: {},
  swatches: [
    "#ff2448",
    "#ff9600",
    "#ffe835",
    "#55d94a",
    "#20dfff",
    "#367bff",
    "#983bff",
    "#ff47c8",
  ],
  recent: [],
  simulation: null,
  profiles,
  active: profiles[0].id,
});
