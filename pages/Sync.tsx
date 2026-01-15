import React, { useEffect } from 'react';
import { Monitor, Apple, Terminal, RefreshCw, Folder, CheckCircle, Clock, AlertCircle, Laptop, Download, HardDrive } from 'lucide-react';
import { useSyncStore } from '../store/syncStore';
import { formatBytes } from '../utils/formatters';
import { Device } from '../types';

const Sync: React.FC = () => {
  const { devices, stats, loading, refresh } = useSyncStore();

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Environment variables for download links (Safe Access)
  const env = (import.meta as any).env || {};
  const winUrl = env.VITE_SYNC_AGENT_WIN_URL;
  const macUrl = env.VITE_SYNC_AGENT_MAC_URL;
  const linuxUrl = env.VITE_SYNC_AGENT_LINUX_URL;

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            Sync Folder <span className="text-xs bg-brand-100 dark:bg-brand-900 text-brand-700 dark:text-brand-300 px-2 py-0.5 rounded-full font-medium">BETA</span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Automatically upload files from your computer using the Sync Agent.</p>
        </div>
        <button 
          onClick={() => refresh()}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-2 px-3 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-brand-600 dark:hover:text-brand-400 hover:border-brand-200 dark:hover:border-brand-700 transition-colors disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh Status
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Devices & Activity */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Stats Card (Optional) */}
          {stats && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg"><CheckCircle size={20} /></div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Total Synced</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{stats.totalSyncedFiles} files</p>
                </div>
              </div>
              <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-lg"><HardDrive size={20} /></div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Total Size</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{formatBytes(stats.totalSyncedSize)}</p>
                </div>
              </div>
              <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 rounded-lg"><RefreshCw size={20} /></div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Active Uploads</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{stats.activeUploads}</p>
                </div>
              </div>
            </div>
          )}

          {/* Connected Devices */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Monitor size={18} className="text-gray-500 dark:text-gray-400" />
                Connected Devices
              </h3>
              <span className="text-xs text-gray-400 dark:text-gray-500 font-medium">{devices.length} Devices</span>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading && devices.length === 0 ? (
                // Skeleton
                [1, 2].map((i) => (
                  <div key={i} className="p-6 animate-pulse flex items-start gap-4">
                    <div className="w-12 h-12 bg-gray-200 dark:bg-gray-800 rounded-lg"></div>
                    <div className="flex-1 space-y-2">
                      <div className="w-1/3 h-4 bg-gray-200 dark:bg-gray-800 rounded"></div>
                      <div className="w-1/2 h-3 bg-gray-200 dark:bg-gray-800 rounded"></div>
                    </div>
                  </div>
                ))
              ) : devices.length > 0 ? (
                devices.map((device) => (
                  <DeviceCard key={device.id} device={device} />
                ))
              ) : (
                // Empty State
                <div className="p-10 flex flex-col items-center text-center">
                  <div className="w-16 h-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4 text-gray-400 dark:text-gray-500">
                    <Laptop size={32} />
                  </div>
                  <h4 className="text-gray-900 dark:text-white font-medium mb-1">No devices connected yet</h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm">
                    Install the Sync Agent on your computer to link it with your account and start syncing files.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column - Download & Info */}
        <div className="space-y-6">
          
          {/* Download Card */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 rounded-lg">
                <Download size={20} />
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white">Download Agent</h3>
            </div>
            
            <div className="space-y-3">
              <DownloadButton 
                label="Windows" 
                icon={<Monitor size={18} />} 
                url={winUrl} 
                comingSoon={!winUrl}
              />
              <DownloadButton 
                label="macOS" 
                icon={<Apple size={18} />} 
                url={macUrl} 
                comingSoon={!macUrl}
              />
              <DownloadButton 
                label="Linux" 
                icon={<Terminal size={18} />} 
                url={linuxUrl} 
                comingSoon={!linuxUrl}
              />
            </div>
          </div>

          {/* How it Works */}
          <div className="bg-indigo-900 dark:bg-indigo-950 rounded-xl shadow-sm p-6 text-white relative overflow-hidden border border-indigo-800">
            {/* Background Pattern */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-xl"></div>
            
            <h3 className="font-semibold mb-4 relative z-10">How Sync Works</h3>
            <ul className="space-y-3 text-sm text-indigo-100 relative z-10">
              <li className="flex items-start gap-2">
                <span className="mt-1 w-1.5 h-1.5 bg-indigo-400 rounded-full shrink-0" />
                <span>Watches a selected folder on your device</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 w-1.5 h-1.5 bg-indigo-400 rounded-full shrink-0" />
                <span>Uploads new & changed files automatically</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 w-1.5 h-1.5 bg-indigo-400 rounded-full shrink-0" />
                <span>Resumes interrupted uploads</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 w-1.5 h-1.5 bg-indigo-400 rounded-full shrink-0" />
                <span>Runs quietly in background</span>
              </li>
            </ul>
            
            <div className="mt-6 pt-4 border-t border-indigo-800/50 text-xs text-indigo-300">
              * Requires installing the desktop agent on your machine.
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

const DeviceCard: React.FC<{ device: Device }> = ({ device }) => {
  const isOnline = device.status === 'online';
  
  return (
    <div className="p-6 flex flex-col sm:flex-row gap-4 sm:items-center hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors">
      {/* Icon & Status */}
      <div className="relative shrink-0">
        <div className="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center text-gray-600 dark:text-gray-400">
          {device.platform === 'mac' ? <Apple size={24} /> : 
           device.platform === 'linux' ? <Terminal size={24} /> : 
           <Monitor size={24} />}
        </div>
        <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-gray-900 ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`} title={device.status} />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate">{device.name}</h4>
          {device.version && (
             <span className="text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700">v{device.version}</span>
          )}
        </div>
        
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
           <span className="capitalize">{device.platform}</span>
           <span className="flex items-center gap-1">
             <Clock size={12} /> 
             {isOnline ? 'Active now' : `Last seen ${device.lastSeen}`}
           </span>
        </div>

        {device.watchedFolder && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 px-2 py-1 rounded w-fit max-w-full">
            <Folder size={12} className="text-gray-400 dark:text-gray-500 shrink-0" />
            <span className="truncate font-mono">{device.watchedFolder}</span>
          </div>
        )}
      </div>

      {/* Activity Badge */}
      <div className="shrink-0">
        {device.currentActivity === 'uploading' ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300">
            <RefreshCw size={12} className="animate-spin" />
            Syncing...
          </span>
        ) : device.currentActivity === 'error' ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300">
            <AlertCircle size={12} />
            Error
          </span>
        ) : (
           <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
            Idle
          </span>
        )}
      </div>
    </div>
  );
};

const DownloadButton: React.FC<{ 
  label: string; 
  icon: React.ReactNode; 
  url?: string; 
  comingSoon?: boolean;
}> = ({ label, icon, url, comingSoon }) => {
  return (
    <a 
      href={url || '#'}
      onClick={(e) => comingSoon && e.preventDefault()}
      className={`
        flex items-center justify-between w-full p-3 rounded-lg border transition-all
        ${comingSoon 
          ? 'bg-gray-50 dark:bg-gray-800 border-gray-100 dark:border-gray-800 text-gray-400 dark:text-gray-500 cursor-not-allowed' 
          : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-200 hover:border-brand-300 dark:hover:border-brand-600 hover:shadow-sm hover:text-brand-600 dark:hover:text-brand-400'}
      `}
    >
      <div className="flex items-center gap-3">
        {icon}
        <span className="font-medium text-sm">{label}</span>
      </div>
      {comingSoon ? (
        <span className="text-[10px] font-semibold bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded text-gray-400 dark:text-gray-500">SOON</span>
      ) : (
        <Download size={16} />
      )}
    </a>
  );
};

export default Sync;