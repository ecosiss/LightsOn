import type { Device, Kind, Position, Profile } from "../model";

export type Key = { name: string; x: number; y: number; w: number; h: number };
function keyboard(full: boolean) {
  const keys: Key[] = [];
  function row(x: number, y: number, s: string) {
    for (const part of s.split(" ")) {
      const [name, w = "1", h = "1"] = part.split(":");
      if (name !== "_")
        keys.push({
          name: name.replaceAll("~", " "),
          x: 12 + x * 36,
          y: 13 + y * 36,
          w: +w * 36 - 3,
          h: +h * 36 - 3,
        });
      x += +w;
    }
  }
  row(0, 0, "Esc _:1 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12");
  row(0, 1.4, "` 1 2 3 4 5 6 7 8 9 0 - = Backspace:2");
  row(0, 2.4, "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5");
  row(0, 3.4, "Caps~Lock:1.75 A S D F G H J K L ; ' Enter:2.25");
  row(0, 4.4, "Shift:2.25 Z X C V B N M , . / Shift:2.75");
  row(
    0,
    5.4,
    "Ctrl:1.25 Win:1.25 Alt:1.25 ━━━:6.25 Alt:1.25 Fn:1.25 Menu:1.25 Ctrl:1.25",
  );
  row(15.35, 0, "Prt ScL Brk");
  row(15.35, 1.4, "Ins Home Pg↑");
  row(15.35, 2.4, "Del End Pg↓");
  row(16.35, 4.4, "↑");
  row(15.35, 5.4, "← ↓ →");
  if (full) {
    row(18.7, 1.4, "Num / * –");
    row(18.7, 2.4, "7 8 9 +:1:2");
    row(18.7, 3.4, "4 5 6");
    row(18.7, 4.4, "1 2 3 Enter:1:2");
    row(18.7, 5.4, "0:2 .");
  }
  return keys;
}
export const full = keyboard(true),
  tkl = keyboard(false);
function sim(
  kind: Kind,
  name: string,
  zones: [string, number][],
  key: string = kind,
  keys?: Key[],
): Device {
  let start = 0;
  return {
    kind,
    name,
    id: `sim-${key}`,
    vendor: "Lights On",
    firmware: "Simulation",
    direct: true,
    modes: ["Direct"],
    leds:
      keys?.map((k) => k.name) ??
      zones.flatMap(([label, n]) =>
        Array.from({ length: n }, (_, i) => `${label} ${i + 1}`),
      ),
    zones: zones.map(([name, count]) => {
      const zone = { name, count, start };
      start += count;
      return zone;
    }),
  };
}
export const simulator = [
  sim(
    "keyboard",
    "RGB Keyboard",
    [
      ["Main keys", 74],
      ["Navigation", 13],
      ["Number pad", 17],
    ],
    "keyboard",
    full,
  ),
  sim("mouse", "Gaming Mouse", [
    ["Scroll wheel", 1],
    ["Logo", 1],
    ["Edge lighting", 16],
  ]),
  sim("hub", "ARGB Fan Hub", [["Shared ARGB", 32]]),
  sim("memory", "RGB Memory", [
    ["DIMM 1", 12],
    ["DIMM 2", 12],
  ]),
  sim("strip", "LED Strip", [["Strip", 32]]),
  sim("headset", "RGB Headset", [
    ["Left", 1],
    ["Right", 1],
  ]),
  sim(
    "keyboard",
    "TKL Keyboard",
    [
      ["Main keys", 74],
      ["Navigation", 13],
    ],
    "tkl",
    tkl,
  ),
  sim("board", "Motherboard", [
    ["I/O cover", 1],
    ["Chipset", 1],
  ]),
  sim("gpu", "Graphics Card", [["Backplate", 12]]),
  sim("cooler", "USB Controller", [
    ["Channel A", 1],
    ["Channel B", 1],
  ]),
];
export const categories: Record<Kind, string> = {
  keyboard: "Keyboards",
  mouse: "Mice",
  hub: "Fan hubs",
  memory: "Memory",
  cooler: "Cooling controllers",
  strip: "Lighting controllers",
  gpu: "Graphics cards",
  headset: "Headsets",
  board: "Motherboards",
  pad: "Mousepads",
  other: "Other devices",
};
export const generic = (d: Device) => !d.id.startsWith("sim-");
export const shape = (d: Device): [number, number] => {
  if (generic(d)) return [540, 230];
  switch (d.kind) {
    case "keyboard":
      return [d.id === "sim-tkl" ? 682 : 840, 254];
    case "mouse":
      return [152, 252];
    case "hub":
      return [706, 222];
    case "memory":
      return [154, 236];
    case "headset":
    case "board":
      return [300, 300];
    case "strip":
      return [800, 38];
    default:
      return [450, 220];
  }
};
const places: Record<string, number[]> = {
  "sim-keyboard": [38, 56, 0.89],
  "sim-mouse": [815, 45, 0.98],
  "sim-hub": [51, 368, 1.02],
  "sim-memory": [816, 364, 0.95],
  "sim-strip": [83, 290, 1],
  "sim-tkl": [50, 55, 1],
  "sim-headset": [550, 320, 1],
  "sim-cooler": [80, 310, 1],
  "sim-gpu": [150, 50, 1],
  "sim-board": [500, 20, 1],
};
export function place(p: Profile, d: Device, i = 0): Position {
  const [x, y, scale] = places[d.id] ?? [
    40 + (i % 2) * 485,
    50 + Math.floor(i / 2) * 250,
    0.8,
  ];
  return p.layout[d.id] ?? { x, y, scale, angle: 0 };
}
export function dimensions(d: Device, pos: Position) {
  const [w, h] = shape(d);
  return { w: w * pos.scale, h: h * pos.scale };
}
export function points(d: Device) {
  const n = d.leds.length;
  const [w, h] = shape(d);
  const cols = Math.ceil(Math.sqrt(n * 2.4));
  return d.leds.map((_, i): [number, number] => {
    if (generic(d))
      return [
        20 + (500 * ((i % cols) + 0.5)) / cols,
        20 + (190 * (Math.floor(i / cols) + 0.5)) / Math.ceil(n / cols),
      ];
    if (d.kind === "keyboard") {
      const k = (d.id === "sim-tkl" ? tkl : full)[i];
      return [k.x + k.w / 2, k.y + k.h / 2];
    }
    if (d.kind === "hub")
      return [
        353 + 90 * Math.sin((i * Math.PI) / 16),
        111 - 90 * Math.cos((i * Math.PI) / 16),
      ];
    if (d.kind === "memory") return [i < 12 ? 37 : 117, 15 + (i % 12) * 18];
    if (d.kind === "mouse")
      return i < 2
        ? [76, i === 0 ? 52 : 170]
        : [
            76 - 68 * Math.cos(((i - 2) * Math.PI) / 15),
            156 + 88 * Math.sin(((i - 2) * Math.PI) / 15),
          ];
    return [(w * (i + 0.5)) / n, h / 2];
  });
}
export function world(d: Device, pos: Position, x: number, y: number) {
  const a = (pos.angle * Math.PI) / 180,
    { w, h } = dimensions(d, pos);
  const dx = x * pos.scale - w / 2,
    dy = y * pos.scale - h / 2;
  return {
    x: pos.x + w / 2 + dx * Math.cos(a) - dy * Math.sin(a),
    y: pos.y + h / 2 + dx * Math.sin(a) + dy * Math.cos(a),
  };
}
