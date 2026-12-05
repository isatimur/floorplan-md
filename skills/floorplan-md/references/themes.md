# Themes

Each theme has its own type, colour and linework, not just a new palette. List them with `node "ENGINE" themes`.

| Theme | Look | Good for |
| --- | --- | --- |
| `estate` | Estate-agent brochure: soft floor tints by room type, charcoal walls, tracked capitals, a navy title band with a serif title. | Homes to rent or sell (as an illustration), family plans, anything that must look clean and friendly. |
| `blueprint` | White linework on cyanotype blue, with a drafting grid, hatched walls, condensed capitals and monospace figures. | Technical layouts, event set-ups, anything that should feel like a drawing. |
| `sketch` | Pencil on graph paper: wobbly lines, marker-yellow washes, shaded walls and handwriting. | Early ideas, renovation brainstorms, a plan that should not look final. |
| `mono` | The modern architect's sheet: black on white, solid walls, hairline furniture, wide capitals, crop marks. | Portfolios, print on a plain printer, cafés and shops. |
| `nordic` | Warm Scandinavian: oak and birch floors, sage bedrooms, pine walls, a mustard accent, rounded type. | Homes, cabins, anything that should feel warm. |

## Pick a theme

- The user named one: use it.
- A clean plan for a home: `estate` or `nordic`.
- A technical or event layout: `blueprint` or `mono`.
- An idea, not a final plan: `sketch`.
- Plain printer, no ink to spare: `mono`.
- Not sure: render the preview and let the user choose. It shows three; ask for others with `--themes`.

## Notes

- `blueprint` is dark. It looks best on screen or on a good printer; for a light sheet use `mono` or `estate`.
- `sketch` wobbles its lines on purpose. Measurements still print true.
- All themes print at true scale: print at 100%, not "fit to page".
