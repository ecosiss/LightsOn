# Desktop design

The primary workflow is device → preview → Apply. The top strip is 48 px high. It holds the title, three navigation buttons, a draggable region, profile selector, global power and window controls. A 220–254 px list anchors device selection. Show motherboard channels beside the preview when Static supports individual zones and Sync All is off. Collapse the lower controls into a short row for effects without a color picker. Reserve disclosure rows for other advanced channels, diagnostics and permissions.

|Token|Graphite value|
|---|---|
|Workspace / surface / selected surface|`#141414` / `#1C1C1C` / `#242424`|
|Input / divider|`#2B2B2B` / `#333333`|
|Text / secondary|`#F0F0F0` / `#A0A0A0`|
|Selection and action / error|`#90BBF3` / `#D95757`|

Inter, 13 px body, tabular technical data, 15–17 px section titles. Use 30–34 px controls and small radii. Accent indicates selection and the primary action. Use CSS variables for the optional system palette. Keep controls keyboard accessible and supply names for icon buttons. Do not animate idle previews.

## Asset provenance

`public/mark.svg`, app icons and all `public/hardware/*.webp` images are original Lights On assets under the repository MIT license. `scripts/artwork.py` draws keyboard and memory artwork with Pillow and local DejaVu Sans lettering. The only product-specific registry entry is `OpenRazer:1532:02b0/en_US`. Other keyboards, DIMMs, motherboards and fans use category views. These illustrate a device type, not a particular physical layout, LED count or control capability.

Blender 5 and Pillow can regenerate the motherboard and fan artwork. Run from the repository root:

```sh
renders=$(mktemp -d)
blender -b --factory-startup --python-exit-code 1 -P scripts/models.py -- "$renders"
python scripts/model-images.py "$renders"
```

The temporary directory holds editable `.blend` files and pairs of unlit and illuminated PNGs. Only the small WebP renders, masks and thumbnails ship with the app. Lighting uses fan artwork for a zone explicitly named as a fan. Cooling uses the unlit render for an active fan signal or a named case fan channel, independently of lighting.

## README photographs

The banner in `docs/images/lights-on.webp` combines two cropped Wikimedia Commons photographs with the Lights On logo. Both photographers dedicated their work to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/):

- [RGB computer cooling system with LED lighting](https://commons.wikimedia.org/wiki/File:RGB_computer_cooling_system_with_LED_lighting.jpg) by SankalpSasnur.
- [Logitech G PRO TKL gaming keyboard, US layout](https://commons.wikimedia.org/wiki/File:Logitech_G_PRO_TKL_gaming_keyboard_-_English_%28United_States%29_layout.jpg) by AzureSaturn.

The other images in `docs/images/` are screenshots of Lights On. The banner photos are documentation only and do not indicate product compatibility.

Lucide icons and Inter are bundled dependencies; see [third-party notices](../packaging/NOTICE.txt). Record any future third-party image's source URL, creator, license, attribution and matching identifiers before committing it. See the [reference audit](DESIGN_SPEC.md).
