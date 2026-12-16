import { useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { ChevronDown, Check } from "lucide-react";
import { clamp } from "./model";
import { hex, rgb, hsv, fromHsv, type RGB } from "./engine";

export function Toggle({
  label,
  on,
  change,
  disabled = false,
}: {
  label: string;
  on: boolean;
  change: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="toggle"
      aria-label={label}
      title={label}
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => change(!on)}
    >
      <i />
    </button>
  );
}
export function Dropdown({
  label,
  value,
  options,
  change,
  disabled,
}: {
  label: string;
  value: string;
  options: (string | [string, string])[];
  change: (s: string) => void;
  disabled?: boolean;
}) {
  return (
    <span className="dropdown">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.currentTarget.value)}
        disabled={disabled}
      >
        {options.map((item) => {
          const [id, name] = typeof item === "string" ? [item, item] : item;
          return (
            <option key={id} value={id}>
              {name}
            </option>
          );
        })}
      </select>
      <ChevronDown size={15} />
    </span>
  );
}
export function Slider({
  value,
  label,
  change,
}: {
  value: number;
  label: string;
  change: (n: number) => void;
}) {
  return (
    <label className="range">
      <span>{label}</span>
      <input
        aria-label={label}
        type="range"
        min="0"
        max="100"
        value={value}
        style={{
          background: `linear-gradient(to right,var(--accent) ${value}%, var(--track) ${value}%)`,
        }}
        onChange={(e) => change(+e.currentTarget.value)}
      />
      <output>{value}%</output>
    </label>
  );
}
export function List({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <aside>
      <div className="list-title">
        <h2>{title}</h2>
        {action}
      </div>
      <div className="items">{children}</div>
    </aside>
  );
}
export function DataTable({
  headers,
  children,
}: {
  headers: string[];
  children: ReactNode;
}) {
  return (
    <table>
      <thead>
        <tr>
          {headers.map((x) => (
            <th key={x}>{x}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}
function Field({
  value,
  label,
  change,
}: {
  value: string;
  label: string;
  change: (value: string) => void;
}) {
  const [text, write] = useState<string>();
  const isHex = label === "HEX";
  return (
    <label className="channel">
      {label}
      <input
        type="text"
        spellCheck="false"
        aria-label={label}
        inputMode={isHex ? "text" : "numeric"}
        maxLength={isHex ? 7 : 3}
        value={text ?? value}
        onFocus={(e) => e.target.select()}
        onBlur={() => write(undefined)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onChange={(e) => {
          const v = e.target.value.trim();
          write(v);
          if (
            isHex
              ? /^#?[0-9a-f]{6}$/i.test(v)
              : /^\d{1,3}$/.test(v) && Number(v) <= 255
          )
            change(v);
        }}
      />
    </label>
  );
}
const palette = [
  "#ff4242",
  "#ff9330",
  "#ffdf39",
  "#68ea58",
  "#29e6ca",
  "#319cff",
  "#725aff",
  "#dd58ff",
  "#ff5498",
  "#ffffff",
];
export function Picker({
  value,
  recent,
  change,
}: {
  value: string;
  recent: string[];
  change: (s: string) => void;
}) {
  const [color, setColor] = useState(() => hsv(rgb(value)));
  const [h, s, v] = color,
    channels = rgb(value);
  useEffect(() => {
    if (hex(fromHsv(color)) !== value.toLowerCase()) {
      const [a, b, c] = hsv(rgb(value));
      setColor([b ? a : h, b, c]);
    }
  }, [value]);
  function update(next: RGB) {
    setColor(next);
    change(hex(fromHsv(next)));
  }
  function position(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    update([
      h,
      clamp((100 * (e.clientX - r.left)) / r.width),
      clamp((100 * (r.bottom - e.clientY)) / r.height),
    ]);
  }
  function swatch(value: string) {
    return (
      <button
        key={value}
        type="button"
        title={value.toUpperCase()}
        aria-label={value.toUpperCase()}
        onClick={() => change(value)}
        style={{ background: value }}
      >
        {value.toLowerCase() === hex(channels) && (
          <Check size={13} color={hsv(rgb(value))[2] > 80 ? "#111" : "white"} />
        )}
      </button>
    );
  }
  return (
    <div className="picker">
      <div className="picker-label">
        <h2>Color</h2>
        <span style={{ background: value }} />
      </div>
      <div className="picker-body">
        <div
          className="square"
          style={{ backgroundColor: `hsl(${h},100%,50%)` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            position(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) position(e);
          }}
        >
          <i style={{ left: `${s}%`, bottom: `${v}%` }} />
        </div>
        <input
          className="hue"
          aria-label="Hue"
          type="range"
          min="0"
          max="360"
          value={h}
          onChange={(e) => update([+e.target.value, s, v])}
        />
        <div className="channels">
          <Field
            label="HEX"
            value={value.toUpperCase()}
            change={(text) => change("#" + text.replace("#", "").toLowerCase())}
          />
          {channels.map((n, i) => (
            <Field
              key={i}
              label={"RGB"[i]}
              value={String(n)}
              change={(text) => {
                channels[i] = +text;
                change(hex(channels));
              }}
            />
          ))}
        </div>
      </div>
      <div className="swatches">{palette.map(swatch)}</div>
      {recent.length > 0 && (
        <div className="recent">
          <small>Recent</small>
          {[...new Set(recent)].map(swatch)}
        </div>
      )}
    </div>
  );
}
