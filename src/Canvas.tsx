import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  MousePointer2,
  Hand,
  BoxSelect,
  Grid2X2,
  Magnet,
  Scan,
  RotateCw,
  Undo2,
  Redo2,
  Plus,
  Minus,
  Pause,
  Play,
  RotateCcw,
  Focus,
  EyeOff,
  SlidersHorizontal,
  GripVertical,
  MoveDiagonal,
  SquareMousePointer,
} from "lucide-react";
import { Button, usePopup } from "./controls";
import { Hardware } from "./hardware/Hardware";
import { dimensions, place, world, shape } from "./hardware/geometry";
import { clamp, type Device, type Position } from "./model";
import {
  get,
  set,
  edit,
  history,
  pref,
  useApp,
  devices,
  type Tool,
} from "./store";
import { selectDevice, toggleDevice, Empty } from "./Studio";

const tools: Tool[] = ["Select", "Pan", "Box select", "Select LEDs"];
const names = ["Select (V)", "Pan (H)", "Box select (B)", "Select LEDs (L)"];
const zero = { x: 0, y: 0 };
type Point = typeof zero;
function bounds(d: Device, pos: Position) {
  const [w, h] = shape(d);
  const pts = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ].map(([x, y]) => world(d, pos, x, y));
  return {
    x: Math.min(...pts.map((p) => p.x)),
    y: Math.min(...pts.map((p) => p.y)),
    right: Math.max(...pts.map((p) => p.x)),
    bottom: Math.max(...pts.map((p) => p.y)),
  };
}
export function Canvas() {
  const s = useApp(),
    p = s.profile,
    { tool, selection, prefs, playing } = s;
  const { menu } = usePopup();
  const area = useRef<HTMLDivElement>(null);
  const [size, measure] = useState({ w: 800, h: 600 }),
    [zoom, setZoom] = useState(1),
    [pan, move] = useState(zero),
    [base, center] = useState({ x: 500, y: 320, factor: 1 });
  const [box, mark] = useState<number[]>([]);
  const drag = useRef<((e: PointerEvent) => void) | undefined>(undefined);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      measure({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  const scale = zoom * base.factor * Math.min(size.w / 1000, size.h / 640);
  const ox = size.w / 2 + pan.x - base.x * scale,
    oy = size.h / 2 + pan.y - base.y * scale;
  const items = devices(s).flatMap((d, i) =>
    p.hidden.includes(d.id) ? [] : [{ d, i, pos: place(p, d, i) }],
  );
  const chosen = items.filter(({ d }) => selection[d.id]);
  function fit() {
    move(zero);
    setZoom(1);
    if (!items.length) return;
    const ext = items.map(({ d, pos }) => bounds(d, pos));
    const minX = Math.min(...ext.map((b) => b.x)),
      maxX = Math.max(...ext.map((b) => b.right)),
      minY = Math.min(...ext.map((b) => b.y)),
      maxY = Math.max(...ext.map((b) => b.bottom));
    center({
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      factor: Math.min(900 / (maxX - minX), 540 / (maxY - minY)),
    });
  }
  const resetView = () => {
    move(zero);
    setZoom(1);
    center({ x: 500, y: 320, factor: 1 });
  };
  useEffect(() => {
    resetView();
  }, [s.mode, p.id]);
  function zoomBy(factor: number, x = 0, y = 0) {
    const next = clamp(zoom * factor, 0.2, 5);
    move({
      x: x + ((pan.x - x) * next) / zoom,
      y: y + ((pan.y - y) * next) / zoom,
    });
    setZoom(next);
  }
  function transform(id: string, props: Partial<Position>) {
    const item = items.find((t) => t.d.id === id);
    if (item)
      edit({ layout: { ...p.layout, [id]: { ...item.pos, ...props } } });
  }
  function start(e: PointerEvent) {
    if (e.button === 2) return;
    const node = e.target as Element,
      el = node.closest<HTMLElement>("[data-id]");
    const item = items.find((t) => t.d.id === el?.dataset.id);
    const r = area.current!.getBoundingClientRect(),
      unit = r.width / size.w;
    const point = (ev: PointerEvent): Point => ({
      x: (ev.clientX - r.left) / unit,
      y: (ev.clientY - r.top) / unit,
    });
    const origin = point(e),
      add = e.ctrlKey || e.shiftKey || e.metaKey;
    area.current!.setPointerCapture(e.pointerId);
    if (e.button === 1 || tool === "Pan") {
      drag.current = (ev) => {
        const at = point(ev);
        move({ x: pan.x + at.x - origin.x, y: pan.y + at.y - origin.y });
      };
      return;
    }
    if (item && tool !== "Box select") {
      const { d, pos } = item;
      if (tool === "Select LEDs") {
        const led = node.closest("[data-led]")?.getAttribute("data-led");
        if (led != null) selectDevice(d, add, [+led]);
        return;
      }
      if (node.closest(".resize")) {
        drag.current = (ev) => {
          const layout = {
            ...p.layout,
            [d.id]: {
              ...pos,
              scale: clamp(
                pos.scale + (point(ev).x - origin.x) / scale / shape(d)[0],
                0.2,
                3,
              ),
            },
          };
          edit({ layout }, p);
        };
        return;
      }
      if (add || !selection[d.id]) selectDevice(d, add);
      const targets = items.filter((t) => get().selection[t.d.id]);
      drag.current = (ev) => {
        const at = point(ev),
          layout = { ...p.layout };
        const snap = (n: number) => (prefs.snap ? Math.round(n / 20) * 20 : n);
        const dx = snap(pos.x + (at.x - origin.x) / scale) - pos.x,
          dy = snap(pos.y + (at.y - origin.y) / scale) - pos.y;
        for (const t of targets)
          layout[t.d.id] = {
            ...t.pos,
            x: clamp(t.pos.x + dx, -2000, 3000),
            y: clamp(t.pos.y + dy, -2000, 3000),
          };
        edit({ layout }, p);
      };
      return;
    }
    if (!add) set({ selection: {} });
    drag.current = (ev) => {
      const at = point(ev),
        x = Math.min(origin.x, at.x),
        y = Math.min(origin.y, at.y),
        w = Math.abs(at.x - origin.x),
        h = Math.abs(at.y - origin.y);
      mark([x, y, w, h]);
      const next = add ? { ...selection } : {};
      if (tool === "Select LEDs") {
        area
          .current!.querySelectorAll<SVGElement>("[data-led]")
          .forEach((led) => {
            const rect = led.getBoundingClientRect(),
              cx = (rect.left + rect.width / 2 - r.left) / unit,
              cy = (rect.top + rect.height / 2 - r.top) / unit;
            const id = led.closest<HTMLElement>("[data-id]")!.dataset.id!;
            if (cx >= x && cx <= x + w && cy >= y && cy <= y + h)
              next[id] = [
                ...new Set([...(next[id] ?? []), Number(led.dataset.led)]),
              ];
          });
      } else
        for (const { d, pos } of items) {
          const b = bounds(d, pos);
          if (
            ox + b.x * scale < x + w &&
            ox + b.right * scale > x &&
            oy + b.y * scale < y + h &&
            oy + b.bottom * scale > y
          )
            next[d.id] = [];
        }
      set({ selection: next });
    };
  }
  function finish() {
    drag.current = undefined;
    mark([]);
  }
  const reset = () => {
    edit({ layout: {} });
    resetView();
  };
  const rotate = () => {
    const layout = { ...p.layout };
    for (const { d, pos } of chosen)
      layout[d.id] = { ...pos, angle: (pos.angle + 90) % 360 };
    edit({ layout });
  };
  return (
    <main className="canvas">
      <div className="toolbar">
        {[MousePointer2, Hand, BoxSelect, SquareMousePointer].map((Icon, i) => (
          <Button
            key={i}
            title={names[i]}
            icon={Icon}
            className={tool === tools[i] ? "on" : ""}
            onClick={() => set({ tool: tools[i] })}
          />
        ))}
        <em />
        <Button
          title="Undo (Ctrl+Z)"
          icon={Undo2}
          disabled={!s.past.length}
          onClick={() => history()}
        />
        <Button
          title="Redo (Ctrl+Shift+Z)"
          icon={Redo2}
          disabled={!s.future.length}
          onClick={() => history(true)}
        />
        <em />
        <Button
          title="Show grid"
          icon={Grid2X2}
          className={prefs.grid ? "on" : ""}
          onClick={() => pref({ grid: !prefs.grid })}
        />
        <Button
          title="Snap to grid"
          icon={Magnet}
          className={prefs.snap ? "on" : ""}
          onClick={() => pref({ snap: !prefs.snap })}
        />
        <Button
          title="Rotate 90°"
          icon={RotateCw}
          disabled={!chosen.length}
          onClick={rotate}
        />
        <div className="spacer" />
        <Button title="Zoom out" icon={Minus} onClick={() => zoomBy(0.8)} />
        <button className="zoom" title="Reset zoom" onClick={resetView}>
          {Math.round(zoom * 100)}%
        </button>
        <Button title="Zoom in" icon={Plus} onClick={() => zoomBy(1.25)} />
        <em />
        <Button title="Fit to workspace" icon={Scan} onClick={fit} />
        <Button title="Reset layout" icon={RotateCcw} onClick={reset} />
      </div>
      <div
        ref={area}
        className={"area " + (prefs.grid ? "grid " : "") + tool.split(" ")[0]}
        style={{
          backgroundSize: `${Math.max(10, scale * 24)}px ${Math.max(10, scale * 24)}px`,
          backgroundPosition: `${ox}px ${oy}px`,
        }}
        onWheel={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          zoomBy(
            e.deltaY > 0 ? 0.9 : 1.11,
            ((e.clientX - r.left) / r.width - 0.5) * size.w,
            ((e.clientY - r.top) / r.height - 0.5) * size.h,
          );
        }}
        onPointerDown={start}
        onPointerMove={(e) => {
          if (e.buttons) drag.current?.(e);
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onContextMenu={(e) =>
          menu(e, [
            { name: "Fit to workspace", icon: Focus, fn: fit },
            { name: "Reset layout", icon: RotateCcw, fn: reset },
          ])
        }
      >
        {!items.length && (
          <div onPointerDown={(e) => e.stopPropagation()}>
            <Empty />
          </div>
        )}
        {items.map(({ d, i, pos }) => {
          const selected = selection[d.id],
            { w, h } = dimensions(d, pos);
          return (
            <div
              key={d.id}
              data-id={d.id}
              className={"object " + (selected ? "picked" : "")}
              style={{
                left: ox + pos.x * scale,
                top: oy + pos.y * scale,
                width: w * scale,
                height: h * scale,
                transform: `rotate(${pos.angle}deg)`,
              }}
              onContextMenu={(e) => {
                selectDevice(d);
                menu(e, [
                  {
                    name: "Rotate 90°",
                    icon: RotateCw,
                    fn: () =>
                      transform(d.id, { angle: (pos.angle + 90) % 360 }),
                  },
                  {
                    name: "Hide device",
                    icon: EyeOff,
                    fn: () => toggleDevice(d.id),
                  },
                  {
                    name: "Device properties",
                    icon: SlidersHorizontal,
                    fn: () => set({ tab: "Devices" }),
                  },
                ]);
              }}
            >
              <Hardware d={d} p={p} index={i} selected={selected} />
              {selected && (
                <>
                  <span className="tag">
                    <GripVertical />
                    {p.labels[d.id] ?? d.name}
                  </span>
                  <span className="resize">
                    <MoveDiagonal />
                  </span>
                </>
              )}
            </div>
          );
        })}
        {box.length > 0 && (
          <div
            className="marquee"
            style={{ left: box[0], top: box[1], width: box[2], height: box[3] }}
          />
        )}
      </div>
      <div className="canvasBar">
        <Button
          icon={playing ? Pause : Play}
          title={playing ? "Pause preview" : "Play preview"}
          onClick={() => set({ playing: !playing })}
        >
          {playing ? "Preview playing" : "Preview paused"}
        </Button>
        <div className="spacer" />
        {chosen.length
          ? `${chosen.length} selected · ${chosen.reduce((a, t) => a + (selection[t.d.id]?.length || t.d.leds.length), 0)} LEDs`
          : `${items.length} devices · ${items.reduce((a, t) => a + t.d.leds.length, 0)} LEDs`}
      </div>
    </main>
  );
}
