import { PageSection, Stack, StackItem } from '@patternfly/react-core';
import type { CSSProperties } from 'react';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';

import { LwCard } from 'kit/components/primitives/card/card';
import { LwPageHeader } from 'kit/components/assemblies/page/page-header/page-header';
import {
  PageChromeSlot,
  PageChromeSlotFooter,
  PageChromeSlots,
  PageTitleStack,
} from 'kit/components/assemblies/page/page-chrome-slots';
import { LwSkeleton } from 'kit/components/primitives/skeleton/skeleton';

type StartupSkeletonProps = {
  label?: string;
};

// Matches the repositories table: 1fr + 15/15/10/10 columns, 51px header row,
// 104px repository rows. Inline so it is not affected by chrome scoping.
const COLUMNS = ['minmax(0, 1fr)', '15%', '15%', '10%', '10%'];

const rowStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: COLUMNS.join(' '),
  alignItems: 'center',
  minHeight: 104,
  borderTop: '1px solid var(--pf-t--global--border--color--default)',
};

const headerRowStyle: CSSProperties = {
  ...rowStyle,
  minHeight: 51,
  borderTop: 'none',
};

const cellStyle: CSSProperties = {
  paddingInline: 'var(--pf-t--global--spacer--md)',
};

export function StartupSkeleton({ label = 'Loading Lightwell' }: StartupSkeletonProps) {
  return (
    <div role='status' aria-label={label} data-ouia-component-id='lightwell-startup-skeleton'>
      <LwPageHeader>
        <PageChromeSlots>
          <PageChromeSlot>
            <PageTitleStack
              title={
                <LwSkeleton
                  width='240px'
                  height='36px'
                  className='pf-v6-u-flex-shrink-0'
                  screenreaderText={label}
                />
              }
              description={
                <Stack>
                  <StackItem>
                    <LwSkeleton width='65%' fontSize='md' />
                  </StackItem>
                  <StackItem>
                    <LwSkeleton width='45%' fontSize='md' />
                  </StackItem>
                </Stack>
              }
            />
            <PageChromeSlotFooter>
              <LwSkeleton width='150px' height='37px' />
            </PageChromeSlotFooter>
          </PageChromeSlot>
        </PageChromeSlots>
      </LwPageHeader>
      <PageSection hasBodyWrapper={false} className={spacing.mtLg}>
        <LwCard className={`${spacing.ptLg} ${spacing.pb_2xl} ${spacing.pxLg}`}>
          <div className='lw-startup-skeleton' role='presentation'>
            <div style={headerRowStyle}>
              {COLUMNS.map((_column, index) => (
                <div key={index} style={cellStyle}>
                  <LwSkeleton width='100%' height='18px' />
                </div>
              ))}
            </div>
            {Array.from({ length: 6 }, (_, row) => (
              <div key={row} style={rowStyle}>
                {COLUMNS.map((_column, index) => (
                  <div key={index} style={cellStyle}>
                    <LwSkeleton width='100%' height='21px' />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </LwCard>
      </PageSection>
    </div>
  );
}

export default StartupSkeleton;
