import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Activity, Cpu, Fan, Thermometer } from "lucide-react";
import { set, useApp, native, notify, type Sensor, type Sample } from "./store";
import { DataTable, List } from "./controls";
import { fanZone } from "./hardware/Viewer";

const chip = (s: Sensor) => s.name.split(" · ")[0];
const cpu = /^(coretemp|k10temp|k8temp|zenpower|cpu_thermal|cpu-thermal)$/i;
const gpu = /^(amdgpu|nouveau|radeon|nvidia|i915|xe)$/i;
const group = (s: Sensor) => s.id.split(":")[0];
const channelName = (s: Sensor) => s.name.split(" · ").slice(1).join(" · ");
// A tach signal identifies a channel, not a count of fans or a lighting zone.
function showFan(s: Sensor) {
  return (
    s.unit === "RPM" &&
    fanZone(channelName(s)) &&
    !gpu.test(chip(s)) &&
    !cpu.test(chip(s)) &&
    ((s.value !== null && s.value > 0) ||
      /^(case|chassis)[ _-]/i.test(channelName(s)))
  );
}
function controller(s: Sensor) {
  const c = chip(s);
  return (cpu.test(c) ? "CPU · " : gpu.test(c) ? "GPU · " : "") + c;
}
function reading(value: number | null, s: Sensor) {
  return value === null
    ? "—"
    : `${value.toFixed(s.unit === "RPM" ? 0 : 1)} ${s.unit}`;
}
function order(s: Sensor) {
  return s.unit === "RPM"
    ? 2
    : cpu.test(chip(s))
      ? 0
      : gpu.test(chip(s))
        ? 1
        : 3;
}
function History({
  samples,
  selected,
}: {
  samples: Sample[];
  selected: Sensor;
}) {
  const values = samples.map(
    (s) => s.sensors.find((x) => x.id === selected.id)?.value ?? null,
  );
  const valid = values.filter((v): v is number => v !== null);
  const rpm = selected.unit === "RPM";
  if (valid.length < 2)
    return rpm ? (
      <div>
        <strong>{selected.name}</strong>
        <small>{reading(selected.value, selected)}</small>
      </div>
    ) : null;
  const hi = Math.ceil(Math.max(...valid) + 2),
    lo = Math.max(rpm ? 0 : -Infinity, Math.floor(Math.min(...valid) - 2));
  const path = values
    .map((v, i) =>
      v === null
        ? ""
        : `${values[i - 1] == null ? "M" : "L"}${(600 * i) / (values.length - 1)} ${94 - (88 * (v - lo)) / (hi - lo)}`,
    )
    .join(" ");
  return (
    <div className="chart">
      <div className="pair">
        <strong>{selected.name}</strong>
        <small>{values.length} readings</small>
      </div>
      <div className="plot">
        <div>
          <small>
            {hi}
            {rpm ? " RPM" : "°"}
          </small>
          <small>
            {lo}
            {rpm ? " RPM" : "°"}
          </small>
        </div>
        <svg
          viewBox="0 0 600 100"
          preserveAspectRatio="none"
          aria-label={rpm ? "RPM history" : "Temperature history"}
        >
          <path
            d={path}
            stroke="currentColor"
            strokeWidth="1.6"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}
export function Cooling() {
  const {
    prefs: { monitor, poll },
  } = useApp();
  const [samples, history] = useState<Sample[]>([]);
  const [filter, choose] = useState("all");
  const [focus, focusOn] = useState("");
  useEffect(() => {
    if (!monitor || !native) return;
    let done = false,
      timer: number;
    async function read() {
      if (!document.hidden)
        try {
          const lastSample = await invoke<Sample>("sample");
          if (!done) {
            history((prev) => [...prev.slice(-59), lastSample]);
            set({ lastSample });
          }
        } catch (e) {
          if (!done) {
            history([]);
            notify(String(e), true);
          }
        }
      if (!done) timer = window.setTimeout(read, poll * 1000);
    }
    read();
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, [monitor, poll]);
  const sensors = (samples.at(-1)?.sensors ?? [])
    .filter(
      (s) =>
        ["°C", "RPM"].includes(s.unit) &&
        (!/^(nvme|drivetemp|iwlwifi|r8169|ath|mt7|spd5)/i.test(chip(s)) ||
          s.unit === "RPM"),
    )
    .sort((a, b) => order(a) - order(b));
  const devices = new Map(sensors.map((s) => [group(s), s]));
  const active = devices.has(filter) ? filter : "all";
  const rows = sensors.filter((s) => active === "all" || group(s) === active);
  const selected =
    rows.find((s) => s.id === focus) ??
    (active !== "all" ? rows.find(showFan) : undefined) ??
    rows.find((s) => s.unit === "°C" && s.value !== null) ??
    rows.find((s) => s.unit === "RPM");
  if (!monitor || !sensors.length)
    return (
      <main className="empty">
        <h2>
          {!monitor
            ? "Sensor monitoring is off."
            : native && !samples.length
              ? "Reading sensors…"
              : "No temperature or fan channels available."}
        </h2>
        <button onClick={() => set({ tab: "Settings", permissions: true })}>
          Hardware settings
        </button>
      </main>
    );
  return (
    <div className="workspace">
      <List title="Controllers">
        <button
          className="controller"
          aria-pressed={active === "all"}
          onClick={() => choose("all")}
        >
          <Activity />
          All channels
        </button>
        {[...devices].map(([id, s]) => (
          <button
            className="controller"
            key={id}
            aria-pressed={active === id}
            onClick={() => {
              choose(id);
              focusOn("");
            }}
          >
            {sensors.some((x) => group(x) === id && x.unit === "RPM") ? (
              <Fan />
            ) : cpu.test(chip(s)) || gpu.test(chip(s)) ? (
              <Cpu />
            ) : (
              <Thermometer />
            )}
            {controller(s)}
            {[...devices.values()].filter((v) => chip(v) === chip(s)).length > 1
              ? ` · ${id}`
              : ""}
          </button>
        ))}
      </List>
      <main className="readings">
        <div className="sheet">
          <div className="pair">
            <h1>
              {active === "all" ? "Temperatures and fans" : controller(rows[0])}
            </h1>
            <small>Monitoring only · {poll} s</small>
          </div>
          {selected &&
            (selected.unit === "RPM" ? (
              <div className="fan-detail">
                {showFan(selected) && (
                  <img
                    src="/hardware/fan.webp"
                    alt="Fan channel · category view"
                  />
                )}
                <History samples={samples} selected={selected} />
              </div>
            ) : (
              <History samples={samples} selected={selected} />
            ))}
          <DataTable
            headers={["Channel", "Controller", "Current", "Minimum", "Maximum"]}
          >
            {rows.map((s) => {
              const values = samples.flatMap(
                (x) => x.sensors.find((y) => y.id === s.id)?.value ?? [],
              );
              const label = channelName(s);
              return (
                <tr key={s.id} aria-selected={s === selected}>
                  <td>
                    <button onClick={() => focusOn(s.id)}>
                      {s.unit === "°C" ? <Thermometer /> : <Fan />}
                      {label}
                    </button>
                  </td>
                  <td>{controller(s)}</td>
                  <td>{reading(s.value, s)}</td>
                  <td>
                    {reading(values.length ? Math.min(...values) : null, s)}
                  </td>
                  <td>
                    {reading(values.length ? Math.max(...values) : null, s)}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </div>
      </main>
    </div>
  );
}
