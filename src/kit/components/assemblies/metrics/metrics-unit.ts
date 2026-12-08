/**
 * A count's unit in metrics text (tooltips, legend rows). A single word is used for every
 * count; `{ one, other }` picks the singular for a count of 1 (`1 package`, `2 packages`).
 */
export type LwMetricsUnit = string | { one: string; other: string };

const pluralRules = new Intl.PluralRules('en-US');

/** `value` with its unit: `60 packages`, `1 package`; the bare number without a unit. */
export const formatMetricsCount = (value: number, unit?: LwMetricsUnit): string => {
  if (unit == null) return String(value);
  const word =
    typeof unit === 'string' ? unit : pluralRules.select(value) === 'one' ? unit.one : unit.other;
  return `${value} ${word}`;
};
