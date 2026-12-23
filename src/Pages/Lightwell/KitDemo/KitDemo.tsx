import { useState } from 'react';
import { PageSection } from '@patternfly/react-core';

import { LwButton, LwContent } from 'kit/components/primitives';
import { LwButtonGroup, LwPageHeader } from 'kit/components/assemblies';

import { KitDemoStepRail } from './components/KitDemoStepRail';
import { KitDemoStepView } from './components/KitDemoStepView';
import { KIT_DEMO_STEPS } from './steps/steps';

import '../../../../styles/lightwell-kit-demo.scss';

/**
 * Kit demo (`/lightwell/demo-proof`) — page/domain entry and the kit skill's smoke route.
 * A click-through walkthrough of how `/kit` builds a reusable unit: hand-written labels →
 * `LwLabel` + the status registry → more statuses → `LwLabelGroup` → a new overflow ability.
 *
 * Built from kit roots like any production page. The rail and step view have one consumer
 * (this page), so they stay page-local.
 */
const KitDemo = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showFiles, setShowFiles] = useState(false);

  const lastIndex = KIT_DEMO_STEPS.length - 1;
  const step = KIT_DEMO_STEPS[currentIndex];
  const goTo = (index: number) => setCurrentIndex(Math.min(Math.max(index, 0), lastIndex));

  return (
    <>
      <LwPageHeader
        title='Kit, live'
        description='How one prompt becomes a reusable building block that every page can use.'
        ouiaId='lightwell-kit-demo-header'
      />
      <PageSection hasBodyWrapper={false} data-ouia-component-id='lightwell-kit-demo-rail'>
        <KitDemoStepRail steps={KIT_DEMO_STEPS} currentIndex={currentIndex} onSelect={goTo} />
      </PageSection>
      <PageSection hasBodyWrapper={false} data-ouia-component-id='lightwell-kit-demo-step'>
        <KitDemoStepView key={step.id} step={step} showFiles={showFiles} />
      </PageSection>
      <PageSection
        hasBodyWrapper={false}
        className='lw-kit-demo-nav'
        data-ouia-component-id='lightwell-kit-demo-nav'
      >
        <LwButtonGroup>
          <LwButton
            variant='secondary'
            onClick={() => goTo(currentIndex - 1)}
            isDisabled={currentIndex === 0}
          >
            Back
          </LwButton>
          <LwButton
            variant='primary'
            onClick={() => goTo(currentIndex + 1)}
            isDisabled={currentIndex === lastIndex}
          >
            Next
          </LwButton>
          <LwButton
            variant='link'
            onClick={() => setShowFiles((prev) => !prev)}
            aria-pressed={showFiles}
          >
            {showFiles ? 'Hide the code' : 'Show the code'}
          </LwButton>
        </LwButtonGroup>
        <LwContent component='small'>
          Step {currentIndex} of {lastIndex}
        </LwContent>
      </PageSection>
    </>
  );
};

export default KitDemo;
