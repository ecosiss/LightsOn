import { create } from "zustand";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  settings,
  profileSchema,
  clamp,
  type Device,
  type Profile,
  type Prefs,
  type Layer,
} from "./model";
import { simulator } from "./hardware/geometry";
import { compile, type Input } from "./engine";

export const native = isTauri();
export const tabs = [
  "Devices",
  "Lighting Studio",
  "Cooling",
  "Monitor",
  "Profiles",
  "Settings",
] as const;
export type Tab = (typeof tabs)[number];
export type Sensor = {
  id: string;
  name: string;
  unit: string;
  value: number | null;
};
export type Track = Sensor & { samples: (number | null)[] };
export type Status =
  "Offline" | "Connected" | "Checking" | "Disabled" | "Desktop only";
export type Selection = Record<string, number[]>;
export type Tool = "Select" | "Pan" | "Box select" | "Select LEDs";
interface Store {
  prefs: Prefs;
  tab: Tab;
  section: string;
  mode: boolean;
  hardware: Device[];
  unplugged: string[];
  sdk: Status;
  error: string;
  monitorError: string;
  tracks: Track[];
  denied: number;
  notice: string;
  profile: Profile;
  saved: Profile;
  past: Profile[];
  future: Profile[];
  layer: number;
  selection: Selection;
  tool: Tool;
  playing: boolean;
  busy: boolean;
  applied: Profile;
  autostart: boolean;
}
const current =
  settings.profiles.find(
    (p) => p.id === (settings.startup || settings.active),
  ) ?? settings.profiles[0];
export const useApp = create<Store>(() => ({
  prefs: settings,
  tab: "Lighting Studio",
  section: "General",
  mode: settings.simulation ?? true,
  hardware: [],
  unplugged: [],
  sdk: native ? "Checking" : "Desktop only",
  error: "",
  monitorError: "",
  tracks: [],
  denied: 0,
  notice: "",
  profile: current,
  saved: current,
  past: [],
  future: [],
  layer: 0,
  selection: {},
  tool: "Select",
  applied: current,
  playing: settings.animate,
  busy: false,
  autostart: false,
}));
export const { getState: get, setState: set } = useApp;
export const devices = (s: Store) =>
  s.mode ? simulator.filter((d) => !s.unplugged.includes(d.id)) : s.hardware;
export const active = (s: Store) =>
  s.profile.layers[s.layer] ?? s.profile.layers[0];
export function pref(change: Partial<Prefs>) {
  const prefs = { ...get().prefs, ...change };
  try {
    localStorage.setItem("lights-on-v1", JSON.stringify(prefs));
    set({ prefs });
  } catch {
    notify("Storage full · export your profile");
    return false;
  }
  return true;
}
let timeout: number;
export function notify(notice: string) {
  clearTimeout(timeout);
  set({ notice });
  timeout = window.setTimeout(() => set({ notice: "" }), 3800);
}
export function edit(change: Partial<Profile>, base?: Profile) {
  const { profile, past } = get();
  const next = { ...profile, ...change };
  if (!base || base === profile)
    set({ past: [...past.slice(-49), profile], future: [], profile: next });
  else set({ profile: next });
}
export function updateLayer(change: Partial<Layer>, base?: Profile) {
  const { profile } = get();
  edit(
    {
      layers: profile.layers.map((l) =>
        l === active(get()) ? { ...l, ...change } : l,
      ),
    },
    base,
  );
}
export function history(redo = false) {
  const { past, future, profile } = get();
  if (redo && future.length)
    set({
      past: [...past, profile],
      profile: future[0],
      future: future.slice(1),
      layer: 0,
    });
  if (!redo && past.length)
    set({
      future: [profile, ...future],
      profile: past.at(-1)!,
      past: past.slice(0, -1),
      layer: 0,
    });
}
export function save(p = get().profile) {
  const { prefs } = get();
  const valid = profileSchema.safeParse(p);
  if (!valid.success) {
    notify("Invalid profile · check names and layer count");
    return false;
  }
  const list = prefs.profiles.some((x) => x.id === p.id)
    ? prefs.profiles.map((x) => (x.id === p.id ? valid.data : x))
    : [...prefs.profiles, valid.data];
  if (list.length > 64) {
    notify("Limit of 64 profiles");
    return false;
  }
  if (!pref({ profiles: list, active: p.id })) return false;
  set({ saved: valid.data, profile: valid.data });
  notify(`${valid.data.name} saved locally`);
  return true;
}
export function switchProfile(id: string) {
  const p = get().prefs.profiles.find((p) => p.id === id);
  if (!p) return;
  if (get().profile !== get().saved && !save()) return;
  const next = get().prefs.profiles.find((x) => x.id === id)!;
  pref({ active: id });
  set({
    profile: next,
    saved: next,
    applied: next,
    past: [],
    future: [],
    layer: 0,
    selection: {},
  });
}
export const clock: { time: number; hit?: Input["hit"] } = { time: 0 };
export function input(): Input {
  return {
    ...clock,
    temperature:
      get().tracks.find((t) => t.unit === "°C" && t.value != null)?.value ??
      undefined,
  };
}
export async function apply(selected?: string) {
  const { profile, mode, busy } = get();
  if (busy) return;
  if (mode) {
    set({ applied: profile });
    notify("Applied to simulator");
    return;
  }
  const params = input();
  const frames = get().hardware.flatMap((d, i) =>
    d.direct &&
    (selected ? selected === d.id : !profile.hidden.includes(d.id)) &&
    (profile.overrides[d.id] ||
      profile.layers.some(
        (l) => l.show && (!l.targets.length || l.targets.includes(d.id)),
      ))
      ? [{ id: d.id, colors: compile(profile, d, i)(params) }]
      : [],
  );
  if (!frames.length) {
    notify("No matching Direct devices");
    return;
  }
  if (
    profile.layers.some((l) => l.show && l.effect === "Temperature") &&
    params.temperature == null
  ) {
    notify("Temperature unavailable");
    return;
  }
  set({ busy: true });
  try {
    const n = await invoke<number>("apply", { frames });
    set({ applied: profile });
    notify(`Frame sent to OpenRGB · ${n} device(s)`);
  } catch (e) {
    set({ error: String(e), sdk: "Offline", hardware: [] });
    notify(String(e));
  } finally {
    set({ busy: false });
  }
}
let scanning = false,
  initial = true;
