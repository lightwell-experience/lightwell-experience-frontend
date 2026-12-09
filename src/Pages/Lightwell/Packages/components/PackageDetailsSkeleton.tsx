import { PageSection, Stack, StackItem } from '@patternfly/react-core';

import { LwPageHeader } from 'kit/components/assemblies';
import { LwSkeleton } from 'kit/components/primitives';

type PackageDetailsSkeletonProps = {
  label?: string;
};

const PackageDetailsSkeleton = ({
  label = 'Loading package details',
}: PackageDetailsSkeletonProps) => (
  <div role='status' aria-label={label} data-ouia-component-id='lightwell-package-details-skeleton'>
    <LwPageHeader>
      <Stack hasGutter>
        <StackItem>
          <LwSkeleton width='280px' height='32px' screenreaderText={label} />
        </StackItem>
        <StackItem>
          <LwSkeleton width='65%' height='16px' />
        </StackItem>
      </Stack>
    </LwPageHeader>
    <PageSection hasBodyWrapper={false}>
      <Stack hasGutter>
        <StackItem>
          <LwSkeleton width='100%' height='40px' />
        </StackItem>
        <StackItem>
          <LwSkeleton width='100%' height='160px' />
        </StackItem>
        <StackItem>
          <LwSkeleton width='100%' height='120px' />
        </StackItem>
      </Stack>
    </PageSection>
  </div>
);

export default PackageDetailsSkeleton;
