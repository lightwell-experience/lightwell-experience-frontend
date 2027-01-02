import { Flex, FlexItem } from '@patternfly/react-core';

import { LwTitle } from 'kit/components/primitives';

type PackageVersionTitleProps = {
  name: string;
  version: string;
  descriptor: string;
};

const PackageVersionTitle = ({ name, version, descriptor }: PackageVersionTitleProps) => (
  <LwTitle headingLevel='h2' size='xl'>
    <Flex gap={{ default: 'gapSm' }}>
      <FlexItem>
        {descriptor} for: {name}
      </FlexItem>
      <code className='pf-v6-u-font-family-monospace pf-v6-u-font-size-lg'>{version}</code>
    </Flex>
  </LwTitle>
);

export default PackageVersionTitle;
