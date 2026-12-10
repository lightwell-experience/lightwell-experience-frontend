import type { CSSProperties } from 'react';
import { Icon, type IconComponentProps } from '@patternfly/react-core';

import {
  getLwIconDefaults,
  getLwStatus,
  mergeClassNames,
  mergeComponentProps,
  toLwStatus,
  type LwStatusValue,
} from 'kit/components/components.config';
import './icon.css';

/**
 * `status` takes a Lightwell status (`'critical'`, `'None'`) → the status glyph and its
 * color from `status` in `components.config.ts`; PF's own `success` / `warning` / … pass through.
 * Other props pass through to PF `Icon`.
 */
export type LwIconProps = {
  status?: LwStatusValue | IconComponentProps['status'];
} & Omit<IconComponentProps, 'status'>;

/**
 * Kit **primitive** — configured PF `Icon`.
 * Logic harness, not a DOM wrap: root = `Icon`.
 * Defaults live in `components.config.ts` → `componentsConfig.icon`.
 * Page-title sizing is a page-assembly concern (`PageTitleStack` passes `size`).
 */
export function LwIcon({ status, className, style, children, ...rest }: LwIconProps) {
  const lwStatus = status ? toLwStatus(status) : undefined;
  const { icon: Glyph, paint } = lwStatus ? getLwStatus(lwStatus) : {};

  const iconProps = mergeComponentProps(getLwIconDefaults(), {
    ...rest,
    ...(lwStatus ? {} : { status: status as IconComponentProps['status'] }),
    className: mergeClassNames('lw-c-icon', className),
    style: paint
      ? ({ '--pf-v6-c-icon__content--Color': paint.var, ...style } as CSSProperties)
      : style,
  });

  return <Icon {...iconProps}>{children ?? (Glyph ? <Glyph /> : null)}</Icon>;
}

export default LwIcon;
