import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import SharedFile from './pages/SharedFile';
import Sync from './pages/Sync';

const App: React.FC = () => {
  return (
    <HashRouter>
      <Toaster 
        position="top-right" 
        toastOptions={{
          className: 'dark:bg-gray-800 dark:text-white',
          style: {
            background: '#1e293b', // gray-800
            color: '#f8fafc', // gray-50
            borderRadius: '12px',
            fontSize: '14px',
            border: '1px solid #334155', // gray-700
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
      <Routes>
        {/* Public Shared Route - Standalone Layout */}
        <Route path="/share/:token" element={<SharedFile />} />
        
        {/* Protected/App Routes - Dashboard Layout */}
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/uploads" element={<Dashboard />} /> {/* Reusing Dashboard for now */}
          <Route path="/sync" element={<Sync />} />
          
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
};

export default App;