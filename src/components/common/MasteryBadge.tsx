import React from 'react';
import type { WordProgress } from '../../types';
import { getMasteryLevel, MASTERY_META } from '../../utils/mastery';

interface MasteryBadgeProps {
  progress?: WordProgress;
  size?: 'sm' | 'md';
}

export const MasteryBadge: React.FC<MasteryBadgeProps> = ({ progress, size = 'sm' }) => {
  const level = getMasteryLevel(progress);
  const meta = MASTERY_META[level];
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${sizeClass} ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
};
