import React, { useState } from 'react';
import { FileIcon, X, CheckCircle, AlertCircle, Loader2, RefreshCw, Copy, Check } from 'lucide-react';
import { UploadItem, useAppStore } from '../../store/appStore';
import { toast } from 'react-hot-toast';

interface UploadCardProps {
  upload: UploadItem;
  onCancel: (id: string) => void;
}

const UploadCard: React.FC<UploadCardProps> = ({ upload, onCancel }) => {
  const { retryUpload } = useAppStore();
  const [copied, setCopied] = useState(false);

  const handleCopyError = async () => {
    if (upload.error) {
      try {
        await navigator.clipboard.writeText(upload.error);
        setCopied(true);
        toast.success('Error copied to clipboard');
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast.error('Failed to copy error');
      }
    }
  };

  const handleRetry = () => {
    retryUpload(upload.id);
  };

  return (
    <div className="bg-white dark:bg-gray-900 p-4 rounded-lg border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col gap-3 transition-all">
      <div className="flex items-center gap-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 
          ${upload.status === 'error' ? 'bg-red-50 dark:bg-red-900/20 text-red-500' : 
            upload.status === 'done' ? 'bg-green-50 dark:bg-green-900/20 text-green-500' : 'bg-brand-50 dark:bg-brand-900/20 text-brand-500'}`}>
          {upload.status === 'uploading' && <Loader2 size={20} className="animate-spin" />}
          {upload.status === 'done' && <CheckCircle size={20} />}
          {upload.status === 'error' && <AlertCircle size={20} />}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start mb-1">
            <h4 className="text-sm font-medium text-gray-900 dark:text-gray-200 truncate pr-2" title={upload.fileName}>
              {upload.fileName}
            </h4>
            <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">
              {upload.status === 'done' ? 'Completed' : 
               upload.status === 'error' ? 'Failed' : 
               `${upload.progress}%`}
            </span>
          </div>
          
          {upload.status === 'error' ? (
            <p className="text-xs text-red-500 truncate">{upload.error || 'Unknown error'}</p>
          ) : (
            <div className="h-1.5 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-300 ease-out 
                  ${upload.status === 'done' ? 'bg-green-500' : 'bg-brand-500'}`}
                style={{ width: `${upload.progress}%` }}
              />
            </div>
          )}
        </div>

        {upload.status === 'uploading' && (
          <button 
            onClick={() => onCancel(upload.id)}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Cancel upload"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {upload.status === 'error' && (
        <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <button
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg transition-colors"
            >
              <RefreshCw size={14} />
              Retry
            </button>
            <button
              onClick={handleCopyError}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy error'}
            </button>
          </div>
          <button
            onClick={() => onCancel(upload.id)}
            className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};

export default UploadCard;