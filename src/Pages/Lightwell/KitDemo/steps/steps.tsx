import { LwLabelGroup } from 'kit/components/primitives';

import { KitTreeBuild } from './KitTreeBuild';
import { OldWayLabels } from './OldWayLabels';
import { allStatusLabels, firstStatusLabels } from './statusLabels';
import type { KitDemoStep } from '../types';

/**
 * The walkthrough, one step per view (domain hydration — JSX, so `.tsx`). Code snippets quote
 * the live kit files; keep them in step when those files change.
 */
export const KIT_DEMO_STEPS: KitDemoStep[] = [
  {
    id: 'old-way',
    title: 'The old way',
    summary: 'Status labels written by hand on each page: colors picked, words typed, every time.',
    prompt: 'No prompt yet. This is where we start.',
    result: <OldWayLabels />,
    files: [
      {
        path: 'src/Pages/Lightwell/KitDemo/steps/OldWayLabels.tsx',
        note: 'Raw PatternFly labels. Nothing shared, so each page drifts (note "remediated").',
        code: `<Label color="purple" variant="outline">Validated</Label>
<Label color="purple">Tech preview</Label>
<Label color="orange" variant="outline">remediated</Label>`,
      },
    ],
  },
  {
    id: 'build-labels',
    title: 'Build the labels',
    summary: 'Build the label once. A page names the status; Kit supplies the look and the words.',
    prompt: 'Using /kit, build our status labels: Validated and Technology Preview.',
    promptAside: <KitTreeBuild stage='build' />,
    result: <div className='lw-kit-demo-labels'>{firstStatusLabels()}</div>,
    files: [
      {
        path: 'src/kit/components/components.config.ts',
        note: 'The status registry: each status defined once.',
        code: `status: {
  techPreview: { label: 'Technology Preview', color: 'purple', icon: InfoCircleIcon },
  validated: { label: 'Validated', color: 'purple', variant: 'outline' },
},`,
      },
      {
        path: 'src/kit/components/primitives/label/label.tsx',
        note: 'LwLabel reads the registry. Pages pass the value the data already holds.',
        code: `<LwLabel status="validated" />
<LwLabel status={repository.security_level} />`,
      },
    ],
  },
  {
    id: 'add-statuses',
    title: 'Add our statuses',
    summary: 'Add two more statuses to the same registry. Every page that names them updates.',
    prompt: 'Using /kit, add the Remediated and Predisclosure statuses.',
    promptAside: <KitTreeBuild stage='add-statuses' />,
    result: <div className='lw-kit-demo-labels'>{allStatusLabels()}</div>,
    files: [
      {
        path: 'src/kit/components/components.config.ts',
        note: 'Same registry, two more entries. No page changes.',
        code: `status: {
  // …techPreview, validated…
  remediated: { label: 'Remediated', color: 'orange', variant: 'outline' },
  predisclosure: { label: 'Predisclosure', color: 'orange' },
},`,
      },
    ],
  },
  {
    id: 'group',
    title: 'A group',
    summary: 'Group the labels: PatternFly lays them out and caps a long row.',
    prompt: 'Using /kit, group them and show the first two.',
    promptAside: <KitTreeBuild stage='group' />,
    result: <LwLabelGroup numLabels={2}>{allStatusLabels()}</LwLabelGroup>,
    files: [
      {
        path: 'src/kit/components/primitives/label-group/label-group.tsx',
        note: 'PatternFly’s own LabelGroup. Kit does not rebuild layout or overflow.',
        code: `<LwLabelGroup numLabels={2}>{labels}</LwLabelGroup>`,
      },
    ],
  },
  {
    id: 'capability',
    title: 'A new ability',
    summary: 'Space is tight: peek at the rest in a popover. One opt-in, available everywhere.',
    prompt: 'Using /kit, space is limited. Let people peek at the extra labels in a popover.',
    promptAside: <KitTreeBuild stage='capability' />,
    result: (
      <LwLabelGroup numLabels={2} overflowVariant='popover'>
        {allStatusLabels()}
      </LwLabelGroup>
    ),
    files: [
      {
        path: 'src/kit/components/primitives/label-group/label-group.tsx',
        note: 'The gap PatternFly leaves: overflow in a popover, so the row never grows.',
        code: `<LwLabelGroup numLabels={2} overflowVariant="popover">{labels}</LwLabelGroup>`,
      },
    ],
  },
];
