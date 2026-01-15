import React, { useCallback, useRef, useEffect } from 'react';
import { Search, X, Grid, List, Upload, FolderPlus } from 'lucide-react';
import { useExplorerStore } from '../../store/explorerStore';
import { useAppStore } from '../../store/appStore';
import { useFilterStore } from '../../store/filterStore';
import { toast } from 'react-hot-toast';

interface ExplorerToolbarProps {
  viewTitle?: string;
}

const ExplorerToolbar: React.FC<ExplorerToolbarProps> = ({ viewTitle }) => {
  const { viewMode, setViewMode, breadcrumbs, setBreadcrumbs } = useExplorerStore();
  const { searchQuery, setSearchQuery, uploads, startUpload } = useAppStore();
  const { setFilterType, setFilterStatus } = useFilterStore();
  const searchRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeUploadsCount = uploads.filter(u => u.status === 'uploading').length;

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setSearchQuery('');
      searchRef.current?.blur();
    }
  };

  const handleNewFolder = useCallback(() => {
    toast('New folder feature coming soon!', { icon: '📁' });
  }, []);

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (activeUploadsCount >= 3) {
      toast.error('Too many active uploads. Please wait.');
      return;
    }

    const filesArray = Array.from(files);
    const filesToUpload = filesArray.slice(0, 3 - activeUploadsCount);

    const uploadFiles = async () => {
      for (const file of filesToUpload) {
        try {
          await startUpload(file);
        } catch (err) {
          console.error('Upload error:', err);
        }
      }
    };

    uploadFiles();
    toast.success(`Started uploading ${filesToUpload.length} file(s)`);
    e.target.value = '';
  }, [startUpload, activeUploadsCount]);

  const handleBreadcrumbClick = useCallback((index: number) => {
    if (index === breadcrumbs.length - 1) return;
    setBreadcrumbs(breadcrumbs.slice(0, index + 1));
  }, [breadcrumbs, setBreadcrumbs]);

  const handleAllFilesClick = useCallback(() => {
    setFilterType('all');
    setFilterStatus('all');
    setBreadcrumbs(['My Files']);
  }, [setFilterType, setFilterStatus, setBreadcrumbs]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === '/' || (e.metaKey || e.ctrlKey) && e.key === 'k') && document.activeElement !== searchRef.current) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200/50 dark:border-gray-800/50 bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm">
        <div className="flex-1 flex items-center gap-4 min-w-0">
          <button
            onClick={handleAllFilesClick}
            className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors flex-shrink-0"
          >
            <span className="font-medium text-gray-900 dark:text-gray-100">{viewTitle || 'All Files'}</span>
          </button>

          <div className="flex-1 relative max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              ref={searchRef}
              type="text"
              placeholder={`Search... ${window.navigator.platform?.includes('Mac') ? '⌘K' : 'Ctrl+K'}`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="w-full pl-9 pr-8 py-2 bg-gray-100/50 dark:bg-gray-800/50 border-0 rounded-lg text-sm focus:ring-2 focus:ring-brand-500/50 focus:bg-white dark:focus:bg-gray-800 transition-all outline-none placeholder-gray-400"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 ml-4">
          <button
            onClick={handleNewFolder}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <FolderPlus size={16} />
            <span className="hidden sm:inline">New</span>
          </button>

          <button
            onClick={handleUploadClick}
            disabled={activeUploadsCount >= 3}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            <Upload size={16} />
            <span className="hidden sm:inline">Upload</span>
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="*/*"
        onChange={handleFileSelect}
        className="hidden"
      />
    </>
  );
};

export default ExplorerToolbar;
