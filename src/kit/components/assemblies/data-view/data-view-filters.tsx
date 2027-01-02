import { useId, type ReactNode } from 'react';
import { FormGroup } from '@patternfly/react-core';

import { LwButton } from '../../primitives/button/button';
import { LwCheckbox } from '../../primitives/checkbox/checkbox';
import { LwForm } from '../../primitives/form/form';
import { LwTitle } from '../../primitives/title/title';

/** A filter's value: the checked option values. */
export type LwDataViewFilterValue = string[] | undefined;
export type LwDataViewFilterValues = Record<string, LwDataViewFilterValue>;

export type LwDataViewFilterOption = { label: ReactNode; value: string };

/**
 * One facet of a filter catalog: a group of checkboxes in the filter panel.
 * `title` labels the group; omit it for a group that needs no heading.
 * Free-text filtering is the toolbar's `search`, not a facet.
 */
export type LwDataViewFilter = {
  id: string;
  type: 'checkbox';
  title?: string;
  options: LwDataViewFilterOption[];
};

/**
 * Filters config (D50): the page passes a catalog and controlled values.
 * `LwDataView` renders them as its filter panel (the `panel` drawer) and adds
 * the toolbar's panel toggle, the same model Beacon composes by hand.
 * Pass `items` as a stable catalog (module constant or `useMemo`).
 */
export type LwDataViewFiltersConfig = {
  items: LwDataViewFilter[];
  values: LwDataViewFilterValues;
  /**
   * Called with the complete next values: one option toggled, or every catalog
   * facet emptied by "Reset" / "Reset filters". Method syntax on purpose, so a
   * page's handler typed to its own filter shape is accepted.
   */
  onChange(values: LwDataViewFilterValues): void;
};

/** How many options are checked across the catalog. */
export const countActiveFilterValues = ({ items, values }: LwDataViewFiltersConfig) =>
  items.reduce((count, { id }) => count + (values[id]?.length ?? 0), 0);

/** Every catalog facet emptied. */
export const clearedFilterValues = ({ items, values }: LwDataViewFiltersConfig) => ({
  ...values,
  ...Object.fromEntries(items.map(({ id }) => [id, []])),
});

const toggleValue = (current: LwDataViewFilterValue, value: string) =>
  current?.includes(value) ? current.filter((held) => held !== value) : [...(current ?? []), value];

/** Panel head: "Filters", with the checked count once there is one. */
export function LwDataViewFilterPanelHead({ count }: { count: number }) {
  return (
    <LwTitle headingLevel='h4' size='md'>
      Filters{count > 0 ? ` (${count})` : ''}
    </LwTitle>
  );
}

/** Panel body: a checkbox group per facet, and Reset once anything is checked. */
export function LwDataViewFilterPanel({
  filters,
  onReset,
}: {
  filters: LwDataViewFiltersConfig;
  onReset: () => void;
}) {
  const idPrefix = useId();
  const { items, values, onChange } = filters;
  return (
    <>
      <LwForm aria-label='Filters'>
        {items.map((facet) => (
          <FormGroup key={facet.id} label={facet.title} role='group'>
            {facet.options.map((option) => (
              <LwCheckbox
                key={option.value}
                id={`${idPrefix}-${facet.id}-${option.value}`}
                label={option.label}
                isChecked={values[facet.id]?.includes(option.value) ?? false}
                onChange={() =>
                  onChange({ ...values, [facet.id]: toggleValue(values[facet.id], option.value) })
                }
              />
            ))}
          </FormGroup>
        ))}
      </LwForm>
      {countActiveFilterValues(filters) > 0 && (
        <LwButton variant='secondary' size='sm' onClick={onReset}>
          Reset
        </LwButton>
      )}
    </>
  );
}
