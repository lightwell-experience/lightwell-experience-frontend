# PatternFly gaps

Lightwell kit fills that close gaps in PatternFly React / CSS until upstream
ships them. Prefer removing a fill when PF adds the equivalent.

| Gap                            | PF today                                                                                                                                                                        | Kit fill                                                                                                                                                                    | Remove when                                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MenuToggle `size="lg"`         | `size?: 'default' \| 'sm'` only. Button has `'lg'` → `pf-m-display-lg`.                                                                                                         | `LwMenu` `toggleProps.size: 'lg'` applies `pf-m-display-lg` on MenuToggle; padding + bold weight in `menu.css` (Button size mechanism; accent color remaps omitted).        | PF MenuToggle accepts `size="lg"` and ships matching CSS.                                                                                                                            |
| ProgressStepper `isHorizontal` | CSS ships `pf-m-horizontal`; React only has `isVertical`. Default layout is vertical below md (`48rem`).                                                                        | `LwMetricsStepper` owned `isHorizontal` applies `pf-m-horizontal` (config default `true`).                                                                                  | PF ProgressStepper accepts `isHorizontal` (or always-horizontal API).                                                                                                                |
| Drawer `isViewport` (CSS)      | The console shell serves PF CSS 6.6.x; `.pf-m-viewport` first ships in 6.7.0 (the only Drawer rules 6.7.0 added). The JS adds the class, so the drawer falls back to page flow. | `LwDrawer` `drawer.css`: PF 6.7.0's two `.pf-m-viewport` rules, verbatim, inside `:where()` so PF's own rules win once present. No TS change (`isViewport` passes through). | The shell's `pf-v6.css` contains `.pf-v6-c-drawer.pf-m-viewport`. Check: `curl -s https://console.stage.redhat.com/apps/chrome/js/pf/pf-v6.css \| grep -c pf-m-viewport` (and prod). |

## Conventions

- Track every intentional PF gap fill here when it lands in the kit.
- Prefer PF-identical class names (`pf-m-display-lg`) when mirroring an existing PF modifier on a sibling component.
- Do not invent renamed twins (`toggleSize`) — pass PF tokens through passthrough bags (`toggleProps`).
- Kit CSS for gap fills lives co-located on the owning `Lw*` unit.
