import { create } from "zustand";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  profileSchema,
  settings,
  type Prefs,
  type Light,
  type Choice,
  type Profile,
} from "./model";
import { hex, rgb, compile, type RGB } from "./engine";
import { version } from "../package.json";

export const native = isTauri();
export const tabs = ["Lighting", "Cooling", "Settings"] as const;
export type Tab = (typeof tabs)[number];
type Report = {
  devices: Light[];
  rgb_error: string | null;
  razer_error: string | null;
  openrgb: boolean;
  openrazer: boolean;
  hwmon: boolean;
};
export type Sensor = {
  name: string;
  id: string;
  value: number | null;
  unit: string;
};
export type Sample = { sensors: Sensor[]; denied: number };
type State = {
  tab: Tab;
  prefs: Prefs;
  profile: Profile;
  data: Report;
  busy: string;
  notice: string;
  error: string;
  master: boolean;
  restore: Record<string, Choice>;
  sync: boolean;
  permissions: boolean;
  lastSample?: Sample;
};
const empty: Report = {
  devices: [],
  rgb_error: null,
  razer_error: null,
  openrgb: false,
  openrazer: false,
  hwmon: false,
};
export const useApp = create<State>(() => ({
  tab: "Lighting",
  prefs: settings,
  profile:
    settings.profiles.find(
      (p) => p.id === (settings.startup || settings.active),
    ) ?? settings.profiles[0],
  data: empty,
  busy: "",
  notice: "",
  error: "",
  master: true,
  restore: {},
  sync: false,
  permissions: false,
}));
export const get = useApp.getState,
  set = useApp.setState;
