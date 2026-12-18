import CodeIcon from '@patternfly/react-icons/dist/esm/icons/code-icon';

import type { LwDataViewColumn } from 'kit/components/assemblies';

/**
 * Repositories column catalog (D31). Ecosystem, security level, packages and versions
 * are registered column definitions (`componentsConfig.columns`), used by name; the
 * record holds each value under that name. In the rest, each `key` names a record
 * field; a value `cell`'s `detail` / `icon` / `status` / `popover` / `label` name more
 * fields. Connect is the repository cell's `action` (a button under the description);
 * the Email alerts control cell carries its column-wide state.
 */
export const getRepositoryColumns = ({
  showEmailAlerts,
  isEmailAlertsBusy,
  isEmailAlertsDisabled,
}: {
  showEmailAlerts: boolean;
  isEmailAlertsBusy: boolean;
  isEmailAlertsDisabled: boolean;
}): LwDataViewColumn[] => [
  {
    key: 'repository',
    header: 'Repository',
    cell: {
      type: 'link',
      detail: 'description',
      icon: 'contentType',
      status: 'techPreview',
      popover: 'techPreviewPopover',
      action: {
        key: 'connect',
        kind: 'button',
        label: 'connectLabel',
        opens: 'dialog',
        icon: CodeIcon,
      },
    },
  },
  'ecosystem',
  'securityLevel',
  'packages',
  'versions',
  {
    key: 'emailAlerts',
    header: 'Email alerts',
    cell: {
      control: {
        kind: 'switch',
        label: 'emailAlertsLabel',
        isBusy: isEmailAlertsBusy,
        isDisabled: isEmailAlertsDisabled,
        disabled: 'emailAlertsPending',
      },
    },
    isShown: showEmailAlerts,
    help: 'Receive email alerts when new packages are added to this repository.',
  },
];
