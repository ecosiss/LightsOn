import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type CSSProperties,
  type MouseEvent,
} from "react";
import {
  ChevronDown,
  Plus,
  X,
  Check,
  Keyboard,
  Mouse,
  Headphones,
  PanelTop,
  MemoryStick,
  Fan,
  CircuitBoard,
  Cpu,
  Cable,
  Box,
  Server,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import { clamp, type Kind, type Profile } from "./model";
import { fromHsv, hsv, hex, rgb, type RGB } from "./engine";
import { get, pref, useApp } from "./store";

export const icons: Record<Kind, LucideIcon> = {
  keyboard: Keyboard,
  mouse: Mouse,
  headset: Headphones,
  pad: PanelTop,
  memory: MemoryStick,
  hub: Fan,
  board: CircuitBoard,
  gpu: Cpu,
  strip: Cable,
  cooler: Server,
  other: Box,
};
export function Button({
  icon: Icon,
  title,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon }) {
  return (
    <button {...props} aria-label={props["aria-label"] ?? title} title={title}>
      {Icon && <Icon />}
      {Icon && typeof children === "string" ? (
        <span>{children}</span>
      ) : (
        children
      )}
    </button>
  );
}
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="select">
      <select
        disabled={disabled}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown />
    </div>
  );
}
export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      role="switch"
      className="toggle"
      aria-checked={value}
      aria-label={label}
      onClick={() => onChange(!value)}
    >
      <i />
    </button>
  );
}
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  unit = "%",
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  onChange: (v: number, base?: Profile) => void;
}) {
  const drag = useRef<Profile | undefined>(undefined);
  return (
    <label className="slider">
      <span>
        {label}
        <output>
          {value}
          {unit}
        </output>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={value}
        style={
          {
            "--pct": `${(100 * (value - min)) / (max - min)}%`,
          } as CSSProperties
        }
        onPointerDown={() => (drag.current = get().profile)}
        onPointerUp={() => (drag.current = undefined)}
        onBlur={() => (drag.current = undefined)}
        onChange={(e) => onChange(+e.target.value, drag.current)}
      />
    </label>
  );
}
type Action = {
  name: string;
  fn: () => void;
  icon?: LucideIcon;
  disabled?: boolean;
};
type Popup =
  | { x: number; y: number; items: Action[] }
  | {
      label: string;
      initial: string;
      submit: (value: string) => void;
      max: number;
    };
