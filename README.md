# floorplan-md

[![CI](https://github.com/isatimur/floorplan-md/actions/workflows/ci.yml/badge.svg)](https://github.com/isatimur/floorplan-md/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/isatimur/floorplan-md)](https://github.com/isatimur/floorplan-md/releases)
[![Website](https://img.shields.io/badge/site-isatimur.github.io-17181b)](https://isatimur.github.io/floorplan-md/)

Describe rooms in a short text file and get a clean, scaled floor plan.

![A 14-second demo: someone asks an agent for a small two-bedroom flat with an open kitchen and a balcony, the agent writes plan.yaml, and the engine draws a 1:75 plan with a title block](site/demo/demo.gif)

A real run, not a mock-up: one sentence in, the agent writes the room file, the engine draws the plan to scale. [Watch the MP4](site/demo/demo.mp4).

![A fictional studio flat as a floor plan in the estate theme: tinted rooms, charcoal walls, door swings, furniture, dimensions and a navy title block](site/shots/estate.jpg)

floorplan-md is an agent skill for Claude Code, Cursor, Codex and other coding agents, with a zero-dependency Node CLI. Website: https://isatimur.github.io/floorplan-md/

**It is an illustration, not a survey.** Use it for ideas, layouts and sketches. Every sheet says so. Do not use it to build, buy, let or insure a property.

## What it does

- Reads rooms, doors, windows and furniture from a short YAML file. Rooms are rectangles or polygons, in metres or feet.
- Draws an architectural plan: wall thickness, door swings, window marks, furniture symbols, room names with areas, overall dimension lines, a scale bar, a north arrow and a title block.
- Fits the plan to A4, A3 or US Letter at a standard scale (1:50, 1:100 and so on) and states the scale on the sheet.
- Checks the plan first: rooms that overlap, doors that are not on a wall, outlines that do not close.
- Ships five themes, each with its own type and linework. Several floors become several sheets at one scale.
- Escapes all user text, and sets right-to-left pages for Arabic, Hebrew, Persian and Urdu.
- Runs on Node 20 or newer with no dependencies. Playwright is optional, for PDF export.

## Install

Claude Code:

```text
/plugin marketplace add isatimur/floorplan-md
/plugin install floorplan-md@floorplan-md
```

Cursor, Codex and other agents ([skills.sh](https://skills.sh)):

```bash
npx skills add isatimur/floorplan-md
```

Command line (Node 20 or newer):

```bash
npx github:isatimur/floorplan-md render plan.yaml --out plan.html
```

## Ask your agent

> Draw a floor plan of my studio flat: a 5 by 5 metre main room, a 3 by 2.5 kitchen beside it, a bathroom, and a balcony off the main room.

The skill will:

1. Ask for the sizes and doors it does not have yet.
2. Write a small YAML file next to your notes.
3. Validate it and fix every problem it finds.
4. Show your plan in three themes, so you can pick one.
5. Render the sheet and open it for you to print.

The skill never invents measurements.

## A plan file

```yaml
title: Studio flat, 4B Wren Court
units: m
rooms:
  - name: Living and sleeping
    rect: [0, 0, 5, 5]              # x, y, width, depth
    windows:
      - { wall: north, at: 1.0, width: 1.4 }
    doors:
      - { wall: east, at: 2.0, width: 0.9, swing: out }
    furniture:
      - { type: bed-double, at: [0.5, 0.1] }
  - name: Kitchen
    rect: [5, 0, 3, 2.5]
```

## Themes

| | |
| --- | --- |
| ![Blueprint theme: white linework on blue with a grid](site/shots/blueprint.jpg) **blueprint**: cyanotype blue, grid, hatched walls | ![Estate theme: tinted rooms and a navy title band](site/shots/estate.jpg) **estate**: clean agent brochure |
| ![Sketch theme: pencil lines and marker washes on graph paper](site/shots/sketch.jpg) **sketch**: pencil on graph paper | ![Mono theme: black on white with solid walls and crop marks](site/shots/mono.jpg) **mono**: monochrome architect |
| ![Nordic theme: oak floors, sage rooms and pine walls](site/shots/nordic.jpg) **nordic**: warm Scandinavian | |

More in [skills/floorplan-md/references/themes.md](skills/floorplan-md/references/themes.md).

## Use the CLI

From a clone, run `node cli/floorplan-md.mjs <command>`.

```text
floorplan-md validate <plan.yaml>
floorplan-md render   <plan.yaml> [--theme blueprint|estate|sketch|mono|nordic] [--paper a4|a3|letter] [--orientation auto|landscape|portrait] [--scale auto|1:50] [--out plan.html]
floorplan-md preview  <plan.yaml> [--themes a,b,c] [--out previews.html]
floorplan-md pdf      <plan.html> [--out plan.pdf]    # only when Playwright is installed
floorplan-md themes
```

The format is in [skills/floorplan-md/references/schema.md](skills/floorplan-md/references/schema.md) and [schema/floorplan-md.schema.json](schema/floorplan-md.schema.json). The five examples in [examples/](examples/) are fictional: a studio flat, a three-bedroom house, a café, a community hall in feet, and a two-floor cottage.

## Develop

```bash
npm test             # engine, YAML, XSS, CLI and repo tests (node --test, no dependencies)
npm run check        # manifests, versions, layout, site links, npm pack contents
npm run print-check  # every example x theme x paper prints one sheet per plan (needs Playwright)
npm run site         # rebuild site/examples, site/shots and the sitemap (needs Playwright)
npm run og           # rebuild og.png, the favicons and the plugin icon (needs Playwright)
npm run shots        # screenshot the site at 1440, 768 and 390 px (needs Playwright)
```

Set `PLAYWRIGHT_PATH` if Playwright is installed where Node cannot find it. See [CONTRIBUTING.md](CONTRIBUTING.md).

## More agent skills

[presentation-md](https://github.com/isatimur/presentation-md) (slide decks), [menu-md](https://github.com/isatimur/menu-md) (menus), [invoice-md](https://github.com/isatimur/invoice-md) (invoices) and [certificate-md](https://github.com/isatimur/certificate-md) (certificates).

## License

MIT. See [LICENSE](LICENSE). Report security problems in private, as [SECURITY.md](SECURITY.md) explains.
