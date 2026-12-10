import { Content, Title } from '@patternfly/react-core';
import { OutlinedQuestionCircleIcon } from '@patternfly/react-icons';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';

import {
  getLwMetricsCountDefaults,
  getLwStatus,
  mergeClassNames,
  type LwStatusValue,
} from 'kit/components/components.config';
import { LwIcon, LwSkeleton, LwTooltip } from 'kit/components/primitives';
import './metrics-count.css';

type LwMetricsCountContentProps =
  | {
      /** Renders matched-size skeletons instead of `value`/`label`. */
      isLoading: true;
      value?: ReactNode;
      label?: ReactNode;
      /** Screen-reader text for the loading skeleton. */
      loadingScreenReaderText?: string;
    }
  | {
      isLoading?: false;
      /** Prominent metric value. */
      value: ReactNode;
      /** Caption (under value in column; beside in row). Default: the status icon + label. */
      label?: ReactNode;
      loadingScreenReaderText?: string;
    };

type LwMetricsCountOwnedProps = LwMetricsCountContentProps & {
  /**
   * Status (registry in `components.config.ts`): bar paint, and the default label
   * (status icon + label). Raw data values work (`'Critical'`, `'Partial'`).
   */
  status?: LwStatusValue;
  /** Tooltip on the label help icon. */
  tooltip?: ReactNode;
  /** Stack orientation. Default `column`. */
  direction?: 'column' | 'row';
};

/** Owned slots + div host passthrough. */
export type LwMetricsCountProps = LwMetricsCountOwnedProps &
  Omit<HTMLAttributes<HTMLDivElement>, 'children'>;

/**
 * Kit **assembly** — one metric count cell.
 * Layout host = plain `div`; flex direction / alignment in CSS.
 * Value = PF `Title`. Status signal = chromatic bar (`color`), not value paint.
 */
export function LwMetricsCount({
  value,
  label,
  status: statusProp,
  tooltip,
  direction: directionProp,
  isLoading,
  loadingScreenReaderText,
  className,
  style,
  ...rest
}: LwMetricsCountProps) {
  const defaults = getLwMetricsCountDefaults();
  const direction = directionProp ?? defaults.direction ?? 'column';
  const isColumn = direction === 'column';
  const status = statusProp ?? defaults.status;
  const look = status != null ? getLwStatus(status) : {};
  const colorToken = look.paint?.var;
  const caption =
    label ??
    (look.label != null ? (
      <>
        {look.icon && status != null ? <LwIcon status={status} size='sm' /> : null}
        {look.label}
      </>
    ) : null);

  return (
    <div
      {...rest}
      className={mergeClassNames(
        'lw-c-metrics-count',
        isColumn ? 'lw-m-column' : 'lw-m-row',
        colorToken != null && !isLoading ? 'lw-m-has-bar' : undefined,
        className,
      )}
      style={
        colorToken != null
          ? ({ '--lw-metrics-count-bar-color': colorToken, ...style } as CSSProperties)
          : style
      }
    >
      {isLoading ? (
        <LwSkeleton fontSize='3xl' width='4ch' screenreaderText={loadingScreenReaderText} />
      ) : (
        <Title headingLevel='h4' size='3xl' className='lw-c-metrics-count__value'>
          {value}
        </Title>
      )}
      {colorToken != null && !isLoading && (
        <span className='lw-c-metrics-count__bar' aria-hidden='true' />
      )}
      {isLoading ? (
        <LwSkeleton fontSize='sm' width='5ch' />
      ) : (
        <Content component='small' className='lw-c-metrics-count__label'>
          {caption}
          {tooltip != null && (
            <LwTooltip content={tooltip} position='bottom'>
              <span className='lw-c-metrics-count__help' tabIndex={0}>
                <OutlinedQuestionCircleIcon />
              </span>
            </LwTooltip>
          )}
        </Content>
      )}
    </div>
  );
}

export default LwMetricsCount;
