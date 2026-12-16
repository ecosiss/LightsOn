# Lights On · device-first revision

**Decision.** The daily task is to pick one real peripheral, adjust it, save
and leave. A canvas-first workflow is useful for composing effects but makes
one color change unnecessarily expensive. A tile gallery repeats the same
selection step. Use a persistent list and one work surface, with a small
profile menu. Show motherboard channels beside the board. Keep hardware writes
explicit: the image previews edits immediately, Apply sends them.

## Audit of the first build

| Area | Finding and decision |
|---|---|
| Title, navigation, footer, splitters | Two header rows, six workspaces and duplicate state in the footer competed with the device. Use one 48 px draggable strip, three tabs, profile and master switch. Keep resize and native window actions. |
| Devices / Studio | Repeated selection and lighting actions; tree, layers, canvas, tool palette and inspector permanently visible. Replace these with one connected list, product view, effect controls and compact color editor. No preview loop or mock fallback. |
| Hardware | The polished artwork represented sample devices, not detected ones. Use a local, lazy product registry keyed by verified identities, a neutral category rendering otherwise. No manufacturer photography in builds. |
| Cooling / Monitor | Two histories, made-up fan topology and curves obscured read-only data. Group kernel channels by controller. Keep real temperatures, tachometer counts and a focused history. No inferred hub membership. |
| Profiles / Settings | A whole workspace for file operations and a fixed third column wasted space. Put management behind the profile selector, use traditional settings rows and disclose diagnostic details on demand. Preserve version-one files and saved layer data. |
| Providers | The client expected a separately started SDK. Check loopback, offer a scoped local start, detect an already running OpenRazer service and use its advertised methods for qualified hardware. Keep monitoring independent. |

## Reference observations

Read the reference pack README, rights ledger and individual software notes.
The three design studies clarified the value of a persistent selection,
visible light boundaries and a shared tachometer. The latest brief supersedes
their canvas and inspector layout. The CC0 keyboard and PC photos show
dark bevels, narrow legends, and light concentrated between keys. Use those
proportions, not the pictured product for a different model.

Reviewed [OpenRGB](https://openrgb.org/) (short device list, immediate
controls), [Chroma](https://www.razer.com/chroma) and
[Synapse](https://www.razer.com/synapse) (compact device previews and
profile context), [G HUB](https://www.logitechg.com/innovation/g-hub.html)
(straight-on isolated products), [CoolerControl](https://coolercontrol.org/)
(controller and reading proximity) and [iCUE](https://www.corsair.com/us/en/s/icue)
(restrained physical illumination). Inspected the Huntsman V3 Pro Mini
product reference linked by OpenRazer: five rows, compact 60% deck, no
function row. The only external photos used are the [two CC0 banner photographs](design-system.md#readme-photographs).

## Implementation sequence and checks

1. Validate real discovery and native effects, including stale-device and
   capability checks. No automatic writes or polling the USB bus.
2. Replace the shell and workspace routes, restore the last selection and
   migrate preferences. Use Inter 13, graphite #141414 / #1c1c1c, input
   #2b2b2b, one-pixel #333 dividers, #90bbf3 for selection and action.
3. Build the lighting surface and local assets. Exercise power, color,
   effect-specific parameters, synchronization and the no-device state.
4. Integrate cooling and settings, profile files and hardware recovery.
   Verify real readings and absent sensors.
5. Run package, protocol, UI and native visual checks at 1280 × 720,
   1920 × 1080 and 2560 × 1440. Measure idle and cooling separately.
