// Geometry used by imported v1 layer profiles on SDK devices.
import type { Device, Position, Profile } from "../model";

export function place(p: Profile, d: Device, i = 0): Position {
  return (
    p.layout[d.id] ?? {
      x: 40 + (i % 2) * 485,
      y: 50 + Math.floor(i / 2) * 250,
      scale: 0.8,
      angle: 0,
    }
  );
}
export function points(d: Device) {
  const n = d.leds.length,
    cols = Math.ceil(Math.sqrt(n * 2.4));
  return d.leds.map((_, i): [number, number] => [
    20 + (500 * ((i % cols) + 0.5)) / cols,
    20 + (190 * (Math.floor(i / cols) + 0.5)) / Math.ceil(n / cols),
  ]);
}
export function world(_d: Device, pos: Position, x: number, y: number) {
  const a = (pos.angle * Math.PI) / 180,
    dx = (x - 270) * pos.scale,
    dy = (y - 115) * pos.scale;
  return {
    x: pos.x + 270 * pos.scale + dx * Math.cos(a) - dy * Math.sin(a),
    y: pos.y + 115 * pos.scale + dx * Math.sin(a) + dy * Math.cos(a),
  };
}
