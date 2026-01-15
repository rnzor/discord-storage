import React, { useEffect, useRef } from 'react';
import { X, Download, Share2, Trash2, File as FileIcon, Calendar, HardDrive, Layers, CheckCircle, Clock, AlertCircle, Image, Film, Music } from 'lucide-react';
import { FileItem } from '../../types';
import { formatBytes, formatDate } from '../../utils/formatters';

interface FileDetailsDrawerProps {
  file: FileItem | null;
  isOpen: boolean;
  onClose: () => void;
  onDownload: (file: FileItem) => void;
  onShare: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
}

const FileDetailsDrawer: React.FC<FileDetailsDrawerProps> = ({ file, isOpen, onClose, onDownload, onShare, onDelete }) => {
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !file) return null;

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <Image className="text-purple-500 dark:text-purple-400" size={48} />;
    if (mimeType.startsWith('video/')) return <Film className="text-red-500 dark:text-red-400" size={48} />;
    if (mimeType.startsWith('audio/')) return <Music className="text-pink-500 dark:text-pink-400" size={48} />;
    if (mimeType.includes('pdf')) return <FileIcon className="text-orange-500 dark:text-orange-400" size={48} />;
    if (mimeType.includes('zip') || mimeType.includes('rar')) return <FileIcon className="text-yellow-500 dark:text-yellow-400" size={48} />;
    if (mimeType.includes('json') || mimeType.includes('javascript') || mimeType.includes('html')) return <FileIcon className="text-blue-500 dark:text-blue-400" size={48} />;
    return <FileIcon className="text-gray-400 dark:text-gray-500" size={48} />;
  };

  const statusConfig = {
    pending: { icon: Clock, color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20', label: 'Pending' },
    processing: { icon: Clock, color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20', label: 'Processing' },
    completed: { icon: CheckCircle, color: 'text-green-500 bg-green-50 dark:bg-green-900/20', label: 'Completed' },
    failed: { icon: AlertCircle, color: 'text-red-500 bg-red-50 dark:bg-red-900/20', label: 'Failed' },
  };

  const status = statusConfig[file.status] || statusConfig.pending;
  const StatusIcon = status.icon;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 animate-in fade-in"
        onClick={onClose}
      />

      <div
        ref={drawerRef}
        className="fixed right-0 top-0 h-full w-full max-w-md bg-white dark:bg-gray-900 shadow-xl z-50 flex flex-col animate-in slide-in-from-right duration-300"
        role="dialog"
        aria-modal="true"
        aria-label="File Details"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-200">File Details</h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-xl mb-4">
                {getFileIcon(file.mimeType)}
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-200 mb-2 break-all px-2">
                {file.name}
              </h3>
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${status.color}`}>
                <StatusIcon size={14} />
                {status.label}
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <HardDrive size={18} className="text-gray-400" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">Size</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-200">
                    {formatBytes(file.size)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Calendar size={18} className="text-gray-400" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">Uploaded</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-200">
                    {file.uploadedAt ? formatDate(file.uploadedAt, 'MMM d, yyyy h:mm a') : 'Unknown'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Layers size={18} className="text-gray-400" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">Chunks</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-200">
                    {file.chunks}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => onDownload(file)}
                  className="flex flex-col items-center gap-2 p-4 bg-brand-50 dark:bg-brand-900/20 hover:bg-brand-100 dark:hover:bg-brand-900/30 rounded-xl transition-colors"
                >
                  <Download size={24} className="text-brand-600 dark:text-brand-400" />
                  <span className="text-xs font-medium text-brand-700 dark:text-brand-300">Download</span>
                </button>
                <button
                  onClick={() => onShare(file)}
                  className="flex flex-col items-center gap-2 p-4 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-xl transition-colors"
                >
                  <Share2 size={24} className="text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-medium text-blue-700 dark:text-blue-300">Share</span>
                </button>
                <button
                  onClick={() => {
                    onDelete(file);
                    onClose();
                  }}
                  className="flex flex-col items-center gap-2 p-4 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-xl transition-colors"
                >
                  <Trash2 size={24} className="text-red-600 dark:text-red-400" />
                  <span className="text-xs font-medium text-red-700 dark:text-red-300">Delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default FileDetailsDrawer;
