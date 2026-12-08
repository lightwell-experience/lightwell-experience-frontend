import { PageSection, Stack, StackItem } from '@patternfly/react-core';
import { SkeletonTable } from '@patternfly/react-component-groups';
import { TableVariant } from '@patternfly/react-table';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';

import {
  LwCard,
  LwPageHeader,
  PageChromeSlot,
  PageChromeSlotFooter,
  PageChromeSlots,
  PageTitleStack,
} from 'kit/components/assemblies';
import { LwSkeleton } from 'kit/components/primitives';

type StartupSkeletonProps = {
  label?: string;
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
                  fontSize='2xl'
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
              <LwSkeleton width='140px' height='40px' />
            </PageChromeSlotFooter>
          </PageChromeSlot>
        </PageChromeSlots>
      </LwPageHeader>
      <PageSection hasBodyWrapper={false}>
        <LwCard className={`${spacing.ptLg} ${spacing.pb_2xl} ${spacing.pxLg}`}>
          <SkeletonTable
            rowsCount={6}
            variant={TableVariant.compact}
            columns={[
              { cell: <LwSkeleton /> },
              { cell: <LwSkeleton />, props: { width: 15 } },
              { cell: <LwSkeleton />, props: { width: 15 } },
              { cell: <LwSkeleton />, props: { width: 10 } },
              { cell: <LwSkeleton />, props: { width: 10 } },
            ]}
          />
        </LwCard>
      </PageSection>
    </div>
  );
}

export default StartupSkeleton;
