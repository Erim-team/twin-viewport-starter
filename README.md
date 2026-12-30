# Twin Viewport Starter

[![CI and Pages](https://github.com/erim-team/twin-viewport-starter/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/erim-team/twin-viewport-starter/actions/workflows/ci-pages.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-93edc6)](LICENSE)

Part of [ERIM Team](https://erim-team.github.io) · [Issues](https://github.com/erim-team/twin-viewport-starter/issues) · [Discussions](https://github.com/erim-team/twin-viewport-starter/discussions)

A browser-native industrial digital twin starter by **ERIM Team**. Inspect a procedural centrifugal skid, vary the shaft speed, and watch deterministic synthetic measurements respond to injected faults.

**Synthetic Simulation** — All measurements and health thresholds are simulated. Do not use them for equipment diagnosis.

[Launch the live demo](https://erim-team.github.io/twin-viewport-starter/) · Explore [ERIM Team](https://www.erim-team.com)’s commercial 3D digital twins and PBR material library.

## Screenshots

### Nominal operation

![Overview of the rotary drive skid at 1,800 RPM with nominal telemetry](docs/screenshots/viewport-nominal.png)

### Bearing wear at maximum speed

![Drive skid at 3,600 RPM with an alert, hotter telemetry, and rose sensor beacons](docs/screenshots/viewport-fault.png)

### Shaft misalignment

![Coupling highlighted with live sensor readings and a twice-per-turn vibration component](docs/screenshots/viewport-misalignment.png)

## Features in v0.2.0

- A procedural steel skid with a ribbed motor, flexible coupling, exposed rotor, two instrumented bearings, and a flanged centrifugal pump.
- Nominal, Shaft Imbalance, Bearing Wear, and Shaft Misalignment modes with a 600–3,600 RPM range.
- Orbit, zoom, auto-orbit, solid and wireframe views, plus four animated camera presets.
- Rolling RMS vibration and bearing temperature sparklines, shaft RPM, and health-colored sensor beacons.
- Pause and resume for the rotor, beacon pulse, and telemetry history. Camera controls remain available while paused.
- Keyboard shortcuts: `Space` (play/pause), `H` (hotspots), `O` (auto-orbit), `W` (solid/wireframe), and `1`–`4` (camera presets).

Turn on **Hotspots** to compare RMS velocity (mm/s) and temperature (°C) at the drive motor, coupling, drive-end bearing and pump volute. At 1,800 RPM, shaft misalignment adds a 60 Hz component (twice the shaft frequency). Its RMS contribution is combined in quadrature with the background vibration. The orange coupling marks the affected assembly.

**CSV** and **JSON** download the last 64 synthetic samples at 120 ms intervals, oldest first. Each row retains its mode and RPM. Active settings are recorded separately so changing controls while paused leaves the recorded history intact. Negative times represent simulated history before startup. The second-order velocity column contains instantaneous snapshots. Use the analytical RMS column for comparison because this trend cadence cannot resolve the waveform. Downloads stay in the browser.

## Quickstart

Use Node.js 22.12 or newer and a browser with WebGL.

```sh
npm ci
npm run dev
```

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

## Architecture

- [src/sim/telemetry.ts](src/sim/telemetry.ts) defines deterministic readings, mode profiles, operating bounds, and health thresholds.
- [src/scene/skid.ts](src/scene/skid.ts) constructs the geometry and exposes the moving shaft, bearings, and beacons.
- [src/scene/Viewport.tsx](src/scene/Viewport.tsx) manages rendering, camera transitions, input, and resource cleanup.
- [src/main.tsx](src/main.tsx) runs the telemetry history and renders the operating controls and dashboard.

Vite uses a relative base, so the built `dist/` can be served at a site root or under `/twin-viewport-starter/`. For GitHub Pages, select **GitHub Actions** as the publishing source. The workflow verifies pull requests, then verifies and deploys builds from `main`.

## License

[MIT](LICENSE) · ERIM Team / Jerry Li · [contact@erim-team.com](mailto:contact@erim-team.com)
