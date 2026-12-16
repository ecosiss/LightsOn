import { useRef, useState } from "react";
import {
  ChartSpline,
  Activity,
  Fan,
  Thermometer,
  SlidersHorizontal,
  Save,
  Pencil,
  ArrowDown,
  Server,
  RotateCcw,
} from "lucide-react";
import { Button, Select, Slider, usePopup } from "./controls";
import { Info } from "./Studio";
import { clamp, curveNames, curves, type Profile } from "./model";
import { Hardware } from "./hardware/Hardware";
import { simulator } from "./hardware/geometry";
import { useApp, diagnostics, edit, save, set, get, type Track } from "./store";

const tint = ["var(--accent)", "#59bdff", "#e4ae59", "#ca92f9"];
const values = (t: Track) => t.samples.filter((v) => v !== null);
const format = (t?: Track, v = t?.value) =>
  t && v != null ? `${v.toFixed(t.unit === "RPM" ? 0 : 1)} ${t.unit}` : "—";
const ticks = [0, 1, 2, 3, 4];
const degrees = [20, 40, 60, 80, 100];
function Graph({ tracks = [], curve }: { tracks?: Track[]; curve?: number[] }) {
  const poll = useApp((s) => s.prefs.poll);
  const pts = tracks.flatMap(values);
  const step =
    tracks[0]?.unit === "RPM" ? 100 : tracks[0]?.unit === "GiB" ? 1 : 5;
  const bottom = curve
    ? 0
    : Math.floor(Math.min(...pts, Infinity) / step - 1) * step;
  const top = curve
    ? 100
    : Math.ceil(Math.max(...pts, -Infinity) / step + 1) * step;
  const drag = useRef<{ base: Profile; i: number } | null>(null);
  if (curve && !curve.length)
    return (
      <p>
        Firmware determines the default curve. No duty targets are assigned.
      </p>
    );
  if (!curve && !pts.length) return <p>No valid readings available.</p>;
  const series = curve ? [curve] : tracks.map((t) => t.samples);
  return (
    <div className={"plot " + (curve ? "curve" : "")}>
      <div className="graph">
        {ticks.map((i) => (
          <div key={i} className="hTick" style={{ bottom: i * 25 + "%" }}>
            <span>
              {+(bottom + ((top - bottom) * i) / 4).toFixed(1)}
              {curve ? "%" : ""}
            </span>
          </div>
        ))}
        {ticks.map((i) => (
          <div key={i} className="vTick" style={{ left: i * 25 + "%" }}>
            <span>
              {curve
                ? degrees[i] + " °C"
                : i === 4
                  ? "Now"
                  : `−${Math.round(59 * poll * (1 - i / 4))} s`}
            </span>
          </div>
        ))}
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
          {series.map((samples, j) => {
            const line = samples
              .map((v, k) =>
                v == null
                  ? ""
                  : `${k === 0 || samples[k - 1] == null ? "M" : "L"}${curve ? k * 250 : (1000 * (k + 60 - samples.length)) / 59} ${(100 * (top - v)) / (top - bottom)}`,
              )
              .join(" ");
            return (
              <g key={j}>
                {curve && (
                  <path d={`${line} L1000 100 H0 Z`} fill="var(--tint)" />
                )}
                <path
                  d={line}
                  stroke={tint[j]}
                  strokeWidth={curve ? 2 : 1.6}
                  vectorEffect="non-scaling-stroke"
                  fill="none"
                />
              </g>
            );
          })}
        </svg>
        {curve?.map((v, i) => (
          <button
            key={i}
            className="knot"
            title={`${degrees[i]} °C · ${v}%`}
            style={{ left: i * 25 + "%", bottom: v + "%" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { base: get().profile, i };
            }}
            onPointerMove={(e) => {
              if (
                drag.current?.i !== i ||
                !e.currentTarget.hasPointerCapture(e.pointerId)
              )
                return;
              const r = e.currentTarget.parentElement!.getBoundingClientRect();
              setPoint(
                curve,
                i,
                clamp(Math.round(((r.bottom - e.clientY) * 100) / r.height)),
                drag.current.base,
              );
            }}
            onPointerUp={() => (drag.current = null)}
            onKeyDown={(e) => {
              if (["ArrowUp", "ArrowDown"].includes(e.key)) {
                e.preventDefault();
                setPoint(curve, i, clamp(v + (e.key === "ArrowUp" ? 1 : -1)));
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}
function setPoint(curve: number[], i: number, n: number, base?: Profile) {
  edit(
    { cooling: "Custom", curve: curve.map((v, j) => (j === i ? n : v)) },
    base,
  );
}
function History({ tracks, heading }: { tracks: Track[]; heading: string }) {
  return (
    <section className="history">
      <h2>
        <Activity />
        {heading}
        <div className="spacer" />
        <small>{tracks[0]?.unit}</small>
      </h2>
      <div className="legend">
        {tracks.map((t, j) => (
          <span key={t.id} className="row">
            <i className="dot" style={{ background: tint[j] }} />
            {t.name} <output>{format(t)}</output>
          </span>
        ))}
      </div>
      <Graph tracks={tracks} />
    </section>
  );
}
function Missing() {
  const { prefs, monitorError, mode } = useApp();
  return (
    <p>
      {monitorError ||
        (!prefs.monitor
          ? "Monitoring is disabled."
          : mode
            ? "No simulated channels connected."
            : "Waiting for readable sensors.")}{" "}
      <button onClick={() => diagnostics("Hardware Providers")}>
        Check providers
      </button>
    </p>
  );
}
export function Monitor() {
  const { tracks, prefs, mode } = useApp();
  const [group, filter] = useState("All sensors"),
    [chosen, choose] = useState<string[]>([]),
    [query, search] = useState("");
  const groups: Record<string, string> = {
    "All sensors": "",
    Temperatures: "°C",
    "Fan speeds": "RPM",
    Utilization: "%",
    Memory: "GiB",
  };
  const rows = tracks.filter(
    (t) =>
      (!groups[group] || t.unit === groups[group]) &&
      t.name.toLowerCase().includes(query.toLowerCase()),
  );
  const current = chosen
    .map((id) => rows.find((t) => t.id === id))
    .filter((t) => t !== undefined);
  const series = current.length ? current : rows.slice(0, 1);
  const t = series[0];
  function toggle(row: Track) {
    if (t?.unit !== row.unit) choose([row.id]);
    else if (series.includes(row))
      choose(series.filter((x) => x !== row).map((x) => x.id));
    else choose([...series.slice(-3).map((x) => x.id), row.id]);
  }
  return (
    <>
      <aside className="left">
        <h2>Sensor groups</h2>
        {Object.entries(groups).map(([k, u]) => (
          <button
            className={"item " + (group === k ? "selected" : "")}
            key={k}
            onClick={() => {
              filter(k);
              choose([]);
            }}
          >
            {k}
            <div className="spacer" />
            <span className="count">
              {tracks.filter((t) => !u || u === t.unit).length}
            </span>
          </button>
        ))}
        <div className="spacer" />
        <p>
          Plot up to four sensors with the same unit. Minimum and maximum cover
          the last 60 samples.
        </p>
      </aside>
      <main>
        <h2>
          <Activity />
          Sensors
          <div className="spacer" />
          <input
            type="search"
            placeholder="Filter sensors"
            aria-label="Filter sensors"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </h2>
        <div className="scroll">
          {!tracks.length ? (
            <Missing />
          ) : !rows.length ? (
            <p>No matching sensors.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  {["Sensor", "Current", "Minimum", "Maximum", "Status"].map(
                    (k) => (
                      <th key={k}>{k}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const samples = values(row),
                    i = series.indexOf(row);
                  return (
                    <tr
                      key={row.id}
                      className={i >= 0 ? "tint" : ""}
                      onClick={() => toggle(row)}
                    >
                      <td>
                        <label className="row">
                          <input
                            aria-label={row.name}
                            type="checkbox"
                            checked={i >= 0}
                            style={{ accentColor: tint[i] }}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggle(row)}
                          />
                          {row.name}
                        </label>
                      </td>
                      <td>{format(row)}</td>
                      <td>
                        {samples.length
                          ? format(row, Math.min(...samples))
                          : "—"}
                      </td>
                      <td>
                        {samples.length
                          ? format(row, Math.max(...samples))
                          : "—"}
                      </td>
                      <td className={row.value === null ? "warn" : "muted"}>
                        {row.value == null
                          ? "No data"
                          : mode
                            ? "Simulated"
                            : "Readable"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {t && <History tracks={series} heading="Sensor history" />}
      </main>
      <aside className="inspector">
        <h2>
          <SlidersHorizontal />
          Monitoring
        </h2>
        <div className="scroll">
          <section>
            <Info
              pairs={{
                Provider: mode ? "Simulator" : "Linux · read only",
                Interval: `${prefs.poll} s`,
                History: "60 samples",
                Sensors: String(tracks.length),
              }}
            />
            <button onClick={() => diagnostics("Performance")}>
              Sampling settings
            </button>
          </section>
          {series.map((row, i) => (
            <section key={row.id}>
              <div className="row">
                <i className="dot" style={{ background: tint[i] }} />
                {row.name}
              </div>
              <output className="reading">{format(row)}</output>
              <small className="mono">{row.id}</small>
            </section>
          ))}
        </div>
      </aside>
    </>
  );
}
export function Cooling() {
  const { tracks, mode, profile: p, unplugged } = useApp();
  const { ask } = usePopup();
  const [source, pick] = useState(""),
    [channel, select] = useState("");
  const fans = tracks.filter((t) => t.unit === "RPM"),
    temps = tracks.filter((t) => t.unit === "°C");
  const fan = fans.find((t) => t.id === channel) ?? fans[0],
    temp = temps.find((t) => t.id === source) ?? temps[0];
  const hub = simulator.find(
    (d) => d.kind === (fan?.id === "cooler" ? "cooler" : "hub"),
  )!;
  const shared = hub.kind === "hub",
    connected = mode && !unplugged.includes(hub.id);
  const curve =
    p.cooling === "Custom" ? p.curve : curves[curveNames.indexOf(p.cooling)];
  const rename = (i: number) =>
    ask("Fan label", p.fans[i], (v) =>
      edit({ fans: p.fans.map((n, j) => (i === j ? v : n)) }),
    );
  const name = p.labels[hub.id] ?? hub.name;
  const group = () =>
    ask("Controller label", name, (v) =>
      edit({ labels: { ...p.labels, [hub.id]: v } }),
    );
  return (
    <>
      <aside className="left">
        <h2>Cooling channels</h2>
        <div className="scroll">
          <h3>{mode ? "Controllers" : "Fan tachometers"}</h3>
          {fans.map((t) => (
            <Button
              key={t.id}
              className={"item " + (t === fan ? "selected" : "")}
              icon={Fan}
              onClick={() => select(t.id)}
            >
              <span>
                {mode
                  ? (p.labels["sim-" + t.id] ??
                    (t.id === "hub" ? "ARGB Fan Hub" : "USB Controller"))
                  : t.name}
              </span>
            </Button>
          ))}
          {!fans.length && <p>No RPM feedback.</p>}
          <h3>Temperature sensors</h3>
          {temps.map((t) => (
            <Button
              key={t.id}
              className={"item " + (temp === t ? "selected" : "")}
              icon={Thermometer}
              onClick={() => pick(t.id)}
            >
              <span>{t.name}</span>
              <output>{format(t)}</output>
            </Button>
          ))}
          {!temps.length && <Missing />}
        </div>
      </aside>
      <main className="cooling">
        <div className="scroll">
          {mode && (
            <>
              <h2>
                <ChartSpline />
                Fan curve <span className="count">{p.cooling}</span>
                <div className="spacer" />
                <small>Simulated duty · temperature</small>
              </h2>
              <Graph curve={curve} />
            </>
          )}
          {!mode && !temps.length && !fans.length && <Missing />}
          {!mode && (
            <p>
              Read-only Linux sensors. Controller wiring and per-fan control
              cannot be inferred from tachometer readings.
            </p>
          )}
          <div className="histories">
            {temp && <History tracks={[temp]} heading="Temperature" />}
            {fan && <History tracks={[fan]} heading="Fan speed" />}
          </div>
          {connected && (
            <>
              <h2>
                <Server />
                {name}
                <Button
                  icon={Pencil}
                  title="Rename controller"
                  onClick={group}
                />
                <div className="spacer" />
                <small>Simulated topology</small>
              </h2>
              <div className="topology">
                <div className="route">
                  {shared ? "Mainboard · PWM + ARGB" : "USB data"} <ArrowDown />
                  {shared ? "SATA power · shared hub" : "USB controller"}
                </div>
                <div className="fans">
                  <Hardware d={hub} p={p} />
                </div>
                {shared && (
                  <div className="row split">
                    {p.fans.map((f, i) => (
                      <Button
                        key={i}
                        title="Rename fan"
                        icon={Pencil}
                        onClick={() => rename(i)}
                      >
                        <span>{f}</span>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      <aside className="inspector">
        <h2>
          <SlidersHorizontal />
          Channel properties
        </h2>
        <div className="scroll">
          <section>
            <Info
              pairs={{
                Provider: mode ? "Simulator" : "Linux hwmon",
                Control: mode ? "Simulation only" : "Monitoring only",
                Feedback: format(fan),
                Sensor: temp?.name ?? "Unavailable",
                Temperature: format(temp),
              }}
            />
          </section>
          {mode ? (
            <>
              <section>
                <div className="label row">
                  <Fan />
                  Cooling profile
                </div>
                <Select
                  label="Cooling profile"
                  value={p.cooling}
                  options={curveNames}
                  onChange={(cooling) => edit({ cooling })}
                />
                {curve.map((v, i) => (
                  <Slider
                    label={`${degrees[i]} °C`}
                    key={i}
                    value={v}
                    onChange={(v, b) => setPoint(curve, i, v, b)}
                  />
                ))}
                <small>
                  Drag the graph or adjust duty points. The simulation never
                  writes to hardware.
                </small>
              </section>
              {connected && (
                <section>
                  <Info
                    pairs={{
                      Connection: shared ? "Header + SATA" : "USB",
                      Lighting: shared ? "1 shared ARGB" : "2 zones",
                      Cooling: shared ? "1 shared PWM" : "Fan A",
                      Tachometer: shared ? "1 group reading" : "Fan A",
                    }}
                  />
                </section>
              )}
            </>
          ) : (
            <p>
              Firmware retains control. No verified writable cooling provider is
              enabled.
            </p>
          )}
        </div>
        {mode && (
          <footer className="actions">
            <Button
              icon={RotateCcw}
              onClick={() => edit({ curve: curves[2], cooling: "Balanced" })}
            >
              Reset
            </Button>
            <Button className="primary" icon={Save} onClick={() => save()}>
              Save profile
            </Button>
          </footer>
        )}
        {!mode && (
          <footer className="actions">
            <button onClick={() => set({ tab: "Monitor" })}>All sensors</button>
          </footer>
        )}
      </aside>
    </>
  );
}
