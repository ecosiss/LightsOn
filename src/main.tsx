import { useEffect, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import {
  MonitorSmartphone,
  Palette,
  Fan,
  Activity,
  Settings as Gear,
  Layers3,
  Save,
  Minus,
  Square,
  X,
  ChevronDown,
  FlaskConical,
  Cpu,
  Cable,
  ShieldCheck,
  Server,
  Plug,
  Radio,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { Button, Popups } from "./controls";
import { Devices, Studio } from "./Studio";
import { Cooling, Monitor } from "./Cooling";
import { Profiles, Settings } from "./Settings";
import { clamp } from "./model";
import {
  get,
  set,
  useApp,
  clock,
  mode,
  monitor,
  native,
  notify,
  pref,
  refresh,
  save,
  switchProfile,
  tabs,
  diagnostics,
  history,
} from "./store";
import { version } from "../package.json";

const workspaces = [Devices, Studio, Cooling, Monitor, Profiles, Settings];
const directions = [
  "North",
  "South",
  "West",
  "East",
  "NorthWest",
  "NorthEast",
  "SouthWest",
  "SouthEast",
] as const;
function windowAction(
  action: "minimize" | "toggleMaximize" | "close" | "hide" | "startDragging",
) {
  if (!native) return;
  getCurrentWindow()
    [action]()
    .catch((e) => notify(String(e)));
}
function Title() {
  const sim = useApp((s) => s.mode),
    tray = useApp((s) => s.prefs.tray);
  return (
    <header
      onMouseDown={(e) => {
        if (e.button === 0 && !(e.target as Element).closest("button,label"))
          windowAction(e.detail === 2 ? "toggleMaximize" : "startDragging");
      }}
    >
      <div className="brand">
        <img src="/mark.svg" alt="" />
        LIGHTS <strong>ON</strong>
      </div>
      <div className="spacer" />
      <label className={"source " + (sim ? "sim" : "")}>
        {sim ? <FlaskConical /> : <Cpu />}
        {sim ? "Simulation mode" : "Live hardware"}
        <ChevronDown />
        <select
          value={sim ? "sim" : "live"}
          aria-label="Hardware source"
          onChange={(e) => mode(e.target.value === "sim")}
        >
          <option value="sim">Simulation mode</option>
          <option value="live">Live hardware</option>
        </select>
      </label>
      {native && (
        <div className="windows">
          <Button
            title="Minimize"
            icon={Minus}
            onClick={() => windowAction("minimize")}
          />
          <Button
            title="Maximize"
            icon={Square}
            onClick={() => windowAction("toggleMaximize")}
          />
          <Button
            title={tray ? "Hide in tray" : "Close"}
            icon={X}
            onClick={() => windowAction(tray ? "hide" : "close")}
          />
        </div>
      )}
    </header>
  );
}
function Navigation() {
  const { tab, prefs, profile, saved } = useApp();
  return (
    <nav>
      {tabs.map((t, i) => (
        <Button
          key={t}
          className={t === tab ? "active" : ""}
          icon={[MonitorSmartphone, Palette, Fan, Activity, Layers3, Gear][i]}
          onClick={() => set({ tab: t })}
        >
          {t}
        </Button>
      ))}
      <div className="spacer" />
      <label className="profile">
        <Layers3 />
        <span>
          {profile.name}
          {profile !== saved ? " *" : ""}
        </span>
        <ChevronDown />
        <select
          aria-label="Active profile"
          value={profile.id}
          onChange={(e) => switchProfile(e.target.value)}
        >
          {prefs.profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <Button
        title="Save profile (Ctrl+S)"
        icon={Save}
        onClick={() => save()}
      />
    </nav>
  );
}
function Status() {
  const s = useApp();
  return (
    <div className="status">
      <button onClick={() => set({ tab: "Devices" })}>
        <i className={"dot " + (s.hardware.length ? "green" : "")} />
        {s.hardware.length} connected
      </button>
      <Button icon={Cable} onClick={() => diagnostics("Hardware Providers")}>
        OpenRGB: {s.sdk}
      </Button>
      <Button icon={Fan} onClick={() => set({ tab: "Cooling" })}>
        Cooling: {s.mode ? "Simulation" : "Read only"}
      </Button>
      <Button
        icon={ShieldCheck}
        onClick={() => diagnostics("Hardware Permissions")}
      >
        {s.denied ? `${s.denied} unreadable` : "User access"}
      </Button>
      <div className="spacer" />
      <Button icon={Layers3} onClick={() => set({ tab: "Profiles" })}>
        {s.profile.name}
      </Button>
      <Button
        icon={s.prefs.monitor ? Radio : Server}
        onClick={() => diagnostics()}
      >
        {s.prefs.monitor && (s.mode || native)
          ? s.monitorError
            ? "Monitor error"
            : "Monitor active"
          : "Monitor off"}
      </Button>
      <Button icon={Plug} onClick={() => diagnostics("About")}>
        v{version}
      </Button>
    </div>
  );
}
function Splitter({ side }: { side: "left" | "right" }) {
  return (
    <div
      className={"splitter " + side}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const { scale } = get().prefs;
        const width =
          side === "left"
            ? clamp(e.clientX / scale, 180, 420)
            : clamp((innerWidth - e.clientX) / scale, 240, 440);
        pref({ [side]: Math.round(width) });
      }}
      onDoubleClick={() => pref({ [side]: side === "left" ? 225 : 282 })}
    />
  );
}
function keyboard(e: KeyboardEvent) {
  if (
    (e.target as HTMLElement).closest("input,select,textarea") ||
    document.querySelector(".overlay")
  )
    return;
  const key = e.key.toLowerCase(),
    s = get(),
    mod = e.ctrlKey || e.metaKey;
  if (mod && key === "s") save();
  else if (mod && ["z", "y"].includes(key)) history(e.shiftKey || key === "y");
  else if (mod && /^[1-9]$/.test(key))
    switchProfile(s.prefs.profiles[+key - 1]?.id);
  else if (key === "escape") set({ selection: {}, tool: "Select" });
  else if (s.tab === "Lighting Studio" && !mod) {
    if (key === " ") set({ playing: !s.playing });
    else if (["v", "h", "b", "l"].includes(key))
      set({
        tool: (
          { v: "Select", h: "Pan", b: "Box select", l: "Select LEDs" } as const
        )[key as "v"],
      });
    else return;
  } else return;
  e.preventDefault();
}
function App() {
  const { prefs, tab, mode: sim, notice, playing } = useApp();
  const Workspace = workspaces[tabs.indexOf(tab)];
  useEffect(monitor, [sim, prefs.monitor, prefs.poll]);
  useEffect(() => {
    let last = performance.now();
    if (playing && ["Lighting Studio", "Devices", "Profiles"].includes(tab)) {
      const timer = setInterval(() => {
        const now = performance.now();
        if (!document.hidden) clock.time += Math.min(0.25, (now - last) / 1000);
        last = now;
      }, 1000 / prefs.fps);
      return () => clearInterval(timer);
    }
  }, [playing, prefs.fps, tab]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15000);
    const visible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [prefs.sdk]);
  useEffect(() => {
    if (native)
      invoke<boolean>("startup", { enable: null })
        .then((autostart) => set({ autostart }))
        .catch((e) => notify(String(e)));
    document.addEventListener("keydown", keyboard);
    let last = "",
      running: string[] = [],
      pending = false;
    const timer = setInterval(() => {
      const now = new Date().toTimeString().slice(0, 5);
      if (now !== last) {
        last = now;
        const match = Object.entries(get().prefs.schedule).find(
          ([, v]) => v === now,
        );
        if (match) switchProfile(match[0]);
      }
      const apps = Object.entries(get().prefs.apps).filter(([, name]) => name);
      if (native && apps.length && !pending) {
        pending = true;
        invoke<string[]>("running_apps", {
          names: apps.map(([, name]) => name),
        })
          .then((matches) => {
            const launch = apps.find(
              ([, name]) => matches.includes(name) && !running.includes(name),
            );
            running = matches;
            if (launch && get().prefs.apps[launch[0]] === launch[1])
              switchProfile(launch[0]);
          })
          .catch(() => notify("Application matching unavailable"))
          .finally(() => (pending = false));
      }
    }, 10000);
    return () => {
      document.removeEventListener("keydown", keyboard);
      clearInterval(timer);
    };
  }, []);
  return (
    <div
      className="app"
      style={
        {
          "--accent": prefs.accent,
          "--left": `${prefs.left}px`,
          "--right": `${prefs.right}px`,
          zoom: prefs.scale,
        } as CSSProperties
      }
      onContextMenu={(e) => {
        if (!(e.target as Element).closest("input")) e.preventDefault();
      }}
    >
      <Popups>
        <Title />
        <Navigation />
        <div className="workspace">
          <Workspace />
          <Splitter side="left" />
          <Splitter side="right" />
        </div>
        <Status />
        {notice && (
          <div className="notice" role="status">
            {notice}
          </div>
        )}
        {native &&
          directions.map((dir) => (
            <div
              key={dir}
              className={"edge " + dir}
              onPointerDown={() => getCurrentWindow().startResizeDragging(dir)}
            />
          ))}
      </Popups>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
