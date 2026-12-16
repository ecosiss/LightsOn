import { Fragment, useState } from "react";
import {
  Eye,
  EyeOff,
  ChevronRight,
  ChevronDown,
  Plus,
  Copy,
  Trash2,
  GripVertical,
  Layers3,
  Waves,
  Sun,
  Wind,
  Sparkles,
  Paintbrush,
  FolderPlus,
  Search,
  RefreshCw,
  SlidersHorizontal,
  Check,
  RotateCcw,
  Unplug,
  ChevronUp,
  Pencil,
  Target,
  Minus,
  MoveRight,
  MoveLeft,
  MoveDown,
  MoveUp,
  Ellipsis,
  MonitorCog,
  Blend,
  Palette,
  Folder,
  Link2,
} from "lucide-react";
import {
  Button,
  ColorPicker,
  Select,
  Slider,
  icons,
  usePopup,
} from "./controls";
import { categories, generic } from "./hardware/geometry";
import { Hardware } from "./hardware/Hardware";
import {
  useApp,
  get,
  set,
  devices,
  active,
  edit,
  updateLayer,
  apply,
  notify,
  refresh,
  diagnostics,
  type Selection,
} from "./store";
import {
  effects,
  makeLayer,
  uuid,
  type Device,
  type Layer,
  type Profile,
} from "./model";
import { Canvas } from "./Canvas";

