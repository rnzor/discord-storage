import React from 'react';
import { FileIcon, Image, Film, Music, FileText, FileCode, Archive, Loader2 } from 'lucide-react';
import { FileItem } from '../../types';
import { formatBytes, formatDate } from '../../utils/formatters';
import FileActions from './FileActions';

interface FileCardProps {
  file: FileItem;
  onShare: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
  onClick?: (file: FileItem) => void;
  isDeleting?: boolean;
}

const getFileIcon = (mimeType: string) => {
  if (mimeType.startsWith('image/')) return <Image className="text-purple-500 dark:text-purple-400" size={24} />;
  if (mimeType.startsWith('video/')) return <Film className="text-red-500 dark:text-red-400" size={24} />;
  if (mimeType.startsWith('audio/')) return <Music className="text-pink-500 dark:text-pink-400" size={24} />;
  if (mimeType.includes('pdf')) return <FileText className="text-orange-500 dark:text-orange-400" size={24} />;
  if (mimeType.includes('zip') || mimeType.includes('rar')) return <Archive className="text-yellow-500 dark:text-yellow-400" size={24} />;
  if (mimeType.includes('json') || mimeType.includes('javascript') || mimeType.includes('html')) return <FileCode className="text-blue-500 dark:text-blue-400" size={24} />;
  return <FileIcon className="text-gray-400 dark:text-gray-500" size={24} />;
};

const FileCard: React.FC<FileCardProps> = ({ file, onShare, onDelete, onDownload, onClick, isDeleting }) => {
  const handleClick = () => {
    if (onClick && !isDeleting) {
      onClick(file);
    }
  };

  return (
    <div 
      onClick={handleClick}
      className={`group bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 hover:border-brand-300 dark:hover:border-brand-500 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col relative overflow-hidden cursor-pointer ${isDeleting ? 'opacity-50 pointer-events-none' : ''}`}>
      
      {/* File Status Stripe */}
      {file.status === 'processing' && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-brand-100 dark:bg-brand-900 overflow-hidden">
          <div className="h-full bg-brand-500 animate-progress origin-left w-full"></div>
        </div>
      )}

      <div className="p-4 flex flex-col h-full justify-between">
        <div className="flex items-start justify-between mb-3">
          <div className="p-2.5 bg-gray-50 dark:bg-gray-800 rounded-lg group-hover:bg-brand-50 dark:group-hover:bg-brand-900/30 transition-colors">
            {getFileIcon(file.mimeType)}
          </div>
          
          <div className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-all duration-200 absolute top-3 right-3 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm shadow-sm rounded-lg border border-gray-100 dark:border-gray-700 lg:bg-transparent lg:shadow-none lg:border-none">
            <FileActions 
              onShare={(e) => { e.stopPropagation(); onShare(file); }}
              onDownload={(e) => { e.stopPropagation(); onDownload(file); }}
              onDelete={(e) => { e.stopPropagation(); onDelete(file); }}
            />
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-200 truncate mb-1 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors" title={file.name}>
            {file.name}
          </h3>
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span>{formatBytes(file.size)}</span>
            <span>{file.uploadedAt ? formatDate(file.uploadedAt, 'MMM d') : ''}</span>
          </div>
        </div>
      </div>
      
      {/* Status Overlay if failed */}
      {file.status === 'failed' && (
        <div className="absolute inset-0 bg-white/90 dark:bg-gray-900/90 flex items-center justify-center">
          <span className="text-xs font-medium text-red-500 px-2 py-1 bg-red-50 dark:bg-red-900/30 rounded-md border border-red-100 dark:border-red-900">
            Upload Failed
          </span>
        </div>
      )}

      {/* Deleting overlay */}
      {isDeleting && (
        <div className="absolute inset-0 bg-white/80 dark:bg-gray-900/80 flex items-center justify-center">
          <Loader2 size={24} className="text-brand-500 animate-spin" />
        </div>
      )}
    </div>
  );
};

export default FileCard;