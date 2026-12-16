import { RefreshCw, ChevronRight, Link2, Check } from "lucide-react";
import {
  useApp,
  select,
  choice,
  edit,
  targets,
  apply,
  set,
  refresh,
  nameOf,
  mode,
} from "./store";
import { List, Dropdown, Picker, Slider, Toggle } from "./controls";
import { Viewer } from "./hardware/Viewer";

export function Lighting() {
  const {
    data: { devices },
    profile,
    prefs,
    busy,
    sync,
    master,
  } = useApp();
  const d = devices.find((d) => d.id === prefs.device) ?? devices[0];
  if (!d)
    return (
      <main className="empty">
        {busy ? (
          <p>{busy}</p>
        ) : (
          <>
            <h2>No compatible RGB devices detected.</h2>
            <div className="actions">
              <button onClick={() => refresh()}>
                <RefreshCw />
                Refresh devices
              </button>
              <button
                onClick={() => set({ tab: "Settings", permissions: true })}
              >
                Check hardware permissions
              </button>
            </div>
          </>
        )}
      </main>
    );
  const c = choice(profile, d),
    effect = d.effects.find((e) => e.name === c.effect)!;
  const group = targets(devices, d, c, sync);
  const excluded = sync ? devices.filter((x) => !group.includes(x)) : [];
  const adjustable = d.effects.filter((e) => e.name !== "Lights off");
  const zones =
    d.direct &&
    d.zones.length > 1 &&
    c.enabled &&
    effect.name === "Static" &&
    !sync;
  const legacy =
    !profile.lights &&
    d.direct &&
    !profile.hidden.includes(d.id) &&
    profile.layers.some(
      (l) => l.show && (!l.targets.length || l.targets.includes(d.id)),
    );
  const boardZones = zones && d.kind === "board";
  const canOff = d.effects.some((e) => e.name === "Lights off");
  return (
    <div className="workspace">
      <List
        title="Devices"
        action={
          <button
            className="icon"
            title="Refresh devices"
            aria-label="Refresh devices"
            disabled={!!busy}
            onClick={() => refresh()}
          >
            <RefreshCw />
          </button>
        }
      >
        {devices.map((x) => (
          <button
            className="device"
            key={x.id}
            aria-pressed={d === x}
            title={nameOf(x, devices)}
            disabled={!!busy}
            onClick={() => select(x.id)}
          >
            <span className="thumb">
              <Viewer device={x} />
            </span>
            <span>
              {nameOf(x, devices)}
              <small>Connected · {x.provider}</small>
            </span>
          </button>
        ))}
      </List>
      <main className="lighting">
        <div className="stage">
          <div className="device-title">
            <h1>{nameOf(d, devices)}</h1>
            {canOff && adjustable.length > 0 && (
              <Toggle
                label="Device lighting"
                on={c.enabled && master}
                disabled={!!busy || !master}
                change={(enabled) => edit(d, { enabled })}
              />
            )}
          </div>
          <div className={`product${boardZones ? " with-zones" : ""}`}>
            <Viewer
              device={d}
              choice={sync ? { ...c, zone: null } : c}
              master={master}
            />
            {boardZones && (
              <section className="zone-list" aria-label="Lighting channels">
                <h2>Lighting channels</h2>
                {["All channels", ...d.zones.map((z) => z.name)].map(
                  (name, i) => {
                    const zone = i === 0 ? null : i - 1;
                    return (
                      <button
                        key={i}
                        disabled={!!busy || !master}
                        aria-pressed={c.zone === zone}
                        onClick={() => edit(d, { zone })}
                        title={name}
                      >
                        <span>{name}</span>
                        {c.zone === zone && <Check />}
                      </button>
                    );
                  },
                )}
                {c.zone !== null && (
                  <small>
                    Other channels use the last OpenRGB colors, which may be
                    black.
                  </small>
                )}
              </section>
            )}
          </div>
        </div>
        <section className="editor">
          <div
            className={`console${c.enabled && effect.color ? "" : " compact"}`}
          >
            <fieldset key={d.id} disabled={!!busy || !master}>
              <div className="parameters">
                <label className="pair">
                  <h2>Effect</h2>
                  <Dropdown
                    label="Effect"
                    value={mode(c)}
                    options={d.effects.map((e) => e.name)}
                    change={(v) =>
                      edit(
                        d,
                        v === "Lights off"
                          ? { enabled: false }
                          : { effect: v, enabled: true },
                      )
                    }
                  />
                </label>
                {c.enabled && effect.brightness && (
                  <Slider
                    label="Brightness"
                    value={c.brightness}
                    change={(brightness) => edit(d, { brightness })}
                  />
                )}
                {c.enabled && effect.speed && (
                  <Slider
                    label="Speed"
                    value={c.speed}
                    change={(speed) => edit(d, { speed })}
                  />
                )}
                {devices.length > 1 && (
                  <div className="pair sync">
                    <span>
                      <Link2 />
                      Sync All
                    </span>
                    <Toggle
                      label="Sync All"
                      on={sync}
                      change={(sync) => set({ sync })}
                    />
                  </div>
                )}
                {sync && (
                  <small>
                    {group.length} of {devices.length} devices
                    {excluded.length
                      ? ` · ${excluded.map((x) => nameOf(x, devices)).join(", ")}: ${mode(c)} unavailable.`
                      : " · All zones"}
                  </small>
                )}
                {((zones && !boardZones) || legacy) && (
                  <details>
                    <summary>
                      <ChevronRight />
                      Advanced
                    </summary>
                    {zones && !boardZones && (
                      <>
                        <label className="pair">
                          Channel
                          <Dropdown
                            label="Channel"
                            options={[
                              ["", "All channels"],
                              ...d.zones.map((z, i): [string, string] => [
                                String(i),
                                z.name,
                              ]),
                            ]}
                            value={c.zone === null ? "" : String(c.zone)}
                            change={(v) =>
                              edit(d, { zone: v === "" ? null : Number(v) })
                            }
                          />
                        </label>
                        {c.zone !== null && (
                          <small>
                            Other channels use the last OpenRGB buffer, which
                            may be black.
                          </small>
                        )}
                      </>
                    )}
                    {legacy && (
                      <button onClick={() => apply("legacy")}>
                        Send saved layer frame
                      </button>
                    )}
                  </details>
                )}
              </div>
              {c.enabled && effect.color && (
                <Picker
                  value={c.color}
                  recent={prefs.recent}
                  change={(color) => edit(d, { color })}
                />
              )}
            </fieldset>
            <footer>
              {!master ? <small>Global lighting is off.</small> : <span />}
              <button
                className="primary"
                disabled={!!busy || !master || group.length === 0}
                onClick={() => apply()}
              >
                <Check />
                {busy || (sync ? "Apply to all" : "Apply")}
              </button>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
