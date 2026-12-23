import { useEffect, useState, type CSSProperties } from 'react';
import { Spinner } from '@patternfly/react-core';
import CheckCircleIcon from '@patternfly/react-icons/dist/esm/icons/check-circle-icon';

import { LwButton, LwIcon } from 'kit/components/primitives';

/**
 * Which step the tree is showing:
 * - `build` — the label files appear one by one.
 * - `add-statuses` — tree built; `components.config.ts` (the status registry) updates.
 * - `group` — the label-group files appear one by one.
 * - `capability` — tree built; `label-group.tsx` updates.
 */
export type KitTreeStage = 'build' | 'add-statuses' | 'group' | 'capability';

type TreeNode = {
  depth: number;
  name: string;
  /** Added in the `group` stage. */
  isGroup?: boolean;
  /** The stage that re-generates this file. */
  updatedIn?: KitTreeStage;
};

/** Real kit paths for `LwLabel` and `LwLabelGroup`. */
const TREE: TreeNode[] = [
  { depth: 0, name: 'src/kit/' },
  { depth: 1, name: 'components/' },
  { depth: 2, name: 'components.config.ts', updatedIn: 'add-statuses' },
  { depth: 2, name: 'primitives/' },
  { depth: 3, name: 'label/' },
  { depth: 4, name: 'label.tsx' },
  { depth: 4, name: 'label.css' },
  { depth: 3, name: 'label-group/', isGroup: true },
  { depth: 4, name: 'label-group.tsx', isGroup: true, updatedIn: 'capability' },
  { depth: 4, name: 'label-group.test.tsx', isGroup: true },
];

const BASE_COUNT = TREE.filter((node) => !node.isGroup).length;
const ROW_MS = 300;
const UPDATE_MS = 1100;

/**
 * Page-local: the kit files a step creates or changes. Each new file shows a spinner that
 * settles to a check; only what changed in the current step animates.
 */
export function KitTreeBuild({ stage }: { stage: KitTreeStage }) {
  const rows = stage === 'build' || stage === 'add-statuses' ? TREE.slice(0, BASE_COUNT) : TREE;
  const revealFrom = stage === 'build' ? 0 : stage === 'group' ? BASE_COUNT : rows.length;
  const hasUpdate = rows.some((node) => node.updatedIn === stage);

  // Rows [0, revealed) are done; row [revealed] is in progress; later rows are hidden.
  const [revealed, setRevealed] = useState(revealFrom);
  const [isUpdating, setIsUpdating] = useState(hasUpdate);
  const isRevealed = revealed >= rows.length;

  useEffect(() => {
    if (isRevealed) return;
    const timer = setTimeout(() => setRevealed((count) => count + 1), ROW_MS);
    return () => clearTimeout(timer);
  }, [revealed, isRevealed]);

  useEffect(() => {
    if (!isUpdating) return;
    const timer = setTimeout(() => setIsUpdating(false), UPDATE_MS);
    return () => clearTimeout(timer);
  }, [isUpdating]);

  const canReplay = (revealFrom < rows.length || hasUpdate) && isRevealed && !isUpdating;
  const replay = () => {
    setRevealed(revealFrom);
    setIsUpdating(hasUpdate);
  };

  return (
    <div className='lw-kit-demo-tree'>
      <ol className='lw-kit-demo-tree__list'>
        {rows.slice(0, isRevealed ? rows.length : revealed + 1).map((node, index) => {
          const isBusy = index >= revealed || (isUpdating && node.updatedIn === stage);
          return (
            <li
              key={node.name}
              className='lw-kit-demo-tree__row'
              style={{ '--lw-kit-demo-tree-depth': node.depth } as CSSProperties}
            >
              <span>{node.name}</span>
              {isBusy ? (
                <Spinner size='sm' aria-label={index >= revealed ? 'Adding' : 'Updating'} />
              ) : (
                <LwIcon status='success' size='sm' aria-label='Done'>
                  <CheckCircleIcon />
                </LwIcon>
              )}
            </li>
          );
        })}
      </ol>
      {canReplay ? (
        <LwButton variant='link' isInline onClick={replay}>
          Replay
        </LwButton>
      ) : null}
    </div>
  );
}

export default KitTreeBuild;