let timeout: number;
export function notify(message: string, error = false) {
  clearTimeout(timeout);
  set(error ? { error: message, notice: "" } : { notice: message, error: "" });
  timeout = window.setTimeout(
    () => set({ notice: "", error: "" }),
    error ? 9000 : 3300,
  );
}
export function pref(patch: Partial<Prefs>) {
  const prefs = { ...get().prefs, ...patch };
  try {
    localStorage.setItem("lights-on-v2", JSON.stringify(prefs));
    set({ prefs });
    return true;
  } catch {
    notify("Unable to save locally. Export your profile.", true);
    return false;
  }
}
export function select(id: string) {
  pref({ device: id });
  set({ sync: false, error: "", notice: "" });
}
export async function refresh(start = false) {
  if (get().busy) return;
  const { sdk, razer, device } = get().prefs;
  set({
    busy: start ? "Starting OpenRGB…" : "Discovering devices…",
    notice: "",
    error: "",
  });
  try {
    if (start) await invoke("start_openrgb");
    const data = native
      ? await invoke<Report>("discover", { rgb: sdk, razer })
      : empty;
    data.devices.sort(
      (a, b) => Number(b.kind === "keyboard") - Number(a.kind === "keyboard"),
    );
    if (data.devices.length && !data.devices.some((d) => d.id === device))
      pref({ device: data.devices[0].id });
    const previous = get().restore;
    const restore = Object.fromEntries(
      data.devices.flatMap((d) => {
        const old = previous[d.id];
        return old && d.effects.some((e) => e.name === old.effect)
          ? [[d.id, old]]
          : [];
      }),
    );
    set({ data, sync: false, restore, master: !Object.keys(restore).length });
  } catch (e) {
    notify(String(e), true);
  } finally {
    set({ busy: "" });
  }
}
export function save(profile = get().profile) {
  const result = profileSchema.safeParse(profile);
  if (!result.success) {
    notify("Invalid profile. Check the name and settings.", true);
    return false;
  }
  const { profiles } = get().prefs;
  const next = profiles.some((p) => p.id === profile.id)
    ? profiles.map((p) => (p.id === profile.id ? result.data : p))
    : [...profiles, result.data];
  if (next.length > 64) {
    notify("Up to 64 profiles can be saved.", true);
    return false;
  }
  if (!pref({ profiles: next, active: profile.id })) return false;
  set({ profile: result.data });
  return true;
}
export function switchProfile(id: string) {
  if (get().busy) return;
  if (!save()) return;
  const profile = get().prefs.profiles.find((p) => p.id === id);
  if (profile && pref({ active: id })) set({ profile, sync: false });
}
export function choice(profile: Profile, d: Light): Choice {
  const local = profile.lights?.[d.id];
  const fallback =
    d.effects.find((e) => e.name !== "Lights off")?.name ?? d.effects[0].name;
  if (local && d.effects.some((e) => e.name === local.effect)) {
    return {
      ...local,
      zone: local.zone !== null && d.zones[local.zone] ? local.zone : null,
    };
  }
  const layer = profile.lights
    ? undefined
    : profile.layers.find(
        (l) => l.show && (!l.targets.length || l.targets.includes(d.id)),
      );
  const effect = layer?.effect ?? d.current;
  return {
    effect:
      d.effects.find((e) => e.name === effect && e.name !== "Lights off")
        ?.name ?? fallback,
    enabled: effect !== "Lights off" && fallback !== "Lights off",
    brightness: Math.round(
      profile.dim[d.id] ?? layer?.brightness ?? d.brightness ?? 100,
    ),
    speed: Math.round(layer?.speed ?? 50),
    zone: null,
    color:
      profile.overrides[d.id] ??
      layer?.palette[0] ??
      (d.color ? hex(d.color) : "#56baff"),
  };
}
export function edit(d: Light, change: Partial<Choice>) {
  const { profile } = get();
  set({
    profile: {
      ...profile,
      lights: {
        ...profile.lights,
        [d.id]: { ...choice(profile, d), ...change },
      },
    },
    notice: "",
    error: "",
  });
}
export function mode(c: Choice) {
  return c.enabled ? c.effect : "Lights off";
}
export function targets(
  devices: Light[],
  selected: Light,
  c: Choice,
  sync: boolean,
) {
  return (sync ? devices : [selected]).filter((d) =>
    d.effects.some((e) => e.name === mode(c)),
  );
}
export function frame(d: Light, c: Choice) {
  const effect = mode(c);
  const zone = effect === "Static" ? c.zone : null;
  const pct =
    effect === "Lights off"
      ? 0
      : effect === "Static" && !d.native_dim
        ? c.brightness
        : 100;
  const color = rgb(c.color).map((x) => Math.round((x * pct) / 100)) as RGB;
  return {
    id: d.id,
    colors: Array<RGB>(d.leds.length || 1).fill(color),
    effect,
    zone,
    speed: c.speed,
    brightness: c.brightness,
  };
}
export function nameOf(d: Light, devices: Light[]) {
  const matching = devices.filter((v) => v.name === d.name);
  return matching.length > 1
    ? `${d.name} · ${matching.indexOf(d) + 1}`
    : d.name;
}
export function powerTargets(devices: Light[], profile: Profile) {
  const eligible = devices.filter(
    (d) =>
      d.effects.some((e) => e.name === "Lights off") &&
      d.effects.some((e) => e.name !== "Lights off"),
  );
  const on = eligible.filter((d) => choice(profile, d).enabled);
  return { on: on.length > 0, devices: on.length ? on : eligible };
}
export async function apply(
  action: "selected" | "master" | "legacy" = "selected",
) {
  const {
    profile,
    prefs,
    data: { devices },
    busy,
    master,
    restore,
    sync,
  } = get();
  const d = devices.find((v) => v.id === prefs.device) ?? devices[0];
  if (!d || busy || (!master && action !== "master")) return;
  const source = choice(profile, d),
    lights = { ...profile.lights };
  const global = action === "master";
  const power = powerTargets(devices, profile);
  const turnOff = master && power.on;
  const group = global
    ? master
      ? power.devices
      : devices.filter((x) => !!restore[x.id])
    : targets(devices, d, source, sync);
  if (!group.length) return;
  const frames = group.map((x) => {
    const own = choice(profile, x);
    if (global) {
      if (turnOff) return frame(x, { ...own, enabled: false, zone: null });
      lights[x.id] = restore[x.id] ?? { ...own, enabled: true };
      return frame(x, lights[x.id]);
    }
    const next = sync
      ? {
          ...own,
          enabled: source.enabled,
          zone: null,
          ...(source.enabled
            ? {
                effect: source.effect,
                color: source.color,
                speed: source.speed,
                brightness: source.brightness,
              }
            : {}),
        }
      : source;
    lights[x.id] = next;
    return frame(x, next);
  });
  set({ busy: "Applying…", error: "", notice: "" });
  try {
    if (action === "legacy") {
      if (!d.direct) return;
      const requires = profile.layers.some(
        (l) => l.show && l.effect === "Temperature",
      );
      const temperature = requires
        ? (await invoke<Sample>("sample")).sensors.find(
            (v) => v.unit === "°C" && v.value !== null,
          )?.value
        : undefined;
      if (requires && temperature == null)
        throw Error("Temperature reading unavailable");
      const colors = compile(
        profile,
        d,
        devices.indexOf(d),
      )({ time: 0, temperature: temperature ?? undefined });
      frames.splice(0, frames.length, {
        ...frame(d, source),
        effect: "Static",
        zone: null,
        colors,
      });
    }
    const n = await invoke<number>("apply", { frames });
    if (global) {
      set({
        master: !turnOff,
        ...(!turnOff && master ? { profile: { ...profile, lights } } : {}),
        restore: turnOff
          ? Object.fromEntries(group.map((x) => [x.id, choice(profile, x)]))
          : {},
      });
      notify(
        `Lighting ${turnOff ? "off" : "restored"} · ${n} device${n === 1 ? "" : "s"}`,
      );
      return;
    }
    if (action === "selected") {
      if (!save({ ...profile, lights })) return;
      if (
        source.enabled &&
        d.effects.find((x) => x.name === source.effect)?.color
      )
        pref({
          recent: [
            source.color,
            ...prefs.recent.filter((v) => v !== source.color),
          ].slice(0, 8),
        });
    }
    notify(
      `Sent to ${n} device${n === 1 ? "" : "s"}${action === "selected" ? " · Profile saved" : ""}`,
    );
  } catch (e) {
    notify(String(e), true);
  } finally {
    set({ busy: "" });
  }
}
export async function download(report: boolean) {
  const { data, profile, lastSample } = get();
  const dataString = JSON.stringify(
    report
      ? {
          version,
          openRGB: data.devices.filter((d) => d.provider === "OpenRGB").length,
          openRazer: data.devices.filter((d) => d.provider === "OpenRazer")
            .length,
          channels: lastSample?.sensors.length ?? null,
          unreadable: lastSample?.denied ?? null,
          sdkError: !!data.rgb_error,
          razerError: !!data.razer_error,
        }
      : profile,
    null,
    2,
  );
  try {
    if (native) await invoke("export_json", { data: dataString, report });
    else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([dataString], { type: "application/json" }),
      );
      a.download = `lights-on-${report ? "diagnostics" : "profile"}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  } catch (e) {
    notify(String(e), true);
  }
}
