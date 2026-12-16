import { expect, test } from "vitest";
import { compile } from "../src/engine";
import {
  effects,
  examples,
  makeLayer,
  preset,
  profileSchema,
} from "../src/model";
import { simulator } from "../src/hardware/geometry";

test("layer masks preserve underlying colors, with device dimming applied last", () => {
  const [keys, mouse] = simulator;
  const p = preset("Stack", "Static", "#0000ff");
  p.layers[0].brightness = 100;
  p.layers.unshift({
    ...makeLayer("Static", [keys.id]),
    palette: ["#ff0000"],
    brightness: 100,
    opacity: 50,
    leds: { [keys.id]: [4] },
  });
  p.dim[keys.id] = 50;
  const result = compile(p, keys, 0)({ time: 0 });
  expect(result[4]).toEqual([64, 0, 64]);
  expect(result[5]).toEqual([0, 0, 128]);
  expect(compile(p, mouse, 1)({ time: 0 })[4]).toEqual([0, 0, 255]);
  p.overrides[keys.id] = "#00ff00";
  expect(compile(p, keys, 0)({ time: 0 })[4]).toEqual([0, 128, 0]);
});

test("temperature layers yield to lower layers when readings disappear", () => {
  const p = preset("Heat", "Static", "#000000");
  p.layers.unshift({ ...makeLayer("Temperature"), brightness: 100 });
  const render = compile(p, simulator[1], 0);
  expect(render({ time: 0, temperature: 96 })[0]).toEqual([255, 59, 24]);
  expect(render({ time: 1 })[0]).toEqual([0, 0, 0]);
});

test("spatial gradients depend on global position, not controller index", () => {
  const d = simulator[1];
  const p = preset("Spatial", "Gradient");
  const origin = { x: 0, y: 0, scale: 1, angle: 0 };
  p.layout[d.id] = origin;
  const frame = compile(p, d, 0)({ time: 0 });
  expect(compile(p, d, 5)({ time: 1 })).toEqual(frame);
  p.layout[d.id] = { ...origin, x: 600 };
  expect(compile(p, d, 0)({ time: 0 })).not.toEqual(frame);
});

test("frames cover advertised channels, including a single shared ARGB output", () => {
  const hub = simulator.find((d) => d.kind === "hub")!;
  expect(hub.zones).toHaveLength(1);
  expect(
    simulator.filter((d) => d.kind === "keyboard").map((d) => d.leds.length),
  ).toEqual([104, 87]);
  for (const d of simulator) {
    const n = d.zones.reduce((s, z) => s + z.count, 0);
    for (const effect of effects) {
      const frame = compile(
        preset("Check", effect),
        d,
        0,
      )({ time: 125.125, temperature: 53 });
      expect(frame).toHaveLength(n);
      expect(
        frame.every(
          (c) =>
            c.length === 3 &&
            c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255),
        ),
      ).toBe(true);
    }
  }
});

test("profile import rejects invalid capabilities, malformed hardware IDs and unsafe values", () => {
  const [p] = examples();
  expect(profileSchema.parse(JSON.parse(JSON.stringify(p)))).toEqual(p);
  for (const changes of [
    { version: 2 },
    { pwm: 0 },
    { curve: [0, 0, 0, 0, 101] },
    { overrides: { "../../dev/hidraw0": "#ffffff" } },
    { layers: [p.layers[0], p.layers[0]] },
    { layers: [{ ...p.layers[0], palette: ["red"] }] },
    { layers: [{ ...p.layers[0], leds: { "sim-mouse": [4096] } }] },
  ])
    expect(profileSchema.safeParse({ ...p, ...changes }).success).toBe(false);
});
