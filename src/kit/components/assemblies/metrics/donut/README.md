# LwMetricsDonutChart

> **Status:** implementing · Unit roadmap: [`ROADMAP.md`](./ROADMAP.md) · Family: [`../ROADMAP.md`](../ROADMAP.md)

## Why it exists

Reusable donut metrics surface for match / utilization summaries. Lens (and
future products) pass series + title; each slice names a `status` and its paint comes
from the status registry (`components.config.ts`).

## What it can do

| Capability              | Notes                                                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Series                  | `LwMetricsDatum[]` (`{ status, label?, value }`, family type in `../metrics-datum.ts`) — name from the registry                                                               |
| Center title / subtitle | Placed by the kit in the innermost hole: shrinks to fit (never above the base size), centered as a block                                                                      |
| Slice paint             | `data[].status` → the status registry's `paint`                                                                                                                               |
| Tooltips                | `${name}: ${value} ${unit}`, the same text as the legend rows                                                                                                                 |
| Units                   | `unit` (chart) and `ring.unit`: a word, or `{ one, other }` for singular / plural; rings inherit the chart's                                                                  |
| Legend                  | Optional HTML list from `data` + status paint (`showLegend`)                                                                                                                  |
| Legend placement        | `legendPosition`: `right`, `bottom`, or `responsive`                                                                                                                          |
| Nested inner ring       | Optional `innerRing` — a ring inside the main one; hosts the center title                                                                                                     |
| Nested outer ring       | Optional `outerRing` — a slim ring outside the main one                                                                                                                       |
| Sizing                  | Fixed `width` / `height`, or omit `width`: the host fills its container, the kit measures it, and the plot draws centered up to 320px. The container needs a width of its own |
| Static surface          | `isStatic` — PDF / print: no tooltips, no measuring, compact center title                                                                                                     |
| Deprecated input        | `{ x, y }[]` + `colorScale` (+ `getLabel`) — Beacon only, until it moves to status                                                                                            |

### Concentric ring layout

Up to three rings share one center/SVG, ordered outside-in: `outerRing`, `data`, `innerRing`.
Rings are bands separated by `NESTED_RING_GAP` px and can differ in thickness: when an `outerRing`
is present it is slim (`OUTER_RING_THICKNESS_RATIO`) and the main ring widens
(`MAIN_RING_THICKNESS_RATIO_WITH_OUTER`) so it doesn't look dominated, while the inner ring keeps
its two-ring position; otherwise rings use `RING_THICKNESS_RATIO`. The center title/subtitle live on
the innermost present ring. With no `outerRing` the main ring stays the outermost band.

A ring (`LwMetricsDonutRing`) is `{ data, under?, ariaDesc? }`, with the same datum as the main
ring. Set `under` to a main slice's `status` (or label) and the ring sits beneath that slice only:
the kit scales the ring's slices to fill that arc and fills the rest of the circle with invisible,
tooltip-free gaps. Call sites pass only the real slices. Ring tooltips show each slice's own
`value`, not the scaled one. A ring with no total, or under an empty slice, is not drawn.

Because the datum is the `LwMetricsCount` shape, a card's `items` and a donut's `data` can be the
same array (Lens: match counts → card + main ring; partial levels → card + inner ring).

### Sizing

Pass `width` (and optionally `height`) for a fixed box. Omit `width` and the kit measures
its own host with the PF resize observer and fills it; `height` then follows
`aspectRatio` (width ÷ height). Call sites never measure.

### Static surface

`isStatic` renders for a static document (the PDF export): tooltips and slice labels off,
no measuring, a fixed plot box, and a compact center title with resolved token values.
Static documents do not load kit CSS, so slice paint resolves to each status token's raw
value.

Call sites own series builders. Kit does not own product slice catalogs.

## Related

- Stack: [`../stack/README.md`](../stack/README.md)
- Extract: [`../examples/lens-coverage-layout-extract.md`](../examples/lens-coverage-layout-extract.md)
