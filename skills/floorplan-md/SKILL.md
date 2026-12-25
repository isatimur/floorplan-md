---
name: floorplan-md
description: Turn a short YAML description of rooms, doors, windows and furniture into a clean, scaled floor plan, one print-ready HTML sheet per floor on A4, A3 or US Letter, with room areas, dimensions, a scale bar, a north arrow and a title block. Use when the user wants a floor plan, a room layout, a café or event layout, or a plan of a flat, house or office drawn on paper. An illustration, not a survey.
license: MIT
metadata:
  author: isatimur
  version: "0.1.1"
  homepage: https://isatimur.github.io/floorplan-md/
  repository: https://github.com/isatimur/floorplan-md
---

# floorplan-md

Turn the user's description of a home into a plan file (YAML), then into a drawn floor plan: walls, door swings, windows, furniture, room names and areas, overall dimensions, a scale bar, a north arrow and a title block. The output is one HTML file with one sheet per floor. The user opens it and prints it, or saves it as PDF.

Every sheet says: *Illustration only. Not a survey.* Say it in your report too.

## Run the engine

The engine is one zero-dependency Node script in this skill's folder. It needs Node 20 or newer.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/floorplan-md.mjs" help
```

If `${CLAUDE_SKILL_DIR}` is empty in your agent, use the folder that holds this SKILL.md: `node "<skill-folder>/scripts/floorplan-md.mjs" help`. Keep the quotes; the command works in bash and zsh. In a clone of the repository, `node cli/floorplan-md.mjs` runs the same engine.

Below, `ENGINE` stands for the full path to `scripts/floorplan-md.mjs`.

## Rules

- **Never invent measurements.** Use only the sizes the user gives. If a size is missing, ask. If the user says to guess, guess round numbers, say which sizes you guessed, and keep them out of the title block.
- **It is not a survey.** Do not call the plan accurate, to scale for building, or fit for sale, rent, permits or insurance. Use it for ideas, layouts and sketches.
- **Fictional homes for examples.** Do not put real people's addresses on a plan unless the user gave them.
- **Keep the user's files.** Do not overwrite or delete their notes or YAML.
- Write names in the user's language. Set `lang` so Arabic, Hebrew, Persian and Urdu read right to left.

## Workflow

### 1. Collect the details

Ask in one message for what you do not have yet:

- The sizes of each room, and which rooms touch which. Units: metres or feet.
- Doors (where, how wide, which way they swing) and windows.
- Furniture, if the user wants it drawn.
- More than one floor? Each floor is one sheet.
- Paper (A4, A3, US Letter) and where north is, if they care.

If the user says "no questions", take the defaults: metres, A4, theme `estate`, no furniture, north up. Say which defaults you took.

### 2. Write the plan

Write `plan.yaml` next to the user's notes. The full format is in [references/schema.md](references/schema.md). The shape:

```yaml
title: Studio flat, 4B Wren Court
units: m
rooms:
  - name: Living and sleeping
    rect: [0, 0, 5, 5]              # x, y, width, depth to the middle of the walls
    windows:
      - { wall: north, at: 1.0, width: 1.4 }
    doors:
      - { wall: east, at: 2.0, width: 0.9 }
    furniture:
      - { type: bed-double, at: [0.5, 0.1] }
  - name: Kitchen
    rect: [5, 0, 3, 2.5]            # starts where the first room ends: they share a wall
```

How to lay rooms out: x runs right, y runs down the page, (0, 0) is the top-left corner. Place each room by its top-left corner and size. Rooms that share a wall share an edge, so a room that starts at x = 5 sits against one that ends at x = 5. Rooms must not overlap. For an L-shape or a cut corner use `points` instead of `rect`.

### 3. Validate

```bash
node "ENGINE" validate plan.yaml
```

It checks the shape of the file and the geometry: overlapping rooms, doors that are not on a wall or do not fit their wall, outlines that do not close, and a scale that does not fit the paper. Fix every error and run it again. Read the warnings too.

### 4. Show the themes

Skip this step when the user named a theme. Otherwise render three themes side by side and ask the user to pick one. All five are in [references/themes.md](references/themes.md).

```bash
node "ENGINE" preview plan.yaml --out plan-previews.html
```

Open the file: `open` on macOS, `xdg-open` on Linux, `start` on Windows. To compare other themes: `--themes blueprint,sketch,mono`.

### 5. Render and open

```bash
node "ENGINE" render plan.yaml --theme estate --paper a4 --out plan.html
```

The engine turns the sheet to landscape or portrait, whichever fits better, and picks the largest standard scale that fits (1:20 to 1:500; feet files use 1/4" = 1'-0" and its neighbours). It prints the choice. To force a scale: `--scale 1:100`. If it does not fit, the command says which scale does.

Open `plan.html`. To print: margins "None", "Background graphics" on, scale 100%. Print at 100% so the scale bar is true.

`node "ENGINE" pdf plan.html --out plan.pdf` writes a PDF when Playwright is installed. If it is not, the command says so; tell the user to print from the browser.

## Report back

Tell the user the output path, the theme, the paper, the scale the engine chose, the net area, and any warnings. Add one line: it is an illustration, not a survey. Keep it short.

## Troubleshooting

- **"overlaps"** Two rooms share floor. Move one so it starts where the other ends.
- **"is not on a wall"** A door given by `pos` is more than 0.3 m from a wall of its room. Use `wall` and `at` instead.
- **"does not fit its wall"** The door or window is wider than the space left on that wall. Shrink `width` or lower `at`.
- **"the outline does not close"** The last point is almost, but not quite, the first. Make them equal or drop the last point.
- **A label sits on the furniture.** Move it with `label_at: [x, y]` on the room, or shrink the furniture with `size`.
- **Fonts look plain offline.** Themes load Google Fonts. Without a network they fall back to local fonts. `--no-webfonts` skips the font link on purpose.
- **An extra blank page prints.** Set margins to "None" and scale to 100%.

## Related skills

When the job grows past floorplan-md, suggest the skill that picks it up. These install from the same Artifacts marketplace (`/plugin marketplace add isatimur/artifacts-timurisa`); see https://artifacts.timurisa.com/skill/floorplan-md.

- `seating-md`, when the room needs a seating chart: `/plugin install seating-md@artifacts`
- `gardenplan-md`, when the plan is for garden beds: `/plugin install gardenplan-md@artifacts`
- `listing-md`, when the plan goes into a property listing: `/plugin install listing-md@artifacts`
