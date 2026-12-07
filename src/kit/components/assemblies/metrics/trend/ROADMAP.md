# LwMetricsTrendChart — roadmap

**Scope:** this unit only — vertical bar / stacked-bar host, series API, per-segment
tooltips, PF legend, a11y table.  
**Not here:** product data or hooks, category-window logic, drawer or page
composition, stack/donut charts, family inventory.  
**Prerequisite:** this file + [`README.md`](./README.md) before unit `*.tsx`.

**Family:** [`../ROADMAP.md`](../ROADMAP.md)

---

## Job

Configurable **time-series bar** metrics surface. Pages pass `categories` (oldest
first) and `series`; kit owns the PF `Chart` + `ChartStack` + `ChartBar` harness.

**Host:** PatternFly Charts Victory `Chart` / `ChartStack` / `ChartBar`, following
the PF "Monthly data with responsive container" `ChartStack` example (per-bar
`ChartTooltip`, built-in `legendData` / `legendPosition`).

**Convention:** [PF Resize Observer](https://www.patternfly.org/components/charts/resize-observer#responsive-bullet-chart-with-wrapping-legend)
— cited from the family roadmap, not redefined here. Call site measures width;
unit renders at the given `width` / `height`.

---

## Proposed API

```tsx
<LwMetricsTrendChart
  categories={['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']}
  series={[
    { id: 'yours', label: 'Yours', data: [1, 2, 2, 3, 4, 5], fill: '…' },
    { id: 'others', label: 'Others', data: [8, 9, 12, 15, 20, 31], fill: '…' },
  ]}
  width={width}
  height={225}
  a11yTable={{ caption: '… by month' }}
  containerRef={containerRef}
/>
```

| Prop               | Role                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------ |
| `categories`       | X labels (e.g. months), oldest first                                                 |
| `series`           | 1..N layers: `id`, `label`, `data: number[]`, `fill`. More than one stacks, in order |
| `width` / `height` | Chart box                                                                            |
| `a11yTable`        | Required. `{ caption }`; the unit builds the table from `categories` + `series`      |
| `allowTooltip?`    | Default true                                                                         |
| `containerRef?`    | Web measure host                                                                     |
| `className?`       | Merged onto the host root                                                            |

Decisions:

1. **No default fills.** `fill` is required. Colors are a domain concern (the call
   site maps a domain name to a `lightwellConfig.colors` key); the kit unit does not
   borrow the stepper's `stepIcon` palette.
2. **Tooltip:** PF per-segment `ChartTooltip` (`constrainToVisibleArea`), text
   `<label>: <value>` (the category is on the axis). No custom width measurement, no Victory
   internals (`childName`).
3. **Legend:** PF built-in (`legendData`, bottom), not an HTML list; hidden for a
   single series. The unit owns plot padding so the legend never overlaps the axes.
   Rows wrap with PF `legendAllowWrap`; its `extraHeight` callback grows the chart
   height inside the unit, so call sites pass a base `height` only. PF cannot wrap
   text _within_ one legend item — keep series labels short.
4. **A11y:** the plot is `aria-hidden` and the table is the accessible equivalent,
   matching `LwMetricsStackChart`. Tooltips are pointer-only, same as stack and donut.
5. **No series cap.** `ChartStack` takes N layers; no tuple typing.
6. **Header / "?" popover:** not part of this unit. The call site composes
   `LwTitle` + `LwPopover` above the chart.

---

## Phases

| Phase | Deliverable                                                                      | Done when |
| ----- | -------------------------------------------------------------------------------- | --------- |
| T0    | README + this roadmap; family inventory row; review and consensus                | Docs      |
| T1    | Shell: bars, stacking, tooltips, PF legend, a11y table, barrel types             | Renders   |
| T2    | Unit test (table, `aria-hidden` plot, legend only when stacked, className / ref) | Green     |
| T3    | Harness owns width measurement (opt-in)                                          | Follow-up |

**T3 (not started):** `useContainerWidth` is repeated at every chart call site.
Move it into this unit (and donut's D4) once a second consumer needs it. Until
then call sites pass `width`.

Product wiring (Beacon drawer, hook, month window, CTA) is **not** a phase of this
unit.

---

## Review notes (remove at consensus)

- **Legend dialect.** Donut chose an HTML `<ul>` legend; this unit uses PF's SVG
  legend, and donut's legend is likely being changed or removed. Known
  trade-offs of the SVG legend: no list semantics (covered here by the table and
  the `aria-hidden` plot — donut would need its own route), no text wrapping
  inside an item, px font sizes, and padding reserved by hand.
- **Barrel.** No `*.css` file (nothing earned one) and no value re-export from the
  assemblies barrel: Victory-backed charts are imported from the unit path to keep
  `@patternfly/react-charts/victory` out of non-chart pages. Types only are
  re-exported.
- **Palette.** `fill` is required; the call site's colors are still to be agreed
  with design.
- **Single-series legend.** Hidden because the title already names the series.
