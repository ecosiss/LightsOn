# Hardware compatibility

## Linux lighting

The [OpenRGB 1.1 device list](https://openrgb.org/data/supported_devices_1.1.csv) informs the small searchable [model database](../compatibility/openrgb.json). It is advisory. No brand-wide support is inferred. Each row records vendor, model, category, status, Direct capability and caveat. These rows all refer to Linux with the OpenRGB provider; monitoring is unknown and cooling control unsupported. Search **Settings → Compatibility**.

|Status|Evidence required|
|---|---|
|Verified|Documented physical test with exact revision, OS, provider and results.|
|Partial|Documented subset confirmed; limitations listed.|
|Experimental|Plausible provider support, unqualified in Lights On.|
|Unsupported|Required capability unavailable for this path.|
|Unknown|Insufficient evidence, including unlisted devices.|

The runtime checks are independent. The local server must support SDK protocol 3 or higher. A detected controller must advertise Direct with per-LED colors, nonempty LEDs, matching zone and color counts, and unique identity. Invalid or ambiguous descriptors may reject a scan. The live grid follows reported LED order, not verified physical geometry. Some single-zone, controller-specific, segmented or unconfigured headers will be detection-only. Refresh after configuring headers in OpenRGB.

Send frame sends a full LED buffer per eligible device. Uncovered LEDs are black unless another layer supplies color. A device override supersedes its layers. Studio excludes hidden devices; Devices addresses the chosen controller. Direct mode changes may outlast the app. The protocol has no write acknowledgement or multi-controller rollback. Close other writers yourself and restore desired mode in OpenRGB when finished.

## Monitoring and cooling

Linux hwmon, DRM and procfs are read-only sources. Sensor names and availability depend on drivers. Do not infer a specific motherboard header from a generic channel index. A SATA connection only supplies power. Splitters may duplicate one PWM signal or one ARGB chain and expose a single tachometer. The simulator shows three fans sharing one lighting channel and one RPM source; the USB example has two lighting zones. A curve is a simulated duty preference, not a thermal model for the sample data.

No live hub topology is inferred. No control of fans, pumps, voltage, firmware or clocks. Before accepting writable cooling, require a documented model-specific provider, bounded operating range, autonomous verified hardware recovery, and fault tests described in [architecture](architecture/README.md).

## Testing a new model

Record exact model and revision, kernel, OpenRGB version, modes and zone counts. Check discovery before sending one static test frame. Verify brightness and zone order visually, then reconnect and check detection. Note actual results and limitations, including shared channels. Export Diagnostics instead of sharing raw SDK dumps.