export function Empty() {
  const mode = useApp((s) => s.mode);
  return (
    <div className="empty">
      <Unplug />
      <b>{mode ? "No devices in layout" : "No OpenRGB devices"}</b>
      <span>
        {mode
          ? "Show a device in the tree to begin."
          : "Start the SDK server on 127.0.0.1:6742, then refresh."}
      </span>
      {!mode && (
        <Button
          icon={MonitorCog}
          onClick={() => diagnostics("Hardware Providers")}
        >
          Hardware providers
        </Button>
      )}
    </div>
  );
}
export function toggleDevice(id: string) {
  const {
    profile: { hidden },
  } = get();
  edit({
    hidden: hidden.includes(id)
      ? hidden.filter((x) => x !== id)
      : [...hidden, id],
  });
}
export function selectDevice(d: Device, add = false, leds: number[] = []) {
  const selection: Selection = add ? { ...get().selection } : {};
  if (add && selection[d.id] && !leds.length) delete selection[d.id];
  else if (add && selection[d.id]?.length && leds.length) {
    const set = new Set(selection[d.id]);
    for (const i of leds)
      if (set.has(i)) set.delete(i);
      else set.add(i);
    if (set.size) selection[d.id] = [...set];
    else delete selection[d.id];
  } else selection[d.id] = leds;
  set({ selection });
}
function Tree({
  studio = false,
  chosen,
}: {
  studio?: boolean;
  chosen?: Device;
}) {
  const s = useApp(),
    { profile: p, mode, selection } = s;
  const { menu, ask } = usePopup();
  const [query, search] = useState(""),
    [open, expand] = useState<string[]>([]);
  const [more, showMore] = useState(false);
  const list = devices(s),
    visible = list.filter((d) => !p.hidden.includes(d.id));
  const filtered = list.filter((d) =>
    [d.name, p.labels[d.id], categories[d.kind], d.vendor]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const grouped = studio
    ? {
        "": filtered.filter((d) => !p.hidden.includes(d.id)),
        Hidden: filtered.filter((d) => p.hidden.includes(d.id)),
      }
    : Object.fromEntries(
        [...new Set(filtered.map((d) => categories[d.kind]))].map((k) => [
          k,
          filtered.filter((d) => categories[d.kind] === k),
        ]),
      );
  const toggle = (id: string) =>
    expand(open.includes(id) ? open.filter((x) => x !== id) : [...open, id]);
  return (
    <section className="tree">
      <h2>
        Devices{" "}
        <span className="count">{studio ? visible.length : list.length}</span>
        <div className="spacer" />
        <Button
          title="Refresh devices"
          icon={RefreshCw}
          onClick={() =>
            mode
              ? (set({ unplugged: [] }),
                notify("Simulator devices reconnected"))
              : refresh(true)
          }
        />
      </h2>
      <div className="search">
        <Search />
        <input
          type="search"
          aria-label="Search devices"
          value={query}
          placeholder="Search devices"
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="scroll">
        {Object.entries(grouped).map(([group, items]) =>
          !items.length ? null : (
            <Fragment key={group}>
              {group &&
                (studio ? (
                  <Button
                    className="subhead"
                    icon={more ? ChevronDown : ChevronRight}
                    onClick={() => showMore(!more)}
                  >
                    Hidden devices ({items.length})
                  </Button>
                ) : (
                  <h3>{group}</h3>
                ))}
              {(!studio || group !== "Hidden" || more || query) &&
                items.map((d) => {
                  const { id } = d,
                    Icon = icons[d.kind],
                    on = open.includes(id),
                    hidden = p.hidden.includes(id),
                    name = p.labels[id] ?? d.name;
                  const selected = studio ? !!selection[id] : chosen?.id === id;
                  return (
                    <Fragment key={id}>
                      <div
                        className={
                          "treeRow " +
                          (selected ? "selected " : "") +
                          (hidden && studio ? "muted" : "")
                        }
                        onContextMenu={(e) =>
                          menu(e, [
                            {
                              name: "Rename device",
                              icon: Pencil,
                              fn: () =>
                                ask("Device label", name, (v) =>
                                  edit({ labels: { ...p.labels, [id]: v } }),
                                ),
                            },
                            {
                              name: hidden
                                ? "Show in Studio"
                                : "Hide in Studio",
                              icon: hidden ? Eye : EyeOff,
                              fn: () => toggleDevice(id),
                            },
                            {
                              name: "Device properties",
                              icon: SlidersHorizontal,
                              fn: () =>
                                set({
                                  tab: "Devices",
                                  selection: { [id]: [] },
                                }),
                            },
                            ...(mode
                              ? [
                                  {
                                    name: "Simulate disconnect",
                                    icon: Unplug,
                                    fn: () =>
                                      set({
                                        unplugged: [...s.unplugged, id],
                                        selection: {},
                                      }),
                                  },
                                ]
                              : []),
                          ])
                        }
                      >
                        <Button
                          className="disclose"
                          title={on ? "Collapse zones" : "Expand zones"}
                          disabled={!d.zones.length}
                          icon={on ? ChevronDown : ChevronRight}
                          onClick={() => toggle(id)}
                        />
                        <Button
                          icon={Icon}
                          className="devname"
                          title={`${name} · ${mode ? "Simulated" : d.direct ? "Direct" : "Detection only"} · ${d.leds.length} LEDs`}
                          onClick={(e) => {
                            if (studio && hidden) toggleDevice(id);
                            selectDevice(
                              d,
                              studio && (e.ctrlKey || e.shiftKey || e.metaKey),
                            );
                          }}
                        >
                          <span>{name}</span>
                        </Button>
                        {studio ? (
                          <Button
                            className="eye"
                            title={hidden ? "Show device" : "Hide device"}
                            icon={hidden ? EyeOff : Eye}
                            onClick={() => toggleDevice(id)}
                          />
                        ) : (
                          <i className={"dot " + (d.direct ? "green" : "")} />
                        )}
                      </div>
                      {on &&
                        d.zones.map((z, i) => (
                          <Button
                            key={i}
                            className={
                              "zone " +
                              (selection[id]?.includes(z.start) ? "on" : "")
                            }
                            onClick={(e) => {
                              if (studio && hidden) toggleDevice(id);
                              selectDevice(
                                d,
                                studio && (e.ctrlKey || e.shiftKey),
                                Array.from(
                                  { length: z.count },
                                  (_, j) => z.start + j,
                                ),
                              );
                            }}
                          >
                            {z.name}
                            <small>{z.count}</small>
                          </Button>
                        ))}
                    </Fragment>
                  );
                })}
            </Fragment>
          ),
        )}
        {!filtered.length && (
          <p>{query ? "No matching devices." : "No devices detected."}</p>
        )}
      </div>
    </section>
  );
}
function Layers() {
  const {
    profile: { layers },
    layer,
    selection,
  } = useApp();
  const { menu, ask } = usePopup();
  const [fold, collapse] = useState<string[]>([]);
  function insert(effect: Layer["effect"], copy?: Layer) {
    if (layers.length >= 32) return notify("32 layer limit");
    const l = copy
      ? { ...copy, name: `${copy.name.slice(0, 45)} copy`, id: uuid() }
      : {
          ...makeLayer(effect, Object.keys(selection)),
          leds: Object.fromEntries(
            Object.entries(selection).filter(([, v]) => v.length),
          ),
        };
    edit({ layers: [l, ...layers] });
    set({ layer: 0 });
  }
  function reorder(from: number, to: number) {
    if (
      from < 0 ||
      from >= layers.length ||
      to < 0 ||
      to >= layers.length ||
      from === to
    )
      return;
    const next = [...layers];
    next.splice(to, 0, ...next.splice(from, 1));
    edit({ layers: next });
    set({ layer: to });
  }
  const change = (i: number, c: Partial<Layer>) =>
    edit({ layers: layers.map((l, j) => (i === j ? { ...l, ...c } : l)) });
  const remove = (i: number) => {
    if (layers.length === 1) return;
    edit({ layers: layers.filter((_, j) => i !== j) });
    set({ layer: Math.max(0, i - 1) });
  };
  const rename = (i: number) =>
    ask("Rename layer", layers[i].name, (v) => change(i, { name: v }));
  const group = (i: number) =>
    ask(
      "Layer group",
      layers[i].group || "Group 1",
      (v) => change(i, { group: v }),
      32,
    );
  return (
    <section className="layers">
      <h2>
        Effect layers <div className="spacer" />
        <Button
          title="Add effect"
          icon={Plus}
          onClick={(e) =>
            menu(
              e,
              effects.map((effect) => ({
                name: effect,
                fn: () => insert(effect),
              })),
            )
          }
        />
      </h2>
      <div className="scroll">
        {layers.map((l, i) => {
          const Icon =
            l.effect === "Spectrum Wave"
              ? Waves
              : l.effect === "Breathing"
                ? Wind
                : l.effect === "Static"
                  ? Sun
                  : Sparkles;
          const actions = [
            { name: "Rename", icon: Pencil, fn: () => rename(i) },
            { name: "Duplicate", icon: Copy, fn: () => insert(l.effect, l) },
            {
              name: "Move up",
              icon: ChevronUp,
              disabled: i === 0,
              fn: () => reorder(i, i - 1),
            },
            {
              name: "Move down",
              icon: ChevronDown,
              disabled: i === layers.length - 1,
              fn: () => reorder(i, i + 1),
            },
            { name: "Assign group", icon: FolderPlus, fn: () => group(i) },
            ...(l.group
              ? [
                  {
                    name: "Ungroup",
                    icon: Folder,
                    fn: () => change(i, { group: "" }),
                  },
                ]
              : []),
            {
              name: "Delete layer",
              icon: Trash2,
              fn: () => remove(i),
              disabled: layers.length <= 1,
            },
          ];
          return (
            <Fragment key={l.id}>
              {l.group && l.group !== layers[i - 1]?.group && (
                <Button
                  className="subhead"
                  icon={Folder}
                  onClick={() =>
                    collapse(
                      fold.includes(l.group)
                        ? fold.filter((x) => x !== l.group)
                        : [...fold, l.group],
                    )
                  }
                >
                  {l.group}
                </Button>
              )}
              {!fold.includes(l.group) && (
                <div
                  draggable
                  className={
                    "layer " +
                    (layer === i ? "selected " : "") +
                    (!l.show ? "muted" : "")
                  }
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", `${i}`)
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const n = e.dataTransfer.getData("text/plain");
                    if (/^\d+$/.test(n)) reorder(+n, i);
                  }}
                  onContextMenu={(e) => menu(e, actions)}
                >
                  <GripVertical className="grip" />
                  <Button
                    icon={Icon}
                    onClick={() => set({ layer: i })}
                    onDoubleClick={() => rename(i)}
                    className="devname"
                  >
                    <span>{l.name}</span>
                  </Button>
                  <Button
                    title="Layer options"
                    className="dots"
                    icon={Ellipsis}
                    onClick={(e) => menu(e, actions)}
                  />
                  <Button
                    className="eye"
                    title={l.show ? "Hide layer" : "Show layer"}
                    icon={l.show ? Eye : EyeOff}
                    onClick={() => change(i, { show: !l.show })}
                  />
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
      <div className="layerTools">
        <Button
          icon={FolderPlus}
          title="Group layer"
          onClick={() => group(layer)}
        />
        <Button
          icon={Copy}
          title="Duplicate layer"
          onClick={() => insert(layers[layer].effect, layers[layer])}
        />
        <Button
          icon={ChevronUp}
          title="Move layer up"
          disabled={!layer}
          onClick={() => reorder(layer, layer - 1)}
        />
        <Button
          icon={ChevronDown}
          title="Move layer down"
          disabled={layer === layers.length - 1}
          onClick={() => reorder(layer, layer + 1)}
        />
        <div className="spacer" />
        <Button
          icon={Trash2}
          title="Delete layer"
          disabled={layers.length <= 1}
          onClick={() => remove(layer)}
        />
      </div>
    </section>
  );
}
function PaletteEditor({ l }: { l: Layer }) {
  const [pick, choose] = useState(-1);
  const single = ["Static", "Breathing", "Reactive"].includes(l.effect);
  const index = single ? 0 : pick;
  const palette = l.palette;
  const change = (v: string, base?: Profile) =>
    updateLayer(
      { palette: palette.map((c, j) => (index === j ? v : c)) },
      base,
    );
  return (
    <>
      {!single && (
        <div className="field">
          <div className="row">
            Color palette
            <div className="spacer" />
            <Button
              icon={Minus}
              title="Remove color"
              disabled={palette.length <= 1}
              onClick={() => {
                updateLayer({
                  palette: palette.filter(
                    (_, i) => i !== (index < 0 ? palette.length - 1 : index),
                  ),
                });
                choose(-1);
              }}
            />
            <Button
              title="Add color"
              icon={Plus}
              disabled={palette.length >= 12}
              onClick={() => {
                updateLayer({ palette: [...palette, "#ffffff"] });
                choose(palette.length);
              }}
            />
          </div>
          <div
            className="gradient"
            style={{
              background:
                palette.length === 1
                  ? palette[0]
                  : `linear-gradient(90deg,${palette.join(",")})`,
            }}
          />
          <div className="swatches">
            {palette.map((c, i) => (
              <button
                title={`Edit ${c}`}
                key={i}
                style={{ background: c }}
                className={"swatch " + (pick === i ? "chosen" : "")}
                onClick={() => choose(pick === i ? -1 : i)}
              />
            ))}
          </div>
        </div>
      )}
      {palette[index] && (
        <ColorPicker color={palette[index]} onChange={change} />
      )}
    </>
  );
}
function Actions({ device }: { device?: Device }) {
  const s = useApp();
  return (
    <footer className="actions">
      <Button
        title="Cancel changes"
        icon={RotateCcw}
        onClick={() => {
          edit(s.applied);
          set({ layer: 0 });
          notify("Restored last applied settings");
        }}
      >
        Cancel
      </Button>
      <Button
        className="primary"
        disabled={
          s.busy ||
          (!s.mode &&
            !(device ? device.direct : s.hardware.some((d) => d.direct)))
        }
        icon={Check}
        onClick={() => apply(device?.id)}
      >
        {s.mode ? "Apply" : "Send frame"}
      </Button>
    </footer>
  );
}
function EffectInspector() {
  const s = useApp(),
    l = active(s),
    selected = Object.keys(s.selection);
  const targets = l.targets.length
    ? l.targets
        .map(
          (id) =>
            s.profile.labels[id] ??
            devices(s).find((d) => d.id === id)?.name ??
            "Disconnected",
        )
        .join(", ")
    : "All devices";
  const n = Object.values(l.leds).flat().length;
  const changeEffect = (effect: Layer["effect"]) =>
    updateLayer({
      effect,
      name: l.name === l.effect ? effect : l.name,
      palette: makeLayer(effect).palette,
    });
  return (
    <aside className="inspector">
      <h2>
        <SlidersHorizontal />
        Effect properties
      </h2>
      <div className="scroll">
        <section>
          <div className="field">
            Effect type
            <Select
              label="Effect type"
              value={l.effect}
              options={effects}
              onChange={changeEffect}
            />
          </div>
          <PaletteEditor key={l.id + l.effect} l={l} />
          {l.effect === "Temperature" && (
            <small>
              30–85 °C ·{" "}
              {s.tracks.find((t) => t.unit === "°C" && t.value != null)?.name ??
                "No sensor"}
            </small>
          )}
          {l.effect === "Reactive" && (
            <small>Preview by clicking an LED on the canvas.</small>
          )}
          <Slider
            label="Brightness"
            value={l.brightness}
            onChange={(brightness, b) => updateLayer({ brightness }, b)}
          />
          {!["Static", "Gradient", "Temperature", "Reactive"].includes(
            l.effect,
          ) && (
            <Slider
              label="Speed"
              value={l.speed}
              onChange={(speed, b) => updateLayer({ speed }, b)}
            />
          )}
          {["Spectrum Wave", "Gradient"].includes(l.effect) && (
            <div className="field">
              Direction
              <div className="direction">
                {[MoveRight, MoveDown, MoveLeft, MoveUp].map((Icon, i) => (
                  <Button
                    key={i}
                    icon={Icon}
                    title={["Right", "Down", "Left", "Up"][i]}
                    className={l.angle === i * 90 ? "on" : ""}
                    onClick={() => updateLayer({ angle: i * 90 })}
                  />
                ))}
                <label>
                  <input
                    type="number"
                    min="0"
                    max="360"
                    aria-label="Angle"
                    value={l.angle}
                    onChange={(e) =>
                      updateLayer({
                        angle: Math.min(360, Math.max(0, +e.target.value)),
                      })
                    }
                  />
                  °
                </label>
              </div>
            </div>
          )}
        </section>
        <section>
          <div className="row label">
            <Blend />
            Blending
          </div>
          <div className="line">
            Blend mode
            <Select
              label="Blend mode"
              value={l.blend}
              options={["Normal", "Screen", "Multiply", "Add"] as const}
              onChange={(blend) => updateLayer({ blend })}
            />
          </div>
          <Slider
            label="Opacity"
            value={l.opacity}
            onChange={(opacity, b) => updateLayer({ opacity }, b)}
          />
        </section>
        <section>
          <div className="row label">
            <Target />
            Targets
          </div>
          <div className="row targets">
            <Link2 />
            <span>
              {targets}
              {n ? ` · ${n} LEDs` : ""}
            </span>
          </div>
          <div className="row split">
            <button
              disabled={!selected.length}
              onClick={() =>
                updateLayer({
                  targets: selected,
                  leds: Object.fromEntries(
                    Object.entries(s.selection).filter(([, a]) => a.length),
                  ),
                })
              }
            >
              Use selection
            </button>
            <button
              disabled={!l.targets.length}
              onClick={() => updateLayer({ targets: [], leds: {} })}
            >
              All devices
            </button>
          </div>
        </section>
        {!s.mode && (
          <p>
            Animations preview locally. Send frame writes one snapshot to
            visible Direct devices.
          </p>
        )}
      </div>
      <Actions />
    </aside>
  );
}
export function Studio() {
  return (
    <>
      <aside className="left">
        <Tree studio />
        <Layers />
      </aside>
      <Canvas />
      <EffectInspector />
    </>
  );
}
export function Info({ pairs }: { pairs: Record<string, string | number> }) {
  return (
    <dl>
      {Object.entries(pairs).map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value === "" ? "—" : value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
export function Devices() {
  const s = useApp(),
    p = s.profile,
    list = devices(s),
    d = list.find((d) => s.selection[d.id]) ?? list[0];
  const { ask } = usePopup();
  const [color, choose] = useState("#55d94a");
  const override = d ? p.overrides[d.id] : undefined;
  return (
    <>
      <aside className="left">
        <Tree chosen={d} />
      </aside>
      <main className="deviceView">
        {d ? (
          <>
            <h2>
              {p.labels[d.id] ?? d.name}
              <Button
                title="Rename device"
                icon={Pencil}
                onClick={() =>
                  ask("Device label", p.labels[d.id] ?? d.name, (v) =>
                    edit({ labels: { ...p.labels, [d.id]: v } }),
                  )
                }
              />
              <div className="spacer" />
              <small>
                {generic(d) ? "SDK order · LED map" : "Generic illustration"}
              </small>
            </h2>
            <div className="showcase">
              <Hardware
                d={d}
                p={p}
                index={list.indexOf(d)}
                selected={s.selection[d.id]}
              />
            </div>
            <section className="zoneList">
              <h2>
                <Layers3 />
                Lighting zones <span className="count">{d.zones.length}</span>
              </h2>
              {d.zones.map((z, i) => (
                <button
                  key={i}
                  className={s.selection[d.id]?.includes(z.start) ? "on" : ""}
                  onClick={() =>
                    selectDevice(
                      d,
                      false,
                      Array.from({ length: z.count }, (_, j) => j + z.start),
                    )
                  }
                >
                  {z.name}
                  <small>{z.count} LEDs</small>
                </button>
              ))}
              {d.direct && (
                <Button
                  icon={Paintbrush}
                  onClick={() => {
                    set({ tab: "Lighting Studio" });
                    if (p.hidden.includes(d.id)) toggleDevice(d.id);
                    if (!s.selection[d.id]) selectDevice(d);
                  }}
                >
                  Edit in Studio
                </Button>
              )}
            </section>
          </>
        ) : (
          <Empty />
        )}
      </main>
      <aside className="inspector">
        <h2>
          <SlidersHorizontal />
          Device properties
        </h2>
        {d && (
          <>
            <div className="scroll">
              <section>
                <Info
                  pairs={{
                    Manufacturer: d.vendor,
                    Model: d.name,
                    Provider: s.mode ? "Simulator" : "OpenRGB",
                    Connection: s.mode ? "Virtual" : "Local SDK",
                    Firmware: d.firmware,
                    Modes: d.modes.join(", "),
                    Lighting: d.direct ? "Direct · RGB" : "Detection only",
                    LEDs: d.leds.length,
                  }}
                />
              </section>
              {d.direct && (
                <section>
                  <div className="label row">
                    <Palette />
                    Lighting override
                  </div>
                  <Slider
                    label="Brightness"
                    value={p.dim[d.id] ?? 100}
                    onChange={(v, b) =>
                      edit({ dim: { ...p.dim, [d.id]: v } }, b)
                    }
                  />
                  <div className="line">
                    Static color{" "}
                    <button
                      onClick={() => {
                        const overrides = { ...p.overrides };
                        if (override) delete overrides[d.id];
                        else overrides[d.id] = color;
                        edit({ overrides });
                      }}
                    >
                      {override ? "Use Studio layers" : "Override"}
                    </button>
                  </div>
                  <ColorPicker
                    color={override ?? color}
                    onChange={(v, b) => {
                      choose(v);
                      edit(
                        {
                          overrides: { ...get().profile.overrides, [d.id]: v },
                        },
                        b,
                      );
                    }}
                  />
                </section>
              )}
            </div>
            <Actions device={d} />
          </>
        )}
      </aside>
    </>
  );
}
