import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ArenaPage } from './components/arena/ArenaPage';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { Layout } from './components/layout/Layout';
import { MistakeBookPage } from './components/mistakes/MistakeBookPage';
import { NotesPage } from './components/notes/NotesPage';
import { StudySessionHost } from './components/study/StudySessionHost';

const AppContent: React.FC = () => {
  const { activeTab, activeStudySession } = useApp();

  return (
    <Layout>
      {activeStudySession ? (
        <StudySessionHost />
      ) : (
        <>
          {activeTab === 'dashboard' && <DashboardPage />}
          {activeTab === 'notes' && <NotesPage />}
          {activeTab === 'mistakes' && <MistakeBookPage />}
          {activeTab === 'arena' && <ArenaPage />}
        </>
      )}
    </Layout>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
