import React from 'react';
import { Download, Share2, Trash2 } from 'lucide-react';

interface FileActionsProps {
  onDownload: (e: React.MouseEvent) => void;
  onShare: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}

const FileActions: React.FC<FileActionsProps> = ({ onDownload, onShare, onDelete }) => {
  return (
    <div className="flex items-center gap-1">
      <button 
        onClick={onShare}
        className="p-2 text-gray-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/50 rounded-lg transition-colors"
        title="Share"
      >
        <Share2 size={18} />
      </button>
      <button 
        onClick={onDownload}
        className="p-2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/50 rounded-lg transition-colors"
        title="Download"
      >
        <Download size={18} />
      </button>
      <button 
        onClick={onDelete}
        className="p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/50 rounded-lg transition-colors"
        title="Delete"
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
};

export default FileActions;