import React from 'react';
import { splitExampleForHighlight } from '../../utils/quizHelpers';

interface HighlightedExampleProps {
  word: string;
  example: string;
  className?: string;
}

export const HighlightedExample: React.FC<HighlightedExampleProps> = ({
  word,
  example,
  className = '',
}) => {
  const segments = splitExampleForHighlight(word, example);
  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.isTarget ? (
          <strong
            key={idx}
            className="rounded bg-sky-100/90 px-1 py-0.2 font-extrabold text-sky-800 dark:bg-sky-900/60 dark:text-sky-200"
          >
            {seg.text}
          </strong>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </span>
  );
};
