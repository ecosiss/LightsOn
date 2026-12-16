# Desktop design

The primary workflow is device → preview → Apply. The top strip is 48 px high. It holds the title, three navigation buttons, a draggable region, profile selector, global power and window controls. A 220–254 px list anchors device selection. Show one product at a time. Collapse the lower controls into a short row for effects without a color picker. Reserve disclosure rows for advanced channels, diagnostics and permissions.

|Token|Graphite value|
|---|---|
|Workspace / surface / selected surface|`#141414` / `#1C1C1C` / `#242424`|
|Input / divider|`#2B2B2B` / `#333333`|
|Text / secondary|`#F0F0F0` / `#A0A0A0`|
|Selection and action / error|`#B4E870` / `#D95757`|

Inter, 13 px body, tabular technical data, 15–17 px section titles. Use 30–34 px controls and small radii. Accent indicates selection and the primary action. Use CSS variables for the optional system palette. Keep controls keyboard accessible and supply names for icon buttons. Do not animate idle previews.

## Asset provenance

`public/mark.svg`, app icons and all `public/hardware/*.webp` images are original Lights On assets under the repository MIT license. `scripts/artwork.py` draws the studies and grayscale light masks using Pillow and local DejaVu Sans lettering. No manufacturer photography, brand marks or external mockups are packaged. The only product-specific registry entry is `OpenRazer:1532:02b0/en_US`. A keyboard, DIMM and ARGB header have generic category views. Other categories use icons. A category view does not imply a particular physical layout, LED count or per-key control.

Lucide icons and Inter are bundled dependencies; see [third-party notices](../packaging/NOTICE.txt). Record any future third-party image's source URL, creator, license, attribution and matching identifiers before committing it. See the [reference audit](DESIGN_SPEC.md).
