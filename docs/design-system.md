# Desktop design system

`src/style.css` defines the shell. A charcoal title strip, horizontal tabs and a fixed status strip surround a flexible workspace. Each tab owns the left explorer, center document and right inspector. Drag a divider to adjust widths; double-click to reset. Inspectors scroll separately so confirmation actions stay reachable.

* Inter Variable at 12.5 px, tabular numbers and monospace technical fields. Default control height 30 px; 4 px spacing rhythm, thin neutral borders, small radii. Use native form behavior, descriptive tooltips, keyboard focus and textual status.
* Workspace `#101010`, separators `#363636`, inputs `#292929`, foreground `#E5E5E5`, default accent `#55D94A`. Accent marks activity and actions. Amber identifies simulation; errors include text. Color gradients belong to lighting, material shading and color selection.
* Use `src/controls.tsx` for actions, sliders, toggles, dialogs, color input and context menus. Keep UI edits reversible; preview state and physical writes are different operations.
* `src/hardware/geometry.ts` defines addressable points independently of `Hardware.tsx`'s SVG paths. Multiple visual surfaces may point at the same channel. Draw generic hardware only as an illustration. Never assign an unconfirmed key position to a reported LED.

See [reference review](design-references/README.md) and [native captures](screenshots).
