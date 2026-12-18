import { Switch, type SwitchProps } from '@patternfly/react-core';

import {
  getLwSwitchDefaults,
  mergeClassNames,
  mergeComponentProps,
} from 'kit/components/components.config';
import './switch.css';

/** PF `Switch` passthrough — `className` / rest merge onto the Switch root. */
export type LwSwitchProps = Omit<SwitchProps, 'ref'>;

/**
 * Kit **primitive** — configured PF `Switch`.
 *
 * Root-only harness: host = `Switch`; call-site props win over
 * `componentsConfig.switch` (PF default pattern, no Lightwell baseline yet).
 */
export function LwSwitch({ className, ...rest }: LwSwitchProps) {
  return (
    <Switch
      {...mergeComponentProps(getLwSwitchDefaults(), {
        ...rest,
        className: mergeClassNames('lw-c-switch', className),
      })}
    />
  );
}

export default LwSwitch;
