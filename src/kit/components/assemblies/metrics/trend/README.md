# LwMetricsTrendChart

> **Status:** T1–T2 done; T3 follow-up · Unit roadmap: [`ROADMAP.md`](./ROADMAP.md) · Family: [`../ROADMAP.md`](../ROADMAP.md)

## Why it exists

Reusable **over-time** metrics surface: one or more series of vertical bars per
category (usually months), stacked when there is more than one series. Any product
that needs a monthly count trend can configure it; call sites pass categories,
series, and fills.

Call sites own the data, the category window, all copy (titles, help popovers,
series labels, tooltip wording), the fills, and width measurement. Kit owns the PF
chart host, axes, per-segment tooltips, the legend, and the screen-reader table.

## Why not `LwMetricsStackChart`

Decision: extending stack was rejected. `LwMetricsStackChart` is
horizontal, takes per-datum fills, and hardcodes Lens-shaped strings (the
`'Packages'` axis label and `"… packages"` tooltip text). Bending it to also be a
vertical, product-agnostic time series would give one assembly two jobs. This unit
is a sibling, not a fork.

## What it can do

| Capability      | Notes                                                                                |
| --------------- | ------------------------------------------------------------------------------------ |
| Single series   | One bar per category                                                                 |
| Stacked series  | More than one series stacks in order; the first is the bottom layer                  |
| Tooltips        | Per segment: `<series label>: <value>` (PF `ChartTooltip`; the month is on the axis) |
| Legend          | PF built-in legend, shown only when there is more than one series                    |
| Fills           | Per-series `fill`, required — the call site maps domain → palette                    |
| A11y table      | Required screen-reader table; the plot itself is `aria-hidden`                       |
| Responsive host | `width` supplied by the call site (PF Resize Observer); optional `containerRef`      |

## What it does not do

- Render a title or "?" help popover — the call site composes `LwTitle` +
  `LwPopover` above the chart.
- Fetch data, build the category window, or own any copy.
- Pick colors. There are no default fills.
- A combined month tooltip or a "total" line (deferred; per-segment tooltips only).
- Horizontal orientation, time-window chooser.
- Replace or modify `LwMetricsStackChart`.

## Related

- Stack: [`../stack/README.md`](../stack/README.md)
- Donut: [`../donut/README.md`](../donut/README.md)
