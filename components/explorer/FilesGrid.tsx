import React, { useMemo, useState } from 'react';
import { File as FileIcon, Download, Share2, Trash2, RefreshCw, AlertCircle, Image, Film, FileText, Music, File, Check, Star } from 'lucide-react';
import { FileItem } from '../../types';
import { formatBytes, formatDate } from '../../utils/formatters';
import SectionHeader from '../shared/SectionHeader';
import { useExplorerStore } from '../../store/explorerStore';
import { useAppStore } from '../../store/appStore';
import { toast } from 'react-hot-toast';

interface FilesGridProps {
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

const FilesGrid: React.FC<FilesGridProps> = ({ 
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
  const { filesLoading, filesError, searchQuery, setSearchQuery, startUpload, retryUpload, uploads } = useAppStore();
  const { selectedFile } = useExplorerStore();
  const [hoveredFile, setHoveredFile] = useState<string | null>(null);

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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-100/50 dark:bg-gray-800/30 rounded-lg animate-shimmer" />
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {displayFiles.map((file, index) => (
          <div
            key={file.id}
            onClick={(e) => onFileClick(file, e.ctrlKey || e.metaKey || e.shiftKey)}
            onContextMenu={(e) => onFileRightClick(e, file)}
            onMouseEnter={() => setHoveredFile(file.id)}
            onMouseLeave={() => setHoveredFile(null)}
            className={`
              relative p-4 rounded-lg border transition-all duration-150 cursor-pointer
              ${isSelected(file.id)
                ? 'border-brand-500 dark:border-brand-500 bg-brand-50/50 dark:bg-brand-900/10'
                : 'border-gray-200/50 dark:border-gray-800/50 hover:border-gray-300 dark:hover:border-gray-700 hover:bg-gray-50/50 dark:hover:bg-gray-900/50'
              }
              ${file.status === 'failed' ? 'border-red-200 dark:border-red-800/50' : ''}
              ${focusedIndex === index ? 'ring-2 ring-brand-500 ring-offset-2 dark:ring-offset-gray-900' : ''}
            `}
            tabIndex={0}
          >
            {isSelected(file.id) && (
              <div className="absolute top-2 left-2 w-5 h-5 bg-brand-500 rounded-full flex items-center justify-center z-10">
                <Check size={12} className="text-white" />
              </div>
            )}

            {file.status === 'failed' && (
              <div className="absolute top-2 right-2">
                <div className="flex items-center gap-1 px-2 py-0.5 bg-red-100 dark:bg-red-900/30 rounded-full">
                  <AlertCircle size={12} className="text-red-600 dark:text-red-400" />
                  <span className="text-xs font-medium text-red-600 dark:text-red-400">Failed</span>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3 pr-16">
              <div className={`p-2 rounded-lg bg-gray-100 dark:bg-gray-800 ${getFileIcon(file.mimeType).color}`}>
                {(() => {
                  const { icon: Icon } = getFileIcon(file.mimeType);
                  return <Icon size={20} />;
                })()}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                  {file.name}
                </p>

                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <span className="capitalize">{getFileType(file.mimeType)}</span>
                  <span>•</span>
                  <span>{formatBytes(file.size)}</span>
                  {file.uploadedAt && (
                    <>
                      <span>•</span>
                      <span>{formatDate(file.uploadedAt, 'MMM d')}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {hoveredFile === file.id && (
              <div className="absolute top-2 right-2 flex items-center gap-1 bg-white/90 dark:bg-gray-800/90 rounded-lg shadow-sm p-1">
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
  );
};

export default FilesGrid;
