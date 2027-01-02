import { LwButton } from 'kit/components/primitives';

import type { KitDemoStep } from '../types';

export interface KitDemoStepRailProps {
  steps: KitDemoStep[];
  currentIndex: number;
  onSelect: (index: number) => void;
}

/** Page-local step rail: one `LwButton` chip per step, the current one marked. */
export function KitDemoStepRail({ steps, currentIndex, onSelect }: KitDemoStepRailProps) {
  return (
    <nav aria-label='Demo steps'>
      <ol className='lw-kit-demo-rail'>
        {steps.map((step, index) => (
          <li key={step.id}>
            <LwButton
              variant={index === currentIndex ? 'primary' : 'tertiary'}
              size='sm'
              aria-current={index === currentIndex ? 'step' : undefined}
              onClick={() => onSelect(index)}
            >
              <span className='lw-kit-demo-rail__index'>{index}</span>
              {step.title}
            </LwButton>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default KitDemoStepRail;
