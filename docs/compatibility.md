# Hardware compatibility

## Linux lighting

The [OpenRGB 1.1 device list](https://openrgb.org/data/supported_devices_1.1.csv) informs the historical [Direct capability notes](../compatibility/openrgb.json). Each row records vendor, model, category, Direct-path status, capability and caveat. They do not drive discovery. **Settings → Diagnostics** shows the actual provider and eligible effects for each connected device.

|Status|Evidence required|
|---|---|
|Verified|Documented physical test with exact revision, OS, provider and results.|
|Partial|Documented subset confirmed; limitations listed.|
|Experimental|Plausible provider support, unqualified in Lights On.|
|Unsupported|Required capability unavailable for this path.|
|Unknown|Insufficient evidence, including unlisted devices.|

**OpenRGB.** Requires an SDK server supporting v3 on 127.0.0.1:6742. Static needs a Direct mode with per-LED color, nonempty LEDs and matching zone and color counts. Native Breathing, Rainbow, Wave, Color cycle and Off are filtered by their mode descriptors. The editor hides unavailable speed, color and brightness parameters. Unsupported modes are skipped. Duplicate identities or invalid packets can reject a scan. Configure addressable header lengths in OpenRGB, then refresh. The SDK can report a controller even when nothing is connected downstream.

Apply sends a full frame or a native effect. Selecting one static channel preserves other values from the latest SDK buffer, which can be black. That buffer does not measure light output. Sync All covers all zones of eligible controllers. A controller may retain its last setting after exit. No write acknowledgement or multi-device rollback exists. Avoid competing writers.

**OpenRazer.** Linux user session, `org.razer`, USB ID `1532:02b0` (Huntsman V3 Pro Mini). The adapter checks available daemon methods. Only the matched US layout uses the model-specific image. Multiple devices with daemon synchronization enabled are rejected. OpenRGB Razer entries are excluded while that daemon is running to avoid competing control paths. No broader Razer support is claimed.

These are experimental control paths. Discovery and protocol tests do not certify physical effects.

## Monitoring and cooling

Linux hwmon, DRM and procfs are read-only sources. Sensor names and availability depend on drivers. Do not infer a specific motherboard header from a generic channel index. SATA provides power only. A splitter can duplicate one PWM signal or one ARGB chain and expose one tachometer. A USB controller needs its own supported data interface. The number of channels does not determine the number of fans.

No live hub topology is inferred. No control of fans, pumps, voltage, firmware or clocks. Before accepting writable cooling, require a documented model-specific provider, bounded operating range, autonomous verified hardware recovery, and fault tests described in [architecture](architecture/README.md).

## Testing a new model

Record exact model and revision, kernel, OpenRGB version, modes and zone counts. Check discovery before sending one static test frame. Verify brightness and zone order visually, then reconnect and check detection. Note actual results and limitations, including shared channels. Export Diagnostics instead of sharing raw SDK dumps.