export async function refresh(manual = false) {
  if (!get().prefs.sdk) {
    set({ sdk: "Disabled", hardware: [], error: "" });
    return;
  }
  if (!native) {
    if (manual) notify("Hardware requires the native desktop app");
    return;
  }
  if (scanning || get().busy) return;
  scanning = true;
  try {
    const hardware = await invoke<Device[]>("discover");
    if (get().prefs.sdk) {
      const present = new Set(hardware.map((d) => d.id));
      set({
        hardware,
        sdk: "Connected",
        error: "",
        ...(!get().mode
          ? {
              selection: Object.fromEntries(
                Object.entries(get().selection).filter(([id]) =>
                  present.has(id),
                ),
              ),
            }
          : {}),
        ...(initial && get().prefs.simulation == null && hardware.length
          ? { mode: false, selection: {}, tracks: [] }
          : {}),
      });
      if (manual) notify(`${hardware.length} OpenRGB device(s) detected`);
    }
  } catch (e) {
    if (get().prefs.sdk)
      set({
        hardware: [],
        sdk: "Offline",
        error: String(e),
        ...(!get().mode ? { selection: {} } : {}),
      });
    if (manual) notify(String(e));
  } finally {
    scanning = false;
    initial = false;
  }
}
export function mode(simulation: boolean) {
  pref({ simulation });
  set({
    mode: simulation,
    tracks: [],
    denied: 0,
    monitorError: "",
    selection: {},
    tool: "Select",
  });
  if (!simulation) void refresh();
}
export function diagnostics(section = "Diagnostics") {
  set({ tab: "Settings", section });
}
export async function download(data: unknown, report = false) {
  const text = JSON.stringify(data, null, 2);
  try {
    if (native) {
      if (!(await invoke("export_json", { data: text, report }))) return;
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      a.download = report ? "diagnostics.json" : "lights-on.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    notify("JSON exported");
  } catch (e) {
    notify(String(e));
  }
}
function fake(t: number): Sensor[] {
  const values: [string, string, string, number, number][] = [
    ["cpu", "CPU package", "°C", 52, 7],
    ["gpu", "GPU core", "°C", 47, 6],
    ["board", "Motherboard", "°C", 36, 2],
    ["water", "Coolant", "°C", 33, 1],
    ["hub", "ARGB hub · shared tach", "RPM", 1120, 120],
    ["cooler", "USB controller · Fan A", "RPM", 1370, 85],
    ["load", "CPU utilization", "%", 42, 24],
    ["gload", "GPU utilization", "%", 53, 24],
    ["ram", "System memory", "GiB", 12, 2],
    ["vram", "GPU memory", "GiB", 6, 1],
  ];
  return values
    .filter(([id]) => !get().unplugged.includes(`sim-${id}`))
    .map(([id, name, unit, base, amp], i) => ({
      id,
      name,
      unit,
      value:
        base +
        amp *
          (Math.sin(t / 12 + i) * 0.8 +
            Math.cos(t / 3 + i) * 0.25 +
            Math.sin(t * 3 + i) * 0.1),
    }));
}
export function monitor() {
  const {
    mode,
    prefs: { poll, monitor },
  } = get();
  let timer: number,
    stop = false,
    last = Date.now();
  set({ tracks: [], denied: 0, monitorError: "" });
  if (!monitor || (!mode && !native)) return;
  async function tick() {
    try {
      const t = Date.now() / 1000;
      const { sensors, denied } = mode
        ? { sensors: fake(t), denied: 0 }
        : await invoke<{ sensors: Sensor[]; denied: number }>("sample");
      if (stop || mode !== get().mode) return;
      const gap = Date.now() - last > poll * 3000;
      last = Date.now();
      const prior = new Map(get().tracks.map((s) => [s.id, s]));
      const history =
        mode && !prior.size
          ? Array.from({ length: 59 }, (_, i) => fake(t - (59 - i) * poll))
          : [];
      const tracks = sensors.map((s) => {
        const prev =
          prior.get(s.id)?.samples ??
          history.map((h) => h.find((x) => x.id === s.id)?.value ?? null);
        return {
          ...s,
          samples: [...prev, ...(gap ? [null] : []), s.value].slice(-60),
        };
      });
      set({ tracks, denied, monitorError: "" });
    } catch (e) {
      if (!stop) set({ tracks: [], monitorError: String(e) });
    } finally {
      if (!stop) timer = window.setTimeout(tick, clamp(poll, 1, 30) * 1000);
    }
  }
  void tick();
  return () => {
    stop = true;
    clearTimeout(timer);
  };
}
