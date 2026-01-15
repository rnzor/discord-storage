import React, { useMemo, useState } from 'react';
import { Download, Share2, Trash2, RefreshCw, AlertCircle, Image, Film, FileText, Music, File, Check, Star } from 'lucide-react';
import { FileItem } from '../../types';
import { formatBytes, formatDate } from '../../utils/formatters';
import SectionHeader from '../shared/SectionHeader';
import { useExplorerStore } from '../../store/explorerStore';
import { useAppStore } from '../../store/appStore';
import { toast } from 'react-hot-toast';

interface FilesListProps {
  files: FileItem[];
  emptyTitle: string;
  emptyMessage: string;
  onFileClick: (file: FileItem, multi: boolean) => void;
  onFileRightClick: (e: React.MouseEvent, file: FileItem) => void;
  onContextMenuAction: (action: 'download' | 'share' | 'delete' | 'star' | 'preview' | 'rename', file: FileItem) => void;
  selectedIds: Set<string>;
  isSelected: (id: string) => boolean;
  focusedIndex: number;
}

const getFileIcon = (mimeType: string) => {
  if (mimeType.startsWith('image/')) return { icon: Image, color: 'text-purple-500 dark:text-purple-400' };
  if (mimeType.startsWith('video/')) return { icon: Film, color: 'text-red-500 dark:text-red-400' };
  if (mimeType.startsWith('audio/')) return { icon: Music, color: 'text-pink-500 dark:text-pink-400' };
  if (mimeType.includes('pdf')) return { icon: FileText, color: 'text-orange-500 dark:text-orange-400' };
  if (mimeType.includes('markdown') || mimeType.includes('md')) return { icon: FileText, color: 'text-blue-500 dark:text-blue-400' };
  if (mimeType.includes('document') || mimeType.includes('word') || mimeType.includes('spreadsheet') || mimeType.includes('presentation')) {
    return { icon: FileText, color: 'text-blue-500 dark:text-blue-400' };
  }
  if (mimeType.includes('text') || mimeType.includes('json') || mimeType.includes('xml') || mimeType.includes('code')) {
    return { icon: FileText, color: 'text-gray-500 dark:text-gray-400' };
  }
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('tar') || mimeType.includes('gz') || mimeType.includes('7z')) {
    return { icon: File, color: 'text-amber-500 dark:text-amber-400' };
  }
  return { icon: File, color: 'text-gray-400 dark:text-gray-500' };
};

const getFileType = (mimeType: string) => {
  if (mimeType.startsWith('image/')) return 'Image';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType.startsWith('audio/')) return 'Audio';
  if (mimeType.includes('pdf')) return 'PDF';
  if (mimeType.includes('markdown') || mimeType.includes('md')) return 'Markdown';
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('tar')) return 'Archive';
  if (mimeType.includes('text') || mimeType.includes('json') || mimeType.includes('code') || mimeType.includes('document') || mimeType.includes('word') || mimeType.includes('spreadsheet') || mimeType.includes('presentation')) return 'Document';
  return 'File';
};

