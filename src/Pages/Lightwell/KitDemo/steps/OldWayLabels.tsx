import { Label } from '@patternfly/react-core';

/**
 * Demo baseline, "the old way": raw PF `Label`s with hand-picked colors and hand-typed words.
 * Deliberately the anti-pattern the rest of the walkthrough replaces — do not copy it.
 */
export function OldWayLabels() {
  return (
    <div className='lw-kit-demo-labels'>
      <Label color='purple' variant='outline'>
        Validated
      </Label>
      <Label color='purple'>Tech preview</Label>
      <Label color='orange' variant='outline'>
        remediated
      </Label>
    </div>
  );
}

export default OldWayLabels;
