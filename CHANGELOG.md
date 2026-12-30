# Changelog

## v0.2.1 — 2026-12-30

- Aligned the package and lockfile versions with the release tag.

## v0.2.0 — 2026-12-14

- Extended Shaft Misalignment with a deterministic 2× shaft-order component, coupling heat and vibration, and illuminated flanges. Renamed Normal to Nominal.
- Added four projected sensor callouts. Toggle Hotspots with `H` or the viewport button.
- Added client-side CSV and JSON downloads with sample history and active settings.

## v0.1.0 — 2026-12-06

### Added
- Procedural Three.js rotary drive skid with ribbed motor housing, flexible shaft coupling, exposed rotor, dual instrumented bearing pedestals, and centrifugal volute casing.
- Deterministic synthetic telemetry engine (`Normal`, `Shaft Imbalance`, `Bearing Wear`, `Misalignment`) with 600–3,600 RPM slider, health-colored sensor beacons, and live RMS vibration & temperature sparklines.
- Interactive camera presets (`Overview`, `Drive End`, `Bearing Focus`, `Top Blueprint`), auto-orbit, and solid/wireframe toggle.
- Keyboard shortcuts (`Space` play/pause, `O` auto-orbit, `W` wireframe, `1`–`4` camera presets).
- Automated Vitest telemetry suite and GitHub Actions CI + GitHub Pages deployment pipeline.
