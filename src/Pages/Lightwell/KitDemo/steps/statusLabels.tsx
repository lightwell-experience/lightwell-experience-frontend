import type { ReactElement } from 'react';

import { LwLabel } from 'kit/components/primitives';

/**
 * The demo's labels: every one is a registry status (`componentsConfig.status`), so the name
 * alone resolves its color, variant and wording. Arrays, not a wrapping component, so
 * `LwLabelGroup` can count and slice them.
 */
export const firstStatusLabels = (): ReactElement[] => [
  <LwLabel key='validated' status='validated' />,
  <LwLabel key='techPreview' status='techPreview' />,
];

export const allStatusLabels = (): ReactElement[] => [
  ...firstStatusLabels(),
  <LwLabel key='remediated' status='remediated' />,
  <LwLabel key='predisclosure' status='predisclosure' />,
];
