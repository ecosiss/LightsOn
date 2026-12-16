import {
  CircuitBoard,
  Cpu,
  Headphones,
  Mouse,
  Fan,
  Monitor,
  Lightbulb,
} from "lucide-react";
import type { Light, Choice, Kind } from "../model";

// These are original illustrations. Only the matched US layout gets the Mini.
const registry: Record<string, string> = {
  "OpenRazer:1532:02b0/en_US": "mini-us",
};
const categories: Partial<Record<Kind, string>> = {
  keyboard: "keyboard",
  memory: "memory",
};
export function Viewer({
  device: d,
  choice,
  master = true,
}: {
  device: Light;
  choice?: Choice;
  master?: boolean;
}) {
  const exact = registry[`${d.provider}:${d.product}`];
  const art =
    exact ??
    (d.kind === "board" &&
    d.zones.some((z) => /addressable rgb header/i.test(z.name))
      ? "header"
      : categories[d.kind]);
  const cap = d.effects.find((e) => e.name === choice?.effect);
  const paint = cap?.color
    ? choice?.color
    : "linear-gradient(105deg,#fa5b75,#ffae53,#8dea59,#28dddc,#589bff,#d770ff)";
  const opacity =
    choice?.enabled && master
      ? cap?.brightness
        ? choice.brightness / 100
        : 1
      : 0;
  if (!art) {
    const Icon =
      (
        {
          mouse: Mouse,
          board: CircuitBoard,
          headset: Headphones,
          gpu: Cpu,
          cooler: Fan,
          pad: Monitor,
        } as Partial<Record<Kind, typeof Cpu>>
      )[d.kind] ?? Lightbulb;
    return (
      <Icon
        aria-label={d.kind}
        size={choice ? 110 : 24}
        strokeWidth={1.1}
        style={{ color: opacity && cap?.color ? paint : "var(--muted)" }}
      />
    );
  }
  const src = `/hardware/${art}`;
  if (!choice)
    return (
      <img
        className="thumbnail"
        alt=""
        loading="lazy"
        src={src + "-mini.webp"}
      />
    );
  const mask = `url(${src}-light.webp) center/contain no-repeat`;
  return (
    <div
      className={`viewer ${art}`}
      role="img"
      aria-label={
        exact
          ? `${d.name} lighting preview`
          : `${art} lighting preview · category view`
      }
      title={exact ? "Lighting preview" : "Category preview"}
    >
      <img alt="" src={src + ".webp"} draggable={false} />
      {opacity > 0 && (
        <div style={{ background: paint, opacity, WebkitMask: mask, mask }} />
      )}
    </div>
  );
}
