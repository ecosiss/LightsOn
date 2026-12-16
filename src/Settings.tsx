import { useState, useRef, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  SlidersHorizontal,
  Palette,
  Plug,
  ShieldCheck,
  Gauge,
  Power,
  Download,
  CircuitBoard,
  Activity,
  Info as About,
  Layers3,
  Pencil,
  Copy,
  Plus,
  Trash2,
  Upload,
  Save,
  Settings as Gear,
  Paintbrush,
  Keyboard,
  Clock,
  Sun,
  RefreshCw,
} from "lucide-react";
import { profileSchema, uuid, preset, type Profile } from "./model";
import {
  useApp,
  get,
  set,
  pref,
  notify,
  mode,
  refresh,
  save,
  switchProfile,
  download,
  native,
  devices,
} from "./store";
import { Hardware } from "./hardware/Hardware";
import { Button, Slider, Toggle, usePopup } from "./controls";
import { Info } from "./Studio";
import { version } from "../package.json";
import database from "../compatibility/openrgb.json";

function Startup() {
  const { prefs } = useApp();
  return (
    <label className="field">
      Startup profile
      <select
        aria-label="Startup profile"
        value={prefs.startup}
        onChange={(e) => pref({ startup: e.target.value })}
      >
        <option value="">Last active</option>
        {prefs.profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Profiles() {
  const state = useApp(),
    { prefs, profile: p, saved } = state;
  const { ask, menu } = usePopup();
  const input = useRef<HTMLInputElement>(null);
  const list = devices(state);
  const d = list.find((t) => !p.hidden.includes(t.id));
  function add(profile: Profile) {
    if (p !== saved && !save()) return;
    const next = { ...profile, id: uuid() };
    if (save(next)) switchProfile(next.id);
  }
  const rename = () =>
    ask("Rename profile", p.name, (name) => save({ ...p, name }));
  const duplicate = () =>
    ask("Duplicate profile", `${p.name.slice(0, 46)} copy`, (name) =>
      add({ ...p, name }),
    );
  function remove() {
    if (prefs.profiles.length <= 1) return;
    const profiles = prefs.profiles.filter((t) => t.id !== p.id);
    const apps = { ...prefs.apps },
      schedule = { ...prefs.schedule };
    delete apps[p.id];
    delete schedule[p.id];
    if (
      pref({
        profiles,
        schedule,
        apps,
        startup: prefs.startup === p.id ? "" : prefs.startup,
        active: profiles[0].id,
      })
    ) {
      set({ profile: profiles[0], saved: profiles[0] });
      switchProfile(profiles[0].id);
    }
  }
  async function loadFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1048576) throw Error();
      const doc = profileSchema.parse(JSON.parse(await file.text()));
      add(doc);
    } catch {
      notify("Invalid profile · choose version 1 JSON up to 1 MiB");
    }
  }
  return (
    <>
      <aside className="left">
        <h2>
          Local profiles <span className="count">{prefs.profiles.length}</span>
          <div className="spacer" />
          <Button
            title="New profile"
            icon={Plus}
            onClick={() =>
              ask("New profile", "Untitled", (name) =>
                add(preset(name, "Static")),
              )
            }
          />
        </h2>
        <div className="scroll">
          {prefs.profiles.map((t, i) => (
            <Button
              key={t.id}
              icon={Layers3}
              className={"item " + (p.id === t.id ? "selected" : "")}
              onClick={() => switchProfile(t.id)}
            >
              <span>{t.name}</span>
              {i < 9 && <small>Ctrl+{i + 1}</small>}
            </Button>
          ))}
        </div>
        <footer className="actions">
          <input
            hidden
            type="file"
            accept=".json"
            ref={input}
            onChange={(e) => {
              void loadFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button icon={Upload} onClick={() => input.current?.click()}>
            Import
          </Button>
          <Button icon={Download} onClick={() => download(p)}>
            Export
          </Button>
        </footer>
      </aside>
      <main>
        <h2>
          <Layers3 />
          {p.name}
          {p !== saved ? " *" : ""}
          <div className="spacer" />
          <Button title="Rename profile" icon={Pencil} onClick={rename} />
          <Button title="Duplicate profile" icon={Copy} onClick={duplicate} />
          <Button
            title="Delete profile"
            icon={Trash2}
            disabled={prefs.profiles.length === 1}
            onClick={(e) =>
              menu(e, [{ name: "Confirm deletion", icon: Trash2, fn: remove }])
            }
          />
        </h2>
        {d ? (
          <div
            className="showcase grid"
            style={{ backgroundSize: "24px 24px" }}
          >
            <Hardware d={d} p={p} index={list.indexOf(d)} />
          </div>
        ) : (
          <p>No visible hardware in this layout.</p>
        )}
        <div className="layerSummary">
          <h2>
            <Paintbrush />
            Composition
            <div className="spacer" />
            <button onClick={() => set({ tab: "Lighting Studio" })}>
              Open in Studio
            </button>
          </h2>
          <table>
            <thead>
              <tr>
                <th>Layer</th>
                <th>Palette</th>
                <th>Effect</th>
                <th>Opacity</th>
              </tr>
            </thead>
            <tbody>
              {p.layers.map((l) => (
                <tr key={l.id}>
                  <td>{l.name}</td>
                  <td>
                    <div className="swatches">
                      {l.palette.map((color, i) => (
                        <i
                          className="dot"
                          style={{ background: color }}
                          key={i}
                        />
                      ))}
                    </div>
                  </td>
                  <td>{l.effect}</td>
                  <td>{l.show ? `${l.opacity}%` : "Hidden"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
      <aside className="inspector">
        <h2>
          <SlidersHorizontal />
          Profile settings
        </h2>
        <div className="scroll">
          <section>
            <Info
              pairs={{
                Name: p.name,
                Layers: p.layers.length,
                "Simulated curve": p.cooling,
                Format: `JSON · v${p.version}`,
              }}
            />
            <Startup />
          </section>
          <section>
            <div className="row label">
              <Clock />
              Automation
            </div>
            <label className="field">
              Daily · local time
              <input
                type="time"
                value={prefs.schedule[p.id] ?? ""}
                onChange={(e) => {
                  const schedule = { ...prefs.schedule };
                  if (e.target.value) schedule[p.id] = e.target.value;
                  else delete schedule[p.id];
                  pref({ schedule });
                }}
              />
            </label>
            {prefs.schedule[p.id] && (
              <button
                onClick={() => {
                  const schedule = { ...prefs.schedule };
                  delete schedule[p.id];
                  pref({ schedule });
                }}
              >
                Clear schedule
              </button>
            )}
            <label className="field">
              When application starts
              <input
                key={p.id}
                aria-label="Application name"
                placeholder={native ? "Linux process name" : "Desktop only"}
                maxLength={15}
                disabled={!native}
                defaultValue={prefs.apps[p.id] ?? ""}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                onBlur={(e) => {
                  const name = e.target.value.trim();
                  if (
                    name.includes("/") ||
                    new TextEncoder().encode(name).length > 15
                  ) {
                    e.target.value = prefs.apps[p.id] ?? "";
                    notify("Enter a process name up to 15 bytes");
                    return;
                  }
                  pref({ apps: { ...get().prefs.apps, [p.id]: name } });
                }}
              />
            </label>
            <small>
              Matches your Linux process name every 10 seconds. Leave blank to
              disable.
            </small>
            <small>
              Rules switch the local composition while Lights On is open.
              Hardware output requires Send frame.
            </small>
          </section>
        </div>
        <footer className="actions">
          <Button icon={Save} className="primary" onClick={() => save()}>
            Save profile
          </Button>
        </footer>
      </aside>
    </>
  );
}
const sections = {
  General: Gear,
  Appearance: Palette,
  "Hardware Providers": Plug,
  "Hardware Permissions": ShieldCheck,
  Performance: Gauge,
  Startup: Power,
  Updates: Download,
  Compatibility: CircuitBoard,
  Diagnostics: Activity,
  About: About,
};
function Line({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="line">
      <span>{name}</span>
      {children}
    </div>
  );
}
function Compatibility() {
  const [q, search] = useState(""),
    [model, select] = useState("");
  const rows = database.filter((r) =>
    r.join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const item = rows.find((r) => r[1] === model) ?? rows[0];
  return (
    <>
      <input
        type="search"
        aria-label="Search models"
        placeholder="Search manufacturer, model or capability"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <table>
        <thead>
          <tr>
            <th>Manufacturer</th>
            <th>Model</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r[1]}
              className={r === item ? "tint" : ""}
              onClick={() => select(r[1])}
            >
              <td>{r[0]}</td>
              <td>
                <button className="devname" onClick={() => select(r[1])}>
                  {r[1]}
                </button>
              </td>
              <td>{r[3]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {item ? (
        <Info
          pairs={{
            Model: item[1],
            Category: item[2],
            Platform: "Linux · OpenRGB SDK",
            Lighting: item[4],
            Monitoring: "Unknown",
            Cooling: "Unsupported",
            Limitations: item[5],
          }}
        />
      ) : (
        <p>Unknown model. A missing entry does not establish support.</p>
      )}
      <p>
        Source: OpenRGB 1.1 device list. Experimental entries have not been
        tested on physical hardware in Lights On. Runtime capabilities are
        checked separately.
      </p>
    </>
  );
}
function Preferences() {
  const s = useApp(),
    { prefs: p, section } = s;
  switch (section) {
    case "General":
      return (
        <>
          <h3>Workspace</h3>
          <Line name="Simulation mode">
            <Toggle label="Simulation mode" value={s.mode} onChange={mode} />
          </Line>
          <Line name="Show canvas grid">
            <Toggle
              label="Show canvas grid"
              value={p.grid}
              onChange={(grid) => pref({ grid })}
            />
          </Line>
          <Line name="Snap devices to grid">
            <Toggle
              label="Snap devices to grid"
              value={p.snap}
              onChange={(snap) => pref({ snap })}
            />
          </Line>
          <Line name="Panel widths">
            <button onClick={() => pref({ left: 225, right: 282 })}>
              Restore defaults
            </button>
          </Line>
          <h3>Desktop</h3>
          <Line name="Hide in tray on close">
            {native ? (
              <Toggle
                label="Hide in tray"
                value={p.tray}
                onChange={(tray) => pref({ tray })}
              />
            ) : (
              <small>Desktop only</small>
            )}
          </Line>
          <p>
            Preferences are saved locally. Use Ctrl+S to save edits to your
            current profile.
          </p>
        </>
      );
    case "Appearance":
      return (
        <>
          <Line name="Accent">
            <div className="swatches">
              {[
                "#55d94a",
                "#69e5be",
                "#7bc1ff",
                "#b6a7ff",
                "#fd9b56",
                "#ff7286",
                "#eeeeee",
              ].map((accent) => (
                <button
                  key={accent}
                  title={accent}
                  className={"swatch " + (p.accent === accent ? "chosen" : "")}
                  style={{ background: accent }}
                  onClick={() => pref({ accent })}
                />
              ))}
            </div>
          </Line>
          <Slider
            label="Interface scale"
            min={85}
            max={125}
            value={Math.round(p.scale * 100)}
            onChange={(scale) => pref({ scale: scale / 100 })}
          />
          <Line name="Play lighting previews">
            <Toggle
              label="Play previews"
              value={p.animate}
              onChange={(animate) => {
                pref({ animate });
                set({ playing: animate });
              }}
            />
          </Line>
        </>
      );
    case "Hardware Providers":
      return (
        <>
          <h3>Lighting</h3>
          <Line name={`OpenRGB SDK · ${s.sdk}`}>
            <Toggle
              label="Enable SDK"
              value={p.sdk}
              onChange={(sdk) => pref({ sdk })}
            />
          </Line>
          <Line name="127.0.0.1:6742">
            <Button
              icon={RefreshCw}
              disabled={!p.sdk}
              onClick={() => refresh(true)}
            >
              Rescan
            </Button>
          </Line>
          {s.error && <p className="warn">{s.error}</p>}
          <p>
            Enable the local SDK server in OpenRGB. Only devices exposing a
            supported Direct mode can receive a frame. Other lighting services
            should release those devices first.
          </p>
          <h3>Monitoring</h3>
          <Line name="Read sensors">
            <Toggle
              label="Read sensors"
              value={p.monitor}
              onChange={(monitor) => pref({ monitor })}
            />
          </Line>
          <p>
            Live hardware uses Linux hwmon, DRM and procfs. Cooling is read
            only. Simulation uses generated samples.
          </p>
        </>
      );
    case "Hardware Permissions":
      return (
        <>
          <Info
            pairs={{
              "Hardware access": "Current user",
              Source: s.mode ? "Simulator" : "Linux",
              "Unreadable sensor files":
                !s.mode && p.monitor && native ? s.denied : "Not sampled",
              "Raw USB access": "Not requested",
              "Fan writes": "Disabled",
            }}
          />
          <p>
            OpenRGB manages hardware permissions. Use its distribution package
            and device-specific udev rules. For missing sensors check the
            relevant kernel driver and read permissions under /sys/class/hwmon.
          </p>
        </>
      );
    case "Performance":
      return (
        <>
          <Slider
            label="Lighting preview rate"
            value={p.fps}
            min={1}
            max={30}
            unit=" fps"
            onChange={(fps) => pref({ fps })}
          />
          <Slider
            label="Monitor interval"
            value={p.poll}
            min={1}
            max={30}
            unit=" s"
            onChange={(poll) => pref({ poll })}
          />
          <p>
            Changing the interval starts a new history. Preview animations pause
            when the window is hidden.
          </p>
        </>
      );
    case "Startup":
      return (
        <>
          <Line name="Launch at login">
            {native ? (
              <Toggle
                label="Launch at login"
                value={s.autostart}
                onChange={(enable) =>
                  invoke<boolean>("startup", { enable })
                    .then((autostart) => set({ autostart }))
                    .catch((e) => notify(String(e)))
                }
              />
            ) : (
              <small>Desktop only</small>
            )}
          </Line>
          <Startup />
        </>
      );
    case "Updates":
      return (
        <>
          <Info
            pairs={{
              Installed: version,
              Channel: "Alpha",
              "Update method": "Manual",
            }}
          />
          <p>
            Install a newer package from a trusted release after verifying its
            SHA-256 digest. This build does not download updates.
          </p>
        </>
      );
    case "Compatibility":
      return <Compatibility />;
    case "Diagnostics": {
      const report = {
        version,
        runtime: native ? "Tauri" : "Preview",
        sdk: s.sdk,
        source: s.mode ? "Simulation" : "Live",
        monitor: p.monitor,
        monitorError: !!s.monitorError,
        unreadable: s.denied,
        sensorCount: s.tracks.length,
        controllers: s.hardware.map(({ kind, direct, leds, zones }) => ({
          kind,
          direct,
          leds: leds.length,
          zones: zones.length,
        })),
      };
      return (
        <>
          <Info
            pairs={{
              Version: version,
              Runtime: report.runtime,
              "OpenRGB SDK": s.sdk,
              Devices: s.hardware.length,
              Source: report.source,
              Sensors: s.tracks.length,
              Unreadable: s.denied,
            }}
          />
          {[s.error, s.monitorError].filter(Boolean).map((message) => (
            <p key={message} className="warn">
              {message}
            </p>
          ))}
          <p>
            Export includes provider status, counts and capability flags. Names,
            serial numbers, process lists, profiles, sensor values and raw
            errors are excluded.
          </p>
          <Button icon={Download} onClick={() => download(report, true)}>
            Export diagnostics
          </Button>
        </>
      );
    }
    case "About":
      return (
        <>
          <div className="brand">
            <img src="/mark.svg" alt="" />
            LIGHTS <strong>ON</strong>
          </div>
          <p>One app. Every light.</p>
          <Info
            pairs={{
              Version: version,
              License: "MIT",
              Desktop: "Tauri 2",
              Telemetry: "None",
            }}
          />
          <p>
            Original generic hardware illustrations. Inter · SIL OFL 1.1. Lucide
            · ISC and MIT. See third-party notices in the distribution.
          </p>
          <p>
            Audio and screen sync, continuous hardware streaming, physical fan
            control and Windows support are not available in this alpha.
          </p>
        </>
      );
  }
}
export function Settings() {
  const { section } = useApp();
  return (
    <>
      <aside className="left">
        <h2>Settings</h2>
        <div className="scroll">
          {Object.entries(sections).map(([name, icon]) => (
            <Button
              key={name}
              icon={icon}
              className={"item " + (name === section ? "selected" : "")}
              onClick={() => set({ section: name })}
            >
              {name}
            </Button>
          ))}
        </div>
      </aside>
      <main>
        <h2>
          <SlidersHorizontal />
          {section}
        </h2>
        <div className="scroll" key={section}>
          <div className="preferences">
            <Preferences />
          </div>
        </div>
      </main>
      <aside className="inspector">
        <h2>
          <Keyboard />
          Shortcuts
        </h2>
        <div className="scroll">
          <section>
            <Info
              pairs={{
                "Save profile": "Ctrl + S",
                "Switch profile": "Ctrl + 1–9",
                Undo: "Ctrl + Z",
                Redo: "Ctrl + Shift + Z",
              }}
            />
          </section>
          <section>
            <div className="label row">
              <Sun />
              Lighting Studio
            </div>
            <Info
              pairs={{
                Select: "V",
                Pan: "H",
                "Box select": "B",
                "Select LEDs": "L",
                "Add to selection": "Shift + click",
                "Play / pause": "Space",
                "Clear selection": "Esc",
              }}
            />
          </section>
          <section>
            <div className="label row">
              <Clock />
              Local storage
            </div>
            Profiles, startup rules and workspace preferences stay on this
            computer.
          </section>
        </div>
      </aside>
    </>
  );
}
