# Changelog

All notable changes to this project are listed here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.1] - 2026-12-25

### Documentation

- The README opens with a video of a real run: one sentence, the script the agent writes, and the result.

### Fixed

- Room names keep clear of the walls. A label beside a wall now shrinks to the space on its short side, so a wide font no longer runs into the wall.

## [0.1.0] - 2026-12-05

First release.

### Added

- Agent skill `floorplan-md` for Claude Code, Cursor, Codex and other agents. The skill asks for missing sizes, writes a YAML plan, validates it, shows theme previews and renders the sheet.
- Zero-dependency Node CLI (Node 20 or newer) with the commands `validate`, `render`, `preview`, `pdf` and `themes`.
- A small built-in YAML reader (JSON also works).
- Plans from rectangles and polygons, in metres or feet, with doors (single, double, sliding, opening), windows, and 31 furniture symbols. Tables take chairs; any item can repeat into a grid.
- Architectural output: wall thickness, door swings, window marks, room names with computed areas, overall dimension lines, a scale bar, a north arrow and a title block.
- Fits the plan to A4, A3 or US Letter, in landscape or portrait, at the largest standard scale that fits, and states the scale. Several floors become several sheets at one scale.
- Validation of overlapping rooms, doors off a wall or too wide for it, polygons that do not close or cross themselves, and scales that do not fit the paper.
- Five themes: `blueprint`, `estate`, `sketch`, `mono` and `nordic`.
- Right-to-left pages for Arabic, Hebrew, Persian and Urdu. All user text is escaped.
- Website on GitHub Pages, built from real engine output.

[Unreleased]: https://github.com/isatimur/floorplan-md/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/isatimur/floorplan-md/releases/tag/v0.1.0
