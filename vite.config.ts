import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          react: ['react', 'react-dom'],
          icons: ['lucide-react'],
          'vocab-data': [
            './src/data/vocabL1L3.json',
            './src/data/vocabBattleL4.json',
            './src/data/vocabL5L6.json',
          ],
          arena: [
            './src/components/arena/ArenaPage.tsx',
            './src/components/arena/SoloHpBattle.tsx',
            './src/components/arena/OnlineBattleRoomView.tsx',
            './src/components/arena/EndlessRankedBattle.tsx',
            './src/components/arena/BattleStageVisual.tsx',
            './src/components/arena/RankLeaderboardTab.tsx',
          ],
          study: [
            './src/components/study/StudySessionHost.tsx',
            './src/components/study/FlashcardMode.tsx',
            './src/components/study/MultipleChoiceMode.tsx',
            './src/components/study/SentenceClozeMode.tsx',
            './src/components/study/CollocationMode.tsx',
            './src/components/study/TypingClozeMode.tsx',
            './src/components/study/AudioAutoPlayMode.tsx',
            './src/components/study/SessionSummary.tsx',
          ],
        },
      },
    },
  },
});
