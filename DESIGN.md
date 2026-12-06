# CasaTransit design direction

## First task

Find a Casablanca bus line, choose its direction, locate an upcoming stop, and explain the source of its arrival estimate. The first usable flow is **Lignes → Fiche de ligne**. The previous fixture demo is a reference for interactions only. This direction is a working decision for the first review.

## Screen structure

- **Lignes** uses a searchable directory with line number, destination or termini where available, and a clear indicator for lines with replay coverage. Its scope is the verified feed that we actually import.
- **Fiche de ligne** gives route and direction first. A geographic map with verified geometry shares selection with an ordered stop list. Place the replay controls next to the movement they control.
- The stop detail displays the expected arrival, reference time, and source. Use clear states for scheduled, historical, model forecast, and unavailable. Keep the simulated context visible when playing a SUMO archive.
- On smaller screens, put direction and stop list ahead of the map. Keyboard users can reach the same controls and details from the list.

## Visual direction

Use a transit information system as the reference. Line numbers and destination names carry the hierarchy. Use graphite text on warm white, with transit yellow for selection and actions. Give route colors a readable text or shape cue. Use tabular digits for times. Give the map and stop diagram the space they need.

## Review criteria

| Cut | Use in CasaTransit |
| --- | --- |
| Identical rounded cards, nested panels, and large KPI tiles | Directory rows and a single route workspace organized around the operator's task |
| Decorative eyebrow labels, redundant pills, numbered sections and glow effects | Plain headings and labels only where they carry navigation, status, or data provenance |
| Gradient text, glass panels, accent stripes and low-contrast captions | Solid surfaces, readable typography and a visible focus or selection state |
| Synthetic map detail, moving dots without valid positions, and impressive-looking ETA values | Verified geometry, replay controls tied to observations and source-labelled arrivals |
| Generic AI sparkle, chatbot or analytics widgets | The next-stop prediction in context, with a timestamp and an unavailable state |

Review at desktop and mobile widths. Follow the complete task with a keyboard. Check that changing direction updates stops, map, and estimates together, and that replay can pause or seek without stale positions. Review the actual render before accepting any visual pass.

Research references: [Impeccable craft floor](https://github.com/pbakaus/impeccable/blob/2c8eadfe116fd49e53ac8bc7e0b90495758335e5/.agents/skills/impeccable/reference/craft-floor.md) and [Nielsen Norman Group, State of UX in 2026](https://www.nngroup.com/articles/state-of-ux-2026/).
