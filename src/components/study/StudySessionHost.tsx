import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { SessionResult, VocabWord } from '../../types';
import { shuffleArray } from '../../utils/quizHelpers';
import { AudioAutoPlayMode } from './AudioAutoPlayMode';
import { CollocationMode } from './CollocationMode';
import { FlashcardMode } from './FlashcardMode';
import { MultipleChoiceMode } from './MultipleChoiceMode';
import { SentenceClozeMode } from './SentenceClozeMode';
import { SessionSummary } from './SessionSummary';
import { TypingClozeMode } from './TypingClozeMode';

export const StudySessionHost: React.FC = () => {
  const {
    data,
    activeStudySession,
    startStudySession,
    exitStudySession,
    getWordsForScope,
  } = useApp();

  const [sessionWords, setSessionWords] = useState<VocabWord[]>([]);
  const [sessionResult, setSessionResult] = useState<SessionResult | null>(null);

  useEffect(() => {
    if (!activeStudySession) {
      setSessionWords([]);
      setSessionResult(null);
      return;
    }

    const baseWords = getWordsForScope(activeStudySession.scope);
    const ordered = data.settings.shuffleOrder ? shuffleArray(baseWords) : baseWords;
    const limit = activeStudySession.limit ?? 0;
    const sliced = limit > 0 ? ordered.slice(0, limit) : ordered;

    setSessionWords(sliced);
    setSessionResult(null);
    // Intentionally re-init only when sessionKey changes so mid-session settings tweaks don't wipe progress
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStudySession?.sessionKey]);

  if (!activeStudySession) return null;

  if (sessionResult) {
    return (
      <SessionSummary
        result={sessionResult}
        onRetryAll={() => {
          startStudySession(activeStudySession.mode, activeStudySession.scope, {
            limit: activeStudySession.limit,
          });
        }}
        onRetryWrongOnly={(wrongIds) => {
          startStudySession(
            activeStudySession.mode,
            {
              type: 'custom-list',
              wordIds: wrongIds,
              label: `${activeStudySession.scope.label}（本輪錯題回馬槍）`,
              isMistakeReview: true,
            },
            { isRetryRound: true }
          );
        }}
        onExit={() => {
          setSessionResult(null);
          exitStudySession();
        }}
      />
    );
  }

  if (sessionWords.length === 0) {
    return (
      <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111E33]">
        <p className="text-base font-bold text-slate-900 dark:text-white">
          此範圍目前沒有可測驗的單字
        </p>
        <button
          type="button"
          onClick={exitStudySession}
          className="mt-4 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
        >
          返回
        </button>
      </div>
    );
  }

  const commonProps = {
    words: sessionWords,
    scopeLabel: activeStudySession.scope.label,
    isRetryRound: activeStudySession.isRetryRound,
    onComplete: setSessionResult,
    onExit: exitStudySession,
  };

  switch (activeStudySession.mode) {
    case 'flashcard':
      return <FlashcardMode key={activeStudySession.sessionKey} {...commonProps} />;
    case 'multiple-choice':
      return <MultipleChoiceMode key={activeStudySession.sessionKey} {...commonProps} />;
    case 'sentence-cloze':
      return <SentenceClozeMode key={activeStudySession.sessionKey} {...commonProps} />;
    case 'collocation':
      return <CollocationMode key={activeStudySession.sessionKey} {...commonProps} />;
    case 'typing':
      return <TypingClozeMode key={activeStudySession.sessionKey} {...commonProps} />;
    case 'audio-autoplay':
      return (
        <AudioAutoPlayMode
          key={activeStudySession.sessionKey}
          words={sessionWords}
          scopeLabel={activeStudySession.scope.label}
          onExit={exitStudySession}
        />
      );
  }
};
