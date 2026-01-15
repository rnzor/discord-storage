import React, { useEffect, useState } from 'react';
import { X, Server, Database, MessageSquare, CheckCircle, XCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';

interface StatusResponse {
  success: boolean;
  dbReady: boolean;
  discordReady: boolean;
  apiUrl: string;
  timestamp: string;
}

interface SystemStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface StatusItem {
  name: string;
  status: 'ok' | 'error' | 'pending';
  icon: React.ReactNode;
  detail?: string;
}

const SystemStatusModal: React.FC<SystemStatusModalProps> = ({ isOpen, onClose }) => {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/status');
      setStatus(data as StatusResponse);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch status';
      setError(message);
      setStatus(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleOpen = () => {
      onClose();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('open-system-status', handleOpen);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('open-system-status', handleOpen);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const buildStatusItems = (): StatusItem[] => {
    const items: StatusItem[] = [
      {
        name: 'Database',
        status: status?.dbReady ? 'ok' : status ? 'error' : 'pending',
        icon: <Database size={18} />,
        detail: status?.dbReady ? 'Connected' : 'Connection failed',
      },
      {
        name: 'Discord',
        status: status?.discordReady ? 'ok' : status ? 'error' : 'pending',
        icon: <MessageSquare size={18} />,
        detail: status?.discordReady ? 'Bot connected' : 'Bot disconnected',
      },
      {
        name: 'API Server',
        status: status ? 'ok' : 'pending',
        icon: <Server size={18} />,
        detail: status?.apiUrl || 'Checking...',
      },
    ];

    if (error && !status) {
      items.push({
        name: 'Connection',
        status: 'error',
        icon: <AlertTriangle size={18} />,
        detail: error,
      });
    }

    return items;
  };

  const statusItems = buildStatusItems();

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 animate-in fade-in"
        onClick={onClose}
      />

      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl z-50 flex flex-col animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="status-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 id="status-title" className="text-lg font-semibold text-gray-900 dark:text-gray-200">
            System Status
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-8">
              <RefreshCw size={32} className="text-brand-500 animate-spin mb-4" />
              <p className="text-sm text-gray-500 dark:text-gray-400">Checking system status...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {statusItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        item.status === 'ok'
                          ? 'bg-green-50 dark:bg-green-900/20 text-green-500'
                          : item.status === 'error'
                          ? 'bg-red-50 dark:bg-red-900/20 text-red-500'
                          : 'bg-amber-50 dark:bg-amber-900/20 text-amber-500'
                      }`}
                    >
                      {item.status === 'ok' ? (
                        <CheckCircle size={20} />
                      ) : item.status === 'error' ? (
                        <XCircle size={20} />
                      ) : (
                        item.icon
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 dark:text-gray-200">
                        {item.name}
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                      item.status === 'ok'
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        : item.status === 'error'
                        ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                    }`}
                  >
                    {item.status === 'ok' ? 'Healthy' : item.status === 'error' ? 'Error' : 'Checking'}
                  </div>
                </div>
              ))}

              {status && (
                <div className="text-xs text-gray-400 dark:text-gray-500 text-center pt-2">
                  Last checked: {new Date(status.timestamp).toLocaleString()}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 rounded-b-2xl">
          <button
            onClick={fetchStatus}
            disabled={loading}
            className="w-full py-2 px-4 bg-brand-500 hover:bg-brand-600 disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh Status
          </button>
        </div>
      </div>
    </>
  );
};

export default SystemStatusModal;