const FilesList: React.FC<FilesListProps> = ({ 
  files, 
  emptyTitle, 
  emptyMessage, 
  onFileClick,
  onFileRightClick,
  onContextMenuAction,
  selectedIds,
  isSelected,
  focusedIndex
}) => {
  const { filesLoading, filesError, searchQuery } = useAppStore();
  const { selectedFile } = useExplorerStore();
  const { uploads, retryUpload } = useAppStore();
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    if (!files || files.length === 0) return [];
    if (!searchQuery || searchQuery.trim() === '') return files;
    const query = searchQuery.toLowerCase().trim();
    if (!query) return files;
    return files.filter(f => f.name.toLowerCase().includes(query));
  }, [files, searchQuery]);

  const displayFiles = filteredFiles.length > 0 ? filteredFiles : (files || []);
  const showEmptyState = !filesLoading && files && files.length > 0 && filteredFiles.length === 0;

  const handleDownload = (file: FileItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const baseURL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000/api/v1';
    window.open(`${baseURL}/files/${file.id}/download`, '_blank');
    toast.success('Download started');
  };

  const handleShare = (file: FileItem, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(window.location.origin + '/share/' + file.id);
    toast.success('Share link copied');
  };

  const handleDelete = async (file: FileItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const { deleteFile } = useAppStore.getState();
    await deleteFile(file.id);
    toast.success('File deleted');
  };

  const handleRetry = async (file: FileItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const upload = uploads.find(u => u.fileId === file.id);
    if (upload) {
      await retryUpload(upload.id);
    }
  };

  const isStarred = (fileId: string) => {
    const saved = localStorage.getItem('ds-starred');
    if (!saved) return false;
    const starred = JSON.parse(saved);
    return starred.includes(fileId);
  };

  if (filesLoading && files.length === 0) {
    return (
      <div>
        <SectionHeader title="Files" />
        <div className="space-y-1">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-12 bg-gray-100/50 dark:bg-gray-800/30 rounded-lg animate-shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (filesError) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-gray-500 dark:text-gray-400 mb-2">Unable to load files</p>
        <p className="text-sm text-gray-400 dark:text-gray-500">{filesError}</p>
      </div>
    );
  }

  if (showEmptyState) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-gray-500 dark:text-gray-400 mb-2">{emptyTitle}</p>
        <p className="text-sm text-gray-400 dark:text-gray-500 mb-4">{emptyMessage}</p>
        <button
          onClick={() => document.querySelector<HTMLButtonElement>('button:has(span:contains("Upload"))')?.click()}
          className="px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
        >
          Upload Files
        </button>
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Files"
        action={
          <span className="text-xs text-gray-400 dark:text-gray-500">
            {displayFiles.length}
          </span>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200/50 dark:border-gray-800/50 overflow-hidden">
        <div className="hidden sm:grid grid-cols-[auto_1fr_auto_auto] gap-4 px-4 py-2.5 border-b border-gray-100/50 dark:border-gray-800/50">
          <span className="w-6" />
          <span className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">Name</span>
          <span className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">Size</span>
          <span className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">Modified</span>
        </div>

        <div className="divide-y divide-gray-100/50 dark:divide-gray-800/50">
          {displayFiles.map((file, index) => (
            <div
              key={file.id}
              onClick={(e) => onFileClick(file, e.ctrlKey || e.metaKey || e.shiftKey)}
              onContextMenu={(e) => onFileRightClick(e, file)}
              onMouseEnter={() => setHoveredRow(file.id)}
              onMouseLeave={() => setHoveredRow(null)}
              className={`
                grid grid-cols-[auto_1fr_auto_auto] gap-4 px-4 py-3 cursor-pointer transition-colors relative
                ${isSelected(file.id)
                  ? 'bg-gray-50 dark:bg-gray-800/50'
                  : 'hover:bg-gray-50/50 dark:hover:bg-gray-800/30'
                }
                ${file.status === 'failed' ? 'bg-red-50/30 dark:bg-red-900/10' : ''}
                ${focusedIndex === index ? 'ring-2 ring-brand-500 ring-inset' : ''}
              `}
              tabIndex={0}
            >
              <div className="flex items-center">
                {isSelected(file.id) ? (
                  <div className="w-5 h-5 bg-brand-500 rounded-full flex items-center justify-center">
                    <Check size={12} className="text-white" />
                  </div>
                ) : (
                  <div className="w-5 h-5 border-2 border-gray-300 dark:border-gray-600 rounded-full" />
                )}
              </div>

              {file.status === 'failed' && (
                <div className="absolute left-8 top-1/2 -translate-y-1/2 flex items-center gap-1 px-2 py-0.5 bg-red-100 dark:bg-red-900/30 rounded-full">
                  <AlertCircle size={12} className="text-red-600 dark:text-red-400" />
                  <span className="text-xs font-medium text-red-600 dark:text-red-400">Failed</span>
                </div>
              )}

              <div className="flex items-center gap-3 pl-8 sm:pl-0 min-w-0">
                <div className={`p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 flex-shrink-0 ${getFileIcon(file.mimeType).color}`}>
                  {(() => {
                    const { icon: Icon } = getFileIcon(file.mimeType);
                    return <Icon size={16} />;
                  })()}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    {file.name}
                  </span>
                  <span className="text-xs text-gray-400 dark:text-gray-500 capitalize sm:hidden">
                    {getFileType(file.mimeType)}
                  </span>
                </div>
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {formatBytes(file.size)}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {file.uploadedAt ? formatDate(file.uploadedAt, 'MMM d, yyyy') : '-'}
              </div>

              {hoveredRow === file.id && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-white dark:bg-gray-800 rounded-lg shadow-sm p-1">
                  {isStarred(file.id) ? (
                    <div className="p-1.5">
                      <Star size={14} className="text-amber-500 fill-amber-500" />
                    </div>
                  ) : null}
                  {file.status === 'failed' ? (
                    <button
                      onClick={(e) => handleRetry(file, e)}
                      className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                      title="Retry upload"
                    >
                      <RefreshCw size={14} className="text-gray-600 dark:text-gray-400" />
                    </button>
                  ) : (
                    <button
                      onClick={(e) => handleDownload(file, e)}
                      className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                      title="Download"
                    >
                      <Download size={14} className="text-gray-600 dark:text-gray-400" />
                    </button>
                  )}
                  <button
                    onClick={(e) => handleShare(file, e)}
                    className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                    title="Share"
                  >
                    <Share2 size={14} className="text-gray-600 dark:text-gray-400" />
                  </button>
                  <button
                    onClick={(e) => handleDelete(file, e)}
                    className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} className="text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default FilesList;
