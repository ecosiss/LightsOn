import { useRef, useState } from "react";
import { Download, Upload, Trash2, X } from "lucide-react";
import {
  useApp,
  save,
  switchProfile,
  pref,
  set,
  notify,
  download,
  get,
} from "./store";
import { uuid, profileSchema } from "./model";
import { Dropdown, Toggle } from "./controls";
import { Row } from "./Settings";

export function Profiles() {
  const { prefs: p, profile, busy, master } = useApp();
  const dialog = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  const [name, rename] = useState("");
  const [remove, confirm] = useState(false);
  const id = profile.id;
  function open() {
    rename(profile.name);
    confirm(false);
    dialog.current?.showModal();
  }
  function close() {
    dialog.current?.close();
  }
  function store(duplicate: boolean) {
    if (duplicate && !save()) return;
    if (save({ ...profile, name, id: duplicate ? uuid() : id })) {
      set({ sync: false });
      close();
      notify("Profile saved");
    }
  }
  async function load(f: File) {
    try {
      if (f.size > 1048576) throw Error();
      const result = profileSchema.parse(JSON.parse(await f.text()));
      if (save() && save({ ...result, id: uuid() })) {
        set({ sync: false });
        close();
        notify("Profile imported");
      }
    } catch {
      close();
      notify("Choose a valid Lights On JSON profile under 1 MiB.", true);
    }
  }
  function erase() {
    const profiles = p.profiles.filter((q) => q.id !== id),
      schedule = { ...p.schedule },
      apps = { ...p.apps };
    delete schedule[id];
    delete apps[id];
    if (
      profiles.length &&
      pref({
        profiles,
        active: profiles[0].id,
        startup: p.startup === id ? "" : p.startup,
        schedule,
        apps,
      })
    ) {
      set({ profile: profiles[0], sync: false });
      close();
    }
  }
  return (
    <div className="profiles">
      <Dropdown
        label="Profile"
        disabled={!!busy || !master}
        value={id}
        options={[
          ...p.profiles.map((x): [string, string] => [x.id, x.name]),
          [":manage", "Manage profiles…"],
        ]}
        change={(value) =>
          value === ":manage" ? open() : switchProfile(value)
        }
      />
      <dialog ref={dialog} aria-label="Manage profile">
        <div className="pair">
          <h2>Manage profile</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <label>
          Profile name
          <input
            value={name}
            onChange={(e) => rename(e.target.value)}
            maxLength={52}
          />
        </label>
        <Row label="Select on startup">
          <Toggle
            label="Select on startup"
            on={p.startup === id}
            change={(v) => pref({ startup: v ? id : "" })}
          />
        </Row>
        <details>
          <summary>Automatic selection</summary>
          <Row label="At time">
            <input
              aria-label="Time"
              type="time"
              value={p.schedule[id] ?? ""}
              onChange={(e) => {
                const schedule = { ...p.schedule };
                if (e.target.value) schedule[id] = e.target.value;
                else delete schedule[id];
                pref({ schedule });
              }}
            />
          </Row>
          <Row label="On app launch" hint="Linux process name">
            <input
              aria-label="Process name"
              value={p.apps[id] ?? ""}
              placeholder="Disabled"
              maxLength={15}
              onChange={(e) => {
                const app = e.target.value;
                if (!/^[\w.+-]*$/.test(app)) return;
                const apps = { ...p.apps };
                if (app) apps[id] = app;
                else delete apps[id];
                pref({ apps });
              }}
            />
          </Row>
        </details>
        <div className="actions">
          <button onClick={() => file.current?.click()}>
            <Upload />
            Import
          </button>
          <input
            ref={file}
            type="file"
            hidden
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) load(f);
              e.target.value = "";
            }}
          />
          <button onClick={() => download(false)}>
            <Download />
            Export
          </button>
          <button
            className="delete"
            disabled={p.profiles.length === 1}
            onClick={() => (remove ? erase() : confirm(true))}
          >
            <Trash2 />
            {remove ? "Confirm delete" : "Delete"}
          </button>
        </div>
        <footer>
          <button
            disabled={!name.trim() || p.profiles.length >= 64}
            onClick={() => store(true)}
          >
            Save as new
          </button>
          <button
            className="primary"
            disabled={!name.trim()}
            onClick={() => store(false)}
          >
            Save
          </button>
        </footer>
      </dialog>
    </div>
  );
}

// Only look for process names explicitly assigned to a profile.
export function matchProfile(apps: string[], time: string) {
  const { prefs: p, profile, busy } = get();
  if (
    busy ||
    !get().master ||
    document.querySelector("dialog[open]") ||
    profile !== p.profiles.find((v) => v.id === profile.id)
  )
    return;
  const next = p.profiles.find(
    (x) => apps.includes(p.apps[x.id]) || p.schedule[x.id] === time,
  );
  if (next && next.id !== profile.id) switchProfile(next.id);
}
