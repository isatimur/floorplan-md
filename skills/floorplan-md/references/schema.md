# Plan format

A plan is one YAML file. JSON works too. The JSON Schema is in [../schema.json](../schema.json). The engine checks more than the schema can: rooms that overlap, doors off a wall, and outlines that do not close.

## The page

| Field | Required | What it holds |
| --- | --- | --- |
| `title` | yes | The name of the home. Up to 120 characters. |
| `rooms` or `plans` | yes, one of them | The rooms of a one-floor plan, or a list of floors. |
| `subtitle` | no | A line under the title. |
| `units` | no | `m` (default) or `ft`. Every length in the file uses it. |
| `scale` | no | `auto` (default), or `1:50`. Metric: 1:20, 25, 50, 75, 100, 125, 150, 200, 250, 500. Feet: 1:16, 24, 32, 48, 96, 192 (3/4" to 1/16" per foot). |
| `paper` | no | `a4` (default), `a3` or `letter`. |
| `orientation` | no | `auto` (default), `landscape` or `portrait`. |
| `theme` | no | `estate` (default), `blueprint`, `sketch`, `mono` or `nordic`. See [themes.md](themes.md). |
| `north` | no | Degrees clockwise from the top of the sheet to north. Default 0. |
| `walls` | no | `{ outer: 0.25, inner: 0.1 }`: wall thickness in the file's units. Default 0.2 m and 0.1 m. |
| `drawn_by`, `date`, `revision` | no | Shown in the title block. The engine never fills in a date. |
| `lang` | no | Language tag. `ar`, `he`, `fa` and `ur` set the page right to left. |
| `$schema` | no | Lets editors check the file. |

Any other field is an error.

## Where things go

- x runs to the right and y runs down the page. (0, 0) is the top-left corner. Lengths are in `units`.
- A room's `rect: [x, y, width, depth]` gives its top-left corner and its size, **measured to the middle of its walls**. Rooms that share a wall share an edge: if the kitchen ends at x = 5, the hall starts at x = 5.
- The engine draws thick outside walls and thin inside walls, and computes each room's area **inside the walls**.
- All the plans of a file share one paper, one turn and one scale, so floors line up when printed.

## Rooms

| Field | What it holds |
| --- | --- |
| `name` | Required. Up to 60 characters. |
| `rect` | `[x, y, width, depth]`. Use this or `points`. |
| `points` | Corners as `[[x, y], ...]` for any other shape, in order around the room. The outline closes by itself. Walls are numbered from 1: wall 1 runs from point 1 to point 2. |
| `kind` | `living`, `bedroom`, `kitchen`, `dining`, `bath`, `hall`, `office`, `storage`, `outdoor`, `public` or `other`. Sets the floor tint. Left out, it is guessed from the name. |
| `walls` | `false` for a terrace or garden with no walls. |
| `show_area` | `false` to hide the area and size under the name. |
| `label_at` | `[x, y]`: where the label goes. The engine otherwise looks for a clear spot. |
| `doors`, `windows`, `furniture` | Lists. See below. |

A check the engine runs: two rooms may touch, but not share floor. It also refuses a polygon that crosses itself, has no area, or almost closes: the last point 1 to 5 cm from the first.

## Doors and windows

Give each one a place on a wall of the room it belongs to.

| Field | What it holds |
| --- | --- |
| `wall` | For a rectangle: `north`, `east`, `south` or `west`. For a polygon: the wall number. |
| `at` | The distance along the wall to the near edge: from the west end of a north or south wall, from the north end of an east or west wall. Or `center`. |
| `pos` | Instead of `wall` and `at`: `[x, y]`, the centre of the opening. It must be on a wall of the room, within 0.3 m. |
| `width` | Default 0.9 m for a door, 1.2 m for a window. |
| `type` | Doors only: `single` (default), `double`, `sliding` or `opening` (a gap with no door). |
| `swing` | Doors only: `in` (default) swings into this room, `out` into the next one. |
| `hinge` | Doors only: `start` (default) or `end`: the hinge is at the west or north end, or the other end. |

A door between two rooms belongs to either of them. The engine cuts both walls. A window on a wall shared with another room is a warning.

## Furniture

```yaml
furniture:
  - { type: bed-double, at: [0.5, 0.1] }
  - { type: table-round, at: [3, 2], size: [1.1, 1.1], chairs: 4 }
  - { type: chair, at: [1, 1], size: [0.5, 0.5], repeat: [6, 4], gap: [0.2, 0.6] }
  - { type: wardrobe, at: [0.1, 2.5], rotate: 270 }
```

| Field | What it holds |
| --- | --- |
| `type` | Required. One of the types below. |
| `at` | Required. `[x, y]`: the top-left corner of the item **as it lies on the plan**, measured from the room's top-left corner. |
| `size` | `[width, depth]`. Each type has a usual size. |
| `rotate` | Degrees clockwise. 0 puts the back of the item to the north, 90 to the east, 180 to the south, 270 to the west. A quarter turn swaps width and depth before `at` is applied. |
| `label` | Short text drawn on the item, such as `T4` or `Stage`. |
| `chairs` | Chairs around `table-rect`, `table-round`, `desk` or `bar`. |
| `repeat` | `[columns, rows]`: copy the item into a grid. |
| `gap` | The space between copies: one number or `[across, down]`. |
| `direction` | Stairs only: `up` or `down`. |

Types and their usual sizes (width × depth, in metres): `bed-single` 0.9 × 2.0, `bed-double` 1.6 × 2.0, `bed-king` 1.8 × 2.0, `cot` 0.65 × 1.2, `sofa` 2.0 × 0.9, `loveseat` 1.5 × 0.9, `armchair` 0.85 × 0.85, `coffee-table` 1.0 × 0.55, `table-rect` 1.6 × 0.9, `table-round` 1.0, `chair` 0.45, `desk` 1.4 × 0.7, `wardrobe` 1.8 × 0.6, `bookcase` 1.0 × 0.3, `tv-unit` 1.4 × 0.4, `piano` 1.5 × 0.6, `counter` 2.0 × 0.6, `island` 1.8 × 0.9, `bar` 3.0 × 0.7, `sink` 0.8 × 0.5, `hob` 0.6, `fridge` 0.65, `washer` 0.6, `bath` 1.7 × 0.75, `shower` 0.9, `toilet` 0.4 × 0.7, `basin` 0.55 × 0.45, `stairs` 1.0 × 2.8, `plant` 0.45, `rug` 2.0 × 1.4, `stage` 4.0 × 2.0.

In a feet file the usual sizes still apply in metres; give `size` in feet when you want a size of your own.

Furniture sticking out of its room is a warning. Rugs are drawn first, under everything else.

## Several floors

```yaml
title: Tern Cottage
plans:
  - name: Ground floor
    rooms: [ ... ]
  - name: First floor
    rooms: [ ... ]
```

Each plan is one sheet. The plan's `name` heads the sheet. Rooms on different floors never clash.

## Example

```yaml
title: Studio flat, 4B Wren Court
units: m
theme: estate
rooms:
  - name: Living and sleeping
    rect: [0, 0, 5, 5]
    windows:
      - { wall: north, at: 1.0, width: 1.4 }
    doors:
      - { wall: east, at: 2.0, width: 0.9, swing: out }
    furniture:
      - { type: bed-double, at: [0.5, 0.1] }
      - { type: sofa, at: [2.3, 2.5] }
  - name: Kitchen
    rect: [5, 0, 3, 2.5]
```

More in [../../../examples/](../../../examples/): a studio flat, a three-bedroom house, a café, a community hall in feet, and a two-floor cottage.
