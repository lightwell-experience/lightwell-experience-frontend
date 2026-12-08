import type { LwStatusValue } from 'kit/components/components.config';

/**
 * The metrics family's datum: one count with its status. A card's `items`, a donut's
 * `data` and a stack bar's `breakdown` take the same shape, so one array can feed all
 * three. Extra fields (`tooltip`, …) are ignored where a unit doesn't use them.
 */
export type LwMetricsDatum = {
  /** Status (registry in `components.config.ts`): the name and paint. */
  status?: LwStatusValue;
  /** Name. Default: the status's registry label. */
  label?: string;
  value: number;
};
