# LwMetricsDonutChart — roadmap

**Scope:** this unit only — PF `ChartDonut` host, series API, colors, tooltips,
HTML legend, web container ref.  
**Not here:** Lens report types, coverage copy, stack chart, family inventory,
product slice catalogs (Beacon On Hold / In Pipeline, etc.).  
**Prerequisite:** this file + [`README.md`](./README.md) before unit `*.tsx`.

**Family:** [`../ROADMAP.md`](../ROADMAP.md) · Extract plan:
[`../examples/lens-coverage-layout-extract.md`](../examples/lens-coverage-layout-extract.md)

---

## Job

Configurable **donut / utilization** metrics surface. Pages pass series + labels;
kit owns PF chart harness and default match-status color scale.

**Host:** PatternFly Charts `ChartDonut` (Victory) inside the unit's `div` host. The host
carries the legend layout and is the measured box.

**Convention:** [PF Resize Observer](https://www.patternfly.org/components/charts/resize-observer#responsive-bullet-chart-with-wrapping-legend)
— the unit measures its host (`useLwContainerWidth`) when `width` is omitted.

---

## Proposed API

```tsx
<LwMetricsDonutChart
  data={[
    { x: 'Exact match', y: 60 },
    { x: 'Partial match', y: 15 },
    { x: 'No match', y: 25 },
  ]}
  title='75%'
  subTitle='packages matched'
/>
```

| Prop                  | Role                                                  |
| --------------------- | ----------------------------------------------------- |
| `data`                | `{ x, y }[]` slices                                   |
| `width?`              | Fixed width. Omit to measure the host                 |
| `height?`             | Fixed height. Default `width / aspectRatio`           |
| `aspectRatio?`        | Width ÷ height when `height` is omitted (default 8/7) |
| `isStatic?`           | PDF / print surface (see below)                       |
| `title` / `subTitle?` | Center labels                                         |
| `colorScale?`         | Default: match-status exact → partial → none          |
| `allowTooltip?`       | Default true                                          |
| `getLabel?`           | Tooltip label fn                                      |
| `showLegend?`         | HTML legend built from `data` + `colorScale`          |
| `legendPosition?`     | `'right'` (default) \| `'bottom'` \| `'responsive'`   |
| `formatLegendLabel?`  | Row text override; default `${x}: ${y}`               |
| `legendAriaLabel?`    | Legend list name; defaults to `${ariaDesc} legend`    |
| `innerRing?`          | Ring inside the main one (`LwMetricsDonutRing`)       |
| `outerRing?`          | Slim ring outside the main one (`LwMetricsDonutRing`) |
| `ariaDesc?`           | A11y                                                  |

**Nested rings:** up to three concentric `ChartDonut`s share one center/SVG, ordered
outside-in: `outerRing`, `data`, `innerRing`. Each is a band separated by `NESTED_RING_GAP` px,
computed by `getBandRadii(…, ratios, index)` from the outermost in. Band thickness is per-ring:
with an `outerRing` present it is slim (`OUTER_RING_THICKNESS_RATIO`) and the main ring widens
(`MAIN_RING_THICKNESS_RATIO_WITH_OUTER`), keeping the inner ring at its two-ring position; otherwise
`RING_THICKNESS_RATIO`. The center `title`/`subTitle` live on the innermost present ring.
`buildRingSeries` owns alignment: for a ring with `under`, it scales the ring's slices to that main
slice's arc and bookends them with transparent gap slices (internal keys, no tooltips). Every ring
uses `padAngle={0}` and the main ring's order, so the arcs line up.

### Legend

The legend is an HTML `<ul>` rendered **inside the existing host** (no extra wrapper),
not PF's SVG legend. Rows come from the same `data` / `colorScale` the ring uses, so
there is no second series to keep in sync. A semantic list reads and reflows better
than SVG text, and the unit CSS owns layout (plain CSS, no `Flex` / `FlexItem`).

| `legendPosition` | Layout                                                         |
| ---------------- | -------------------------------------------------------------- |
| `right`          | Legend beside the ring                                         |
| `bottom`         | Legend under the ring                                          |
| `responsive`     | Beside the ring while it fits; wraps under it when it does not |

`responsive` is `flex-wrap`, not a media or container query. It follows the host's real
width, so it needs no breakpoint and no knowledge of where the donut is placed. A
container query was tried and rejected: an element cannot be restyled by its own
container query, and an inline-size container collapses a shrink-wrapped parent to its
minimum width, so it would never leave the "under the ring" layout in a card that sizes
itself from its content.

### Static surface (`isStatic`)

For documents rendered outside the app (the Lens PDF export). Tooltips and slice labels
are off, nothing is measured, the plot gets a fixed box (no responsive container
collapsing inside a flex row), and the center title uses a compact size with resolved
token values. Kit CSS and `html.lightwell-v1-theme` are absent in that renderer, so the
call site passes a `colorScale` of PF token vars; `--lw-color--*` would not resolve.

Legend and tooltips both show the same text. Pass one formatter to `getLabel` and
`formatLegendLabel` when you override it.

---

## Phases

| Phase | Deliverable                                                            | Done when |
| ----- | ---------------------------------------------------------------------- | --------- |
| D0    | README + this roadmap                                                  | Docs      |
| D1    | Shell + defaults + unit test                                           | Green     |
| D2    | Barrel; Lens CoverageReport compose                                    | Replace   |
| D3    | HTML legend (`showLegend` / `legendPosition` / `formatLegendLabel`)    | Green     |
| D4    | Harness owns width measurement + aspect ratio (opt-in)                 | Green     |
| D5    | `isStatic` surface; Lens PDF on the kit; delete Lens `MatchDonutChart` | Green     |

**Progress:** D0 → D2 in extract pass; D3 for the Beacon status summary; D4 + D5 remove
the last page-local donut (Lens PDF) and page-side measuring.
