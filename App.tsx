import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import SharedFile from './pages/SharedFile';
import Sync from './pages/Sync';
import { useGlobalKeys } from './utils/keys';
import { useIsOnline, wasOffline, setWasOffline } from './hooks/useOffline';
import { useActivityStore } from './store/activityStore';
import { useEffect } from 'react';
import CommandPalette from './components/command/CommandPalette';
import ExplorerLayout from './components/explorer/ExplorerLayout';

const AppRoutes: React.FC = () => {
  useGlobalKeys();
  const isOnline = useIsOnline();
  const { addActivity } = useActivityStore.getState();

  useEffect(() => {
    if (!isOnline && !wasOffline()) {
      setWasOffline(true);
      addActivity({
        type: 'error',
        title: 'You\'re offline',
        description: 'Uploads are paused until connection is restored.',
      });
    } else if (isOnline && wasOffline()) {
      setWasOffline(false);
      addActivity({
        type: 'success',
        title: 'Back online',
        description: 'Connection restored. You can now upload files.',
      });
    }
  }, [isOnline, addActivity]);

  return (
    <Routes>
      <Route path="/share/:token" element={<SharedFile />} />
      <Route path="/" element={<ExplorerLayout />} />
      <Route path="/recent" element={<ExplorerLayout />} />
      <Route path="/type/:kind" element={<ExplorerLayout />} />
      <Route path="/status/:status" element={<ExplorerLayout />} />
      <Route path="/uploads" element={<ExplorerLayout />} />
      <Route element={<Layout />}>
        <Route path="/sync" element={<Sync />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

const App: React.FC = () => {
  return (
    <HashRouter>
      <Toaster 
        position="top-right" 
        toastOptions={{
          className: 'dark:bg-gray-800 dark:text-white',
          style: {
            background: '#1e293b',
            color: '#f8fafc',
            borderRadius: '12px',
            fontSize: '14px',
            border: '1px solid #334155',
          },
          success: {
            iconTheme: {
              primary: '#10b981',
              secondary: '#fff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          }
        }}
      />
      <AppRoutes />
      <CommandPalette />
    </HashRouter>
  );
};

export default App;