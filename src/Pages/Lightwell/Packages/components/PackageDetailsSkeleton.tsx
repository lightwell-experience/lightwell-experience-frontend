import { PageSection, Skeleton, Stack, StackItem } from '@patternfly/react-core';

import { LwPageHeader } from 'kit/components/assemblies';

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
          <Skeleton width='280px' height='32px' screenreaderText={label} />
        </StackItem>
        <StackItem>
          <Skeleton width='65%' height='16px' />
        </StackItem>
      </Stack>
    </LwPageHeader>
    <PageSection hasBodyWrapper={false}>
      <Stack hasGutter>
        <StackItem>
          <Skeleton width='100%' height='40px' />
        </StackItem>
        <StackItem>
          <Skeleton width='100%' height='160px' />
        </StackItem>
        <StackItem>
          <Skeleton width='100%' height='120px' />
        </StackItem>
      </Stack>
    </PageSection>
  </div>
);

export default PackageDetailsSkeleton;
