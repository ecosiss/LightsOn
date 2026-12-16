import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Lightbulb,
  Fan,
  Settings2,
  Minus,
  Square,
  X,
  Power,
} from "lucide-react";
import {
  native,
  get,
  set,
  useApp,
  tabs,
  apply,
  refresh,
  save,
  powerTargets,
  notify,
} from "./store";
import { Toggle } from "./controls";
import { Lighting } from "./Lighting";
import { Cooling } from "./Cooling";
import { Settings } from "./Settings";
import { Profiles, matchProfile } from "./Profiles";
import "./style.css";

const win = native ? getCurrentWindow() : null;
function close() {
  if (get().prefs.tray) win?.hide();
  else win?.close();
}
function Tabs() {
  const tab = useApp((s) => s.tab);
  return (
    <nav aria-label="Workspaces">
      {tabs.map((title, i) => {
        const Icon = [Lightbulb, Fan, Settings2][i];
        return (
          <button
            key={title}
            aria-current={tab === title ? "page" : undefined}
            onClick={() => set({ tab: title })}
          >
            <Icon />
            {title}
          </button>
        );
      })}
    </nav>
  );
}
function Header() {
  const { data, profile, busy, master } = useApp();
  const power = powerTargets(data.devices, profile);
  return (
    <header data-tauri-drag-region="">
      <div className="brand" data-tauri-drag-region="">
        <img alt="" src="/mark.svg" />
        Lights On
      </div>
      <Tabs />
      <span className="drag" data-tauri-drag-region="" />
      <Profiles />
      <div className="power">
        <Power />
        <Toggle
          label="Global lighting"
          on={master && power.on}
          disabled={!!busy || (master && !power.devices.length)}
          change={() => apply("master")}
        />
      </div>
      <div className="windows">
        <button
          className="icon"
          title="Minimize"
          onClick={() => win?.minimize()}
        >
          <Minus />
        </button>
        <button
          className="icon"
          title="Maximize or restore"
          onClick={() => win?.toggleMaximize()}
        >
          <Square size={12} />
        </button>
        <button className="icon" title="Close" onClick={close}>
          <X />
        </button>
      </div>
    </header>
  );
}
function App() {
  const {
    tab,
    notice,
    error,
    prefs: { theme, schedule, apps },
  } = useApp();
  useEffect(() => {
    refresh();
    const shortcut = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.ctrlKey && e.key === "s") {
        e.preventDefault();
        if (save()) notify("Profile saved");
      }
      if (e.key === "F5") {
        e.preventDefault();
        refresh();
      }
      if (e.ctrlKey && ["1", "2", "3"].includes(e.key)) {
        e.preventDefault();
        set({ tab: tabs[Number(e.key) - 1] });
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    const names = Object.values(apps).filter(Boolean);
    if (!names.length && !Object.keys(schedule).length) return;
    let last: string[] = [],
      minute = "",
      done = false;
    async function check() {
      const now = new Date().toTimeString().slice(0, 5);
      const running =
        native && names.length
          ? await invoke<string[]>("running_apps", { names }).catch(() => [])
          : [];
      if (!done)
        matchProfile(
          running.filter((x) => !last.includes(x)),
          minute === now ? "" : now,
        );
      last = running;
      minute = now;
    }
    check();
    const timer = setInterval(check, 10000);
    return () => {
      done = true;
      clearInterval(timer);
    };
  }, [schedule, apps]);
  return (
    <div className={`app ${theme}`}>
      <Header />
      {tab === "Lighting" ? (
        <Lighting />
      ) : tab === "Cooling" ? (
        <Cooling />
      ) : (
        <Settings />
      )}
      {(error || notice) && (
        <div
          role="status"
          className={error ? "status error" : "status"}
          onClick={() => set({ notice: "", error: "" })}
        >
          {error || notice}
        </div>
      )}
      {win &&
        (
          [
            "North",
            "South",
            "West",
            "East",
            "NorthWest",
            "NorthEast",
            "SouthWest",
            "SouthEast",
          ] as const
        ).map((dir) => (
          <div
            key={dir}
            className={`edge ${dir}`}
            onMouseDown={(e) => {
              if (e.button === 0) win.startResizeDragging(dir);
            }}
          />
        ))}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
