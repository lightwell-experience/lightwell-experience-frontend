import { CodeBlock, CodeBlockCode } from '@patternfly/react-core';

import { LwCard, LwContent, LwTitle } from 'kit/components/primitives';

import type { KitDemoStep } from '../types';

export interface KitDemoStepViewProps {
  step: KitDemoStep;
  showFiles: boolean;
}

/**
 * Page-local step layout: the prompt beside its result, then the optional code panel.
 * The two-pane grid is page layout (scss); every pane is an `LwCard`.
 */
export function KitDemoStepView({ step, showFiles }: KitDemoStepViewProps) {
  return (
    <section className='lw-kit-demo-step' aria-label={step.title}>
      <LwTitle headingLevel='h2'>{step.title}</LwTitle>
      <LwContent component='p'>{step.summary}</LwContent>

      <div className='lw-kit-demo-step__panes'>
        <LwCard hasHeader='◆ /kit' className='lw-kit-demo-prompt'>
          <LwContent component='p' className='lw-kit-demo-prompt__ask'>
            {step.prompt}
          </LwContent>
          {step.promptAside}
        </LwCard>
        <LwCard hasHeader='The result'>{step.result}</LwCard>
      </div>

      {showFiles && step.files?.length ? (
        <LwCard hasHeader='The code it changes'>
          <div className='lw-kit-demo-files'>
            {step.files.map((file) => (
              <div key={file.path}>
                <LwContent component='p'>
                  <code>{file.path}</code>
                  {file.note ? ` — ${file.note}` : null}
                </LwContent>
                {file.code ? (
                  <CodeBlock>
                    <CodeBlockCode>{file.code}</CodeBlockCode>
                  </CodeBlock>
                ) : null}
              </div>
            ))}
          </div>
        </LwCard>
      ) : null}
    </section>
  );
}

export default KitDemoStepView;