const Overlay = createContext<(popup: Popup | null) => void>(() => {});
export function usePopup() {
  const show = useContext(Overlay);
  return {
    menu: (e: MouseEvent, items: Action[]) => {
      e.preventDefault();
      e.stopPropagation();
      show({ x: e.clientX, y: e.clientY, items });
    },
    ask: (
      label: string,
      initial: string,
      submit: (value: string) => void,
      max = 52,
    ) => show({ label, initial, submit, max }),
  };
}
export function Popups({ children }: { children: ReactNode }) {
  const [popup, show] = useState<Popup | null>(null);
  const scale = useApp((s) => s.prefs.scale);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") show(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <Overlay.Provider value={show}>
      {children}
      {popup && (
        <div
          className={"overlay " + ("items" in popup ? "transparent" : "")}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) show(null);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {"items" in popup ? (
            <div
              className="menu"
              role="menu"
              style={{
                left: clamp(popup.x / scale, 0, innerWidth / scale - 204),
                top: clamp(
                  popup.y / scale,
                  0,
                  innerHeight / scale - popup.items.length * 32 - 14,
                ),
              }}
            >
              {popup.items.map(({ name, fn, icon, disabled }, i) => (
                <Button
                  key={name}
                  icon={icon}
                  autoFocus={!i}
                  role="menuitem"
                  disabled={disabled}
                  onClick={() => {
                    show(null);
                    fn();
                  }}
                >
                  {name}
                </Button>
              ))}
            </div>
          ) : (
            <form
              className="dialog"
              role="dialog"
              onSubmit={(e) => {
                e.preventDefault();
                const value = String(
                  new FormData(e.currentTarget).get("value"),
                ).trim();
                if (value) {
                  show(null);
                  popup.submit(value);
                }
              }}
            >
              <h2>
                {popup.label}
                <Button
                  icon={X}
                  title="Close"
                  onClick={() => show(null)}
                  type="button"
                />
              </h2>
              <input
                autoFocus
                onFocus={(e) => e.target.select()}
                defaultValue={popup.initial}
                name="value"
                required
                maxLength={popup.max}
                aria-label={popup.label}
              />
              <footer>
                <button type="button" onClick={() => show(null)}>
                  Cancel
                </button>
                <Button className="primary" icon={Check}>
                  OK
                </Button>
              </footer>
            </form>
          )}
        </div>
      )}
    </Overlay.Provider>
  );
}
export function ColorPicker({
  color,
  onChange,
}: {
  color: string;
  onChange: (v: string, base?: Profile) => void;
}) {
  const { swatches, recent } = useApp((s) => s.prefs);
  const [draft, setDraft] = useState(color);
  const [channels, setChannels] = useState<RGB>(() => hsv(rgb(color)));
  const [h, s, v] = channels;
  const drag = useRef<Profile | undefined>(undefined);
  useEffect(() => {
    setDraft(color);
    if (hex(fromHsv(channels)) !== color.toLowerCase())
      setChannels(hsv(rgb(color)));
  }, [color]);
  const change = (c: RGB) => {
    setChannels(c);
    onChange(hex(fromHsv(c)), drag.current);
  };
  const remember = (c: string) =>
    pref({ recent: [c, ...recent.filter((x) => x !== c)].slice(0, 8) });
  function square(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect();
    change([
      h,
      clamp(Math.round(((e.clientX - r.left) * 100) / r.width)),
      clamp(Math.round(((r.bottom - e.clientY) * 100) / r.height)),
    ]);
  }
  const row = (colors: string[]) =>
    colors.map((c, i) => (
      <button
        className="swatch"
        key={i}
        style={{ background: c }}
        title={c}
        onClick={() => onChange(c)}
      />
    ));
  return (
    <div className="picker">
      <div
        className="square"
        style={{ backgroundColor: `hsl(${h} 100% 50%)` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = get().profile;
          square(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons) square(e);
        }}
        onPointerUp={() => {
          drag.current = undefined;
          remember(color);
        }}
      >
        <i style={{ left: s + "%", bottom: v + "%" }} />
      </div>
      <input
        aria-label="Hue"
        className="hue"
        type="range"
        min="0"
        max="360"
        value={h}
        onChange={(e) => change([+e.target.value, s, v])}
      />
      <div className="row">
        <Lightbulb style={{ color }} /> HEX{" "}
        <input
          className="mono"
          aria-label="Hex color"
          value={draft}
          maxLength={7}
          onChange={(e) => {
            const val = e.target.value;
            setDraft(val);
            if (/^#?[0-9a-f]{6}$/i.test(val))
              onChange("#" + val.replace("#", ""));
          }}
          onBlur={() => {
            setDraft(color);
            remember(color);
          }}
        />
      </div>
      {["RGB", "HSV"].map((kind, j) => (
        <div key={kind} className="row">
          {[...(j ? channels : rgb(color))].map((n, i) => (
            <label className="row" key={i}>
              {kind[i]}
              <input
                aria-label={kind[i]}
                type="number"
                value={n}
                min={0}
                max={j ? (i ? 100 : 360) : 255}
                onChange={(e) => {
                  const next: RGB = j ? [...channels] : rgb(color);
                  next[i] = clamp(+e.target.value, 0, +e.target.max);
                  if (j) change(next);
                  else onChange(hex(next));
                }}
              />
            </label>
          ))}
        </div>
      ))}
      <div className="swatches">
        {row(swatches)}
        <Button
          title="Save swatch"
          icon={Plus}
          onClick={() =>
            pref({
              swatches: [color, ...swatches.filter((x) => x !== color)].slice(
                0,
                12,
              ),
            })
          }
        />
      </div>
      {!!recent.length && (
        <div className="swatches" title="Recent colors">
          {row(recent)}
        </div>
      )}
    </div>
  );
}
