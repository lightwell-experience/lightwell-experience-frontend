import type { ReactNode } from 'react';

export interface KitDemoFileRef {
  /** Repo-relative path, shown in the "Show the code" panel. */
  path: string;
  /** One line on what this file contributes. */
  note?: string;
  /** The key change in this file, shown under the path. */
  code?: string;
}

export interface KitDemoStep {
  /** Stable id: keys and the step rail. */
  id: string;
  /** Short title for the rail chip and the step heading. */
  title: string;
  /** One line, plain English: what this step shows. */
  summary: string;
  /** The `/kit` prompt, framed in plain English for a non-technical room. */
  prompt: string;
  /** Shown under the prompt (e.g. the kit files being built). */
  promptAside?: ReactNode;
  /** The rendered result shown beside the prompt. */
  result: ReactNode;
  /** Revealed by "Show the code". */
  files?: KitDemoFileRef[];
}
