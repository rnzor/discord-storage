import React from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, Plus, AlertTriangle, WifiOff } from 'lucide-react';
import { formatBytes } from '../../utils/formatters';
import { useIsOnline } from '../../hooks/useOffline';

interface DropZoneProps {
  onFilesDropped: (files: File[]) => void;
  disabled?: boolean;
}

const DropZone: React.FC<DropZoneProps> = ({ onFilesDropped, disabled = false }) => {
  const isOnline = useIsOnline();
  const effectiveDisabled = disabled || !isOnline;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: onFilesDropped,
    disabled: effectiveDisabled,
    multiple: true
  });

  return (
    <div 
      {...getRootProps()} 
      className={`
        relative overflow-hidden rounded-xl border-2 border-dashed transition-all duration-300 p-8 text-center cursor-pointer group
        ${effectiveDisabled 
          ? 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 cursor-not-allowed opacity-75' 
          : isDragActive 
            ? 'bg-brand-50 dark:bg-brand-900/30 border-brand-500 scale-[1.01] ring-4 ring-brand-500/10 dark:ring-brand-500/20' 
            : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 hover:border-brand-400 dark:hover:border-brand-600 hover:bg-gray-50/50 dark:hover:bg-gray-800/50 hover:shadow-sm'}
      `}
    >
      <input {...getInputProps()} />
      
      <div className="flex flex-col items-center justify-center gap-4 relative z-10">
        <div className={`
          w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300
          ${effectiveDisabled 
            ? 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500' 
            : isDragActive 
              ? 'bg-brand-100 dark:bg-brand-900 text-brand-600 dark:text-brand-400 scale-110 shadow-lg shadow-brand-200 dark:shadow-brand-900/50' 
              : 'bg-gray-50 dark:bg-gray-800 text-brand-600 dark:text-brand-400 group-hover:bg-brand-50 dark:group-hover:bg-brand-900/30 group-hover:scale-105 group-hover:shadow-md'}
        `}>
          {!isOnline ? (
            <WifiOff size={32} />
          ) : effectiveDisabled ? (
            <AlertTriangle size={32} />
          ) : (
            <UploadCloud 
              size={32} 
              className={`transition-transform duration-300 ${isDragActive ? 'animate-bounce' : ''}`} 
            />
          )}
        </div>

        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white transition-colors group-hover:text-brand-700 dark:group-hover:text-brand-300">
            {!isOnline 
              ? 'You\'re offline' 
              : effectiveDisabled 
                ? 'Upload limit reached' 
                : isDragActive 
                  ? 'Drop files here' 
                  : 'Click or drag files to upload'}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto group-hover:text-gray-600 dark:group-hover:text-gray-300 transition-colors">
            {!isOnline 
              ? 'Check your connection to upload files.'
              : effectiveDisabled 
                ? 'Please wait for current uploads to finish.'
                : 'Support for images, videos, documents and archives.'}
          </p>
        </div>

        {!isOnline && (
          <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-lg">
            Uploads will start automatically when you're back online
          </p>
        )}

        {!effectiveDisabled && isOnline && (
          <button className="bg-brand-600 hover:bg-brand-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-all shadow-sm group-hover:shadow-md group-hover:translate-y-[-1px] mt-2">
            Select Files
          </button>
        )}
      </div>

      <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.1] bg-[radial-gradient(#3850f5_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
    </div>
  );
};

export default DropZone;