import { useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ChevronRight, Download, RefreshCw } from "lucide-react";
import { version } from "../package.json";
import {
  useApp,
  notify,
  pref,
  refresh,
  native,
  set,
  download,
  type Sample,
} from "./store";
import { Toggle, Dropdown, DataTable } from "./controls";

export function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="row">
      <div>
        {label}
        {hint && <small>{hint}</small>}
      </div>
      {children}
    </div>
  );
}
export function Settings() {
  const { prefs: p, data, busy, permissions, lastSample } = useApp();
  const [startup, update] = useState<boolean>();
  async function autostart(enable?: boolean) {
    if (native)
      try {
        update(await invoke<boolean>("startup", { enable: enable ?? null }));
      } catch (e) {
        notify(String(e), true);
      }
  }
  useEffect(() => {
    autostart();
  }, []);
  const rgb = data.devices.filter((x) => x.provider === "OpenRGB").length;
  const rz = data.devices.length - rgb;
  const found = (n: number) => `${n} connected device${n === 1 ? "" : "s"}`;
  const offline = p.sdk && !!data.rgb_error;
  function provider(key: "sdk" | "razer", value: boolean) {
    if (pref({ [key]: value })) refresh();
  }
  return (
    <main className="settings">
      <div className="sheet">
        <h2>General</h2>
        <Row label="Appearance">
          <Dropdown
            label="Appearance"
            value={p.theme}
            options={["Graphite", "System"]}
            change={(theme) => pref({ theme: theme as typeof p.theme })}
          />
        </Row>
        <Row label="Launch on startup">
          <Toggle
            label="Launch on startup"
            on={!!startup}
            disabled={startup === undefined}
            change={autostart}
          />
        </Row>
        <Row label="Close to system tray">
          <Toggle
            label="Close to system tray"
            on={p.tray}
            change={(tray) => pref({ tray })}
          />
        </Row>
        <div className="pair">
          <h2>Hardware providers</h2>
          <button
            className="icon"
            title="Refresh devices"
            aria-label="Refresh devices"
            disabled={!!busy}
            onClick={() => refresh()}
          >
            <RefreshCw />
          </button>
        </div>
        <Row
          label="OpenRGB"
          hint={
            !p.sdk
              ? "Disabled"
              : offline
                ? data.openrgb
                  ? "Local SDK server unavailable"
                  : "Enable the OpenRGB SDK server on 127.0.0.1:6742."
                : found(rgb)
          }
        >
          <div className="actions">
            {offline && data.openrgb && (
              <button disabled={!!busy} onClick={() => refresh(true)}>
                {busy || "Start local server"}
              </button>
            )}
            <Toggle
              label="OpenRGB"
              on={p.sdk}
              disabled={!!busy}
              change={(v) => provider("sdk", v)}
            />
          </div>
        </Row>
        {(data.openrazer || rz > 0) && (
          <Row
            label="OpenRazer"
            hint={!p.razer ? "Disabled" : data.razer_error || found(rz)}
          >
            <Toggle
              label="OpenRazer"
              disabled={!!busy}
              on={p.razer}
              change={(v) => provider("razer", v)}
            />
          </Row>
        )}
        <Row
          label="Linux sensors"
          hint={
            data.hwmon
              ? "Read-only · hwmon"
              : "Kernel sensor interface unavailable"
          }
        >
          <div className="actions">
            {p.monitor && (
              <Dropdown
                label="Sample interval"
                options={[...new Set([1, 2, 3, 5, 10, 30, p.poll])]
                  .sort((a, b) => a - b)
                  .map((v) => [String(v), `${v} s`])}
                value={String(p.poll)}
                change={(v) => pref({ poll: Number(v) })}
              />
            )}
            <Toggle
              label="Linux sensors"
              on={p.monitor}
              change={(monitor) => pref({ monitor })}
            />
          </div>
        </Row>
        <details
          open={permissions}
          onToggle={(e) => set({ permissions: e.currentTarget.open })}
        >
          <summary>
            <ChevronRight />
            Hardware permissions
          </summary>
          <p>
            {p.sdk
              ? offline && !data.openrgb
                ? "Install OpenRGB from your distribution, then enable its local SDK server. "
                : ""
              : "OpenRGB is disabled. "}
            Use the OpenRGB package’s udev rules for supported USB controllers.
            Reconnect the device after applying the rules.
          </p>
          {data.openrazer && (
            <p>
              OpenRazer needs the user daemon, the matching kernel module and
              the device permissions supplied by your distribution.
            </p>
          )}
          <p>
            Cooling reads kernel temperature and tachometer channels. Check the
            appropriate kernel driver if channels are missing.
          </p>
        </details>
        <details
          onToggle={(e) => {
            if (e.currentTarget.open && native && p.monitor)
              invoke<Sample>("sample")
                .then((lastSample) => set({ lastSample }))
                .catch((e) => notify(String(e), true));
          }}
        >
          <summary>
            <ChevronRight />
            Diagnostics
          </summary>
          {data.rgb_error && <p>OpenRGB · 127.0.0.1:6742 · {data.rgb_error}</p>}
          {data.razer_error && <p>OpenRazer · {data.razer_error}</p>}
          {data.devices.length > 0 && (
            <DataTable headers={["Device", "Provider", "Available effects"]}>
              {data.devices.map((d) => (
                <tr key={d.id}>
                  <td>{d.name}</td>
                  <td>{d.provider}</td>
                  <td>{d.effects.map((e) => e.name).join(", ")}</td>
                </tr>
              ))}
            </DataTable>
          )}
          {lastSample && p.monitor && (
            <p>
              {lastSample.denied} unreadable sensor channels
              {lastSample.sensors
                .filter(
                  (s) => !["RPM", "°C"].includes(s.unit) && s.value !== null,
                )
                .map((s) => (
                  <small key={s.id}>
                    {s.name}: {s.value!.toFixed(1)} {s.unit}
                  </small>
                ))}
            </p>
          )}
          <button onClick={() => download(true)}>
            <Download />
            Export anonymous counts
          </button>
        </details>
        <h2>About</h2>
        <Row
          label={`Lights On ${version}`}
          hint="MIT license · Lights On contributors"
        />
        <Row
          label="Updates"
          hint="Manual · Install a newer package through the same source."
        />
      </div>
    </main>
  );
}
