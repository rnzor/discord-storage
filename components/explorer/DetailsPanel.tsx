import React, { useEffect } from 'react';
import { X, CheckCircle, Clock, AlertCircle, Download, Share2, Trash2, RefreshCw } from 'lucide-react';
import { FileItem } from '../../types';
import { formatBytes, formatDate } from '../../utils/formatters';
import { useExplorerStore } from '../../store/explorerStore';
import { useAppStore } from '../../store/appStore';
import { toast } from 'react-hot-toast';

const DetailsPanel: React.FC = () => {
  const { selectedFile, isDetailsOpen, closeDetails } = useExplorerStore();
  const { deleteFile, retryUpload, uploads } = useAppStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDetailsOpen) {
        closeDetails();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isDetailsOpen, closeDetails]);

  const handleDownload = () => {
    if (!selectedFile) return;
    const baseURL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000/api/v1';
    window.open(`${baseURL}/files/${selectedFile.id}/download`, '_blank');
    toast.success('Download started');
  };

  const handleShare = () => {
    if (!selectedFile) return;
    navigator.clipboard.writeText(window.location.origin + '/share/' + selectedFile.id);
    toast.success('Share link copied');
  };

  const handleDelete = async () => {
    if (!selectedFile) return;
    await deleteFile(selectedFile.id);
    closeDetails();
    toast.success('File deleted');
  };

  const handleRetry = async () => {
    if (!selectedFile) return;
    const upload = uploads.find(u => u.fileId === selectedFile.id);
    if (upload) {
      await retryUpload(upload.id);
      toast.success('Retrying upload...');
    }
  };

  const getFileType = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return 'Image';
    if (mimeType.startsWith('video/')) return 'Video';
    if (mimeType.startsWith('audio/')) return 'Audio';
    if (mimeType.includes('pdf')) return 'PDF';
    if (mimeType.includes('zip') || mimeType.includes('rar')) return 'Archive';
    if (mimeType.includes('text') || mimeType.includes('json')) return 'Document';
    return 'File';
  };

  const statusConfig: Record<string, { icon: typeof CheckCircle; color: string; label: string }> = {
    pending: { icon: Clock, color: 'text-amber-600 dark:text-amber-400', label: 'Pending' },
    processing: { icon: Clock, color: 'text-blue-600 dark:text-blue-400', label: 'Processing' },
    completed: { icon: CheckCircle, color: 'text-green-600 dark:text-green-400', label: 'Completed' },
    failed: { icon: AlertCircle, color: 'text-red-600 dark:text-red-400', label: 'Failed' },
  };

  if (!isDetailsOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
        onClick={closeDetails}
      />

      <aside className={`
        fixed lg:static right-0 top-0 h-full w-80 shrink-0 border-l border-gray-200/50 dark:border-gray-800/50 bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl z-50 flex flex-col transition-transform duration-200 lg:transform-none
        ${isDetailsOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0 lg:w-0 lg:overflow-hidden lg:border-none'}
      `}>
        {selectedFile ? (
          <>
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200/50 dark:border-gray-800/50">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">Details</span>
              <button
                onClick={closeDetails}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
              >
                <X size={16} className="text-gray-500" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="p-4 space-y-6">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-0.5">
                    {selectedFile.name}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <span className="capitalize">{getFileType(selectedFile.mimeType)}</span>
                    <span>•</span>
                    <span>{formatBytes(selectedFile.size)}</span>
                    {(() => {
                      const StatusIcon = statusConfig[selectedFile.status]?.icon || CheckCircle;
                      return (
                        <span className={`flex items-center gap-1 ${statusConfig[selectedFile.status]?.color || statusConfig.completed.color}`}>
                          <StatusIcon size={12} />
                          {statusConfig[selectedFile.status]?.label || 'Unknown'}
                        </span>
                      );
                    })()}
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">Modified</p>
                    <p className="text-sm text-gray-900 dark:text-gray-100">
                      {selectedFile.uploadedAt ? formatDate(selectedFile.uploadedAt, 'MMM d, yyyy • h:mm a') : '-'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">Chunks</p>
                    <p className="text-sm text-gray-900 dark:text-gray-100">
                      {selectedFile.chunks || 0}
                    </p>
                  </div>

                  {selectedFile.mimeType && (
                    <div>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">Type</p>
                      <p className="text-sm text-gray-900 dark:text-gray-100">
                        {selectedFile.mimeType}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-gray-200/50 dark:border-gray-800/50 space-y-1">
              {selectedFile.status === 'failed' ? (
                <button
                  onClick={handleRetry}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <RefreshCw size={16} />
                  Retry Upload
                </button>
              ) : (
                <button
                  onClick={handleDownload}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <Download size={16} />
                  Download
                </button>
              )}
              <button
                onClick={handleShare}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-lg transition-colors"
              >
                <Share2 size={16} />
                Share link
              </button>
              <button
                onClick={handleDelete}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-sm font-medium rounded-lg transition-colors"
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center p-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Select a file to view details
            </p>
          </div>
        )}
      </aside>
    </>
  );
};

export default DetailsPanel;
