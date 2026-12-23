import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ArenaPage } from './components/arena/ArenaPage';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { Layout } from './components/layout/Layout';
import { MistakeBookPage } from './components/mistakes/MistakeBookPage';
import { NotesPage } from './components/notes/NotesPage';
import { StudyHubPage } from './components/study/StudyHubPage';
import { Vocab7000Page } from './components/vocab7000/Vocab7000Page';

const AppContent: React.FC = () => {
  const { activeTab } = useApp();

  return (
    <Layout>
      {activeTab === 'dashboard' && <DashboardPage />}
      {activeTab === 'notes' && <NotesPage />}
      {activeTab === 'study' && <StudyHubPage />}
      {activeTab === 'mistakes' && <MistakeBookPage />}
      {activeTab === 'vocab7000' && <Vocab7000Page />}
      {activeTab === 'arena' && <ArenaPage />}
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
