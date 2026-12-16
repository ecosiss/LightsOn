import type { Device, Kind } from "../src/model";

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
