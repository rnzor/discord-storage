import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import Sidebar from '../Sidebar';
import ExplorerHeader from './ExplorerHeader';
import ExplorerToolbar from './ExplorerToolbar';
import FilterBar from './FilterBar';
import QuickStats from './QuickStats';
import FilesGrid from './FilesGrid';
import FilesList from './FilesList';
import DetailsPanel from './DetailsPanel';
import ContextMenu from './ContextMenu';
import { useExplorerStore } from '../../store/explorerStore';
import { useAppStore } from '../../store/appStore';
import { useFilterStore, filterFiles, FileType, FileStatus } from '../../store/filterStore';
import { useSelectionStore } from '../../store/filterStore';
import { FileItem } from '../../types';
import { toast } from 'react-hot-toast';

const ExplorerLayout: React.FC = () => {
  const { viewMode, selectFile, selectedFile, closeDetails } = useExplorerStore();
  const { fetchFiles, fetchStats, files, deleteFile } = useAppStore();
  const { filterType, filterStatus, sortBy } = useFilterStore();
  const { selectedIds, selectSingle, selectMultiple, selectRange, clearSelection, isSelected } = useSelectionStore();
  const { kind, status } = useParams<{ kind?: string; status?: string }>();
  const [searchParams] = useSearchParams();
  const [contextMenu, setContextMenu] = useState<{ file: FileItem; x: number; y: number } | null>(null);

  useEffect(() => {
    fetchFiles(true);
    fetchStats();
  }, [fetchFiles, fetchStats]);

  const effectiveFilterType = useMemo<FileType>(() => {
    if (kind) return kind as FileType;
    const urlType = searchParams.get('type') as FileType | null;
    return urlType || filterType;
  }, [kind, searchParams, filterType]);

  const effectiveFilterStatus = useMemo<FileStatus>(() => {
    if (status) return status as FileStatus;
    const urlStatus = searchParams.get('status') as FileStatus | null;
    return urlStatus || filterStatus;
  }, [status, searchParams, filterStatus]);

  const effectiveSortBy = useMemo(() => {
    const urlSort = searchParams.get('sort') as any;
    return urlSort || sortBy;
  }, [searchParams, sortBy]);

  const filteredFiles = useMemo(() => {
    const allFiles = files || [];
    const noFilters = effectiveFilterType === 'all' && effectiveFilterStatus === 'all';
    
    if (noFilters) {
      return filterFiles(allFiles, {
        filterType: 'all',
        filterStatus: 'all',
        sortBy: effectiveSortBy,
      });
    }
    
    return filterFiles(allFiles, {
      filterType: effectiveFilterType,
      filterStatus: effectiveFilterStatus,
      sortBy: effectiveSortBy,
    });
  }, [files, effectiveFilterType, effectiveFilterStatus, effectiveSortBy]);

  const fileIds = useMemo(() => filteredFiles.map(f => f.id), [filteredFiles]);
  const focusedIndex = useState<number>(-1)[0];
  const setFocusedIndex = useState<number>(-1)[1];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (filteredFiles.length === 0) return;

      const currentIndex = focusedIndex >= 0 ? focusedIndex : 
        selectedFile ? fileIds.indexOf(selectedFile.id) : -1;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          const nextIndex = currentIndex < filteredFiles.length - 1 
            ? currentIndex + 1 
            : 0;
          setFocusedIndex(nextIndex);
          if (!e.shiftKey) {
            selectSingle(filteredFiles[nextIndex].id);
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          const prevIndex = currentIndex > 0 
            ? currentIndex - 1 
            : filteredFiles.length - 1;
          setFocusedIndex(prevIndex);
          if (!e.shiftKey) {
            selectSingle(filteredFiles[prevIndex].id);
          }
          break;
        case 'Enter':
          e.preventDefault();
          if (currentIndex >= 0 && filteredFiles[currentIndex]) {
            const file = filteredFiles[currentIndex];
            selectFile(file);
            if (file.mimeType.startsWith('image/') || file.mimeType.startsWith('video/')) {
              toast.success('Press Space for preview');
            }
          }
          break;
        case ' ':
          e.preventDefault();
          if (currentIndex >= 0 && filteredFiles[currentIndex]) {
            const file = filteredFiles[currentIndex];
            if (file.mimeType.startsWith('image/') || file.mimeType.startsWith('video/')) {
              toast('Preview: ' + file.name);
            }
          }
          break;
        case 'Escape':
          closeDetails();
          clearSelection();
          setFocusedIndex(-1);
          break;
        case 'a':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            selectAll(fileIds);
          }
          break;
        case 'Delete':
        case 'Backspace':
          if (selectedIds.size > 0) {
            e.preventDefault();
            handleBulkDelete();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredFiles, focusedIndex, selectedFile, selectedIds, fileIds]);

  const selectAll = (ids: string[]) => {
    const { selectAll: selectAllAction } = useSelectionStore.getState();
    selectAllAction(ids);
    toast.success(`${ids.length} files selected`);
  };

  const handleBulkDelete = async () => {
    const confirmDelete = window.confirm(`Delete ${selectedIds.size} files?`);
    if (!confirmDelete) return;

    for (const id of selectedIds) {
      await deleteFile(id);
    }
    clearSelection();
    toast.success(`Deleted ${selectedIds.size} files`);
  };

  const handleFileClick = (file: FileItem, multi: boolean = false) => {
    if (multi) {
      selectMultiple(file.id, true);
    } else {
      selectSingle(file.id);
    }
    selectFile(file);
  };

  const handleFileRightClick = (e: React.MouseEvent, file: FileItem) => {
    e.preventDefault();
    setContextMenu({ file, x: e.clientX, y: e.clientY });
  };

  const handleContextMenuAction = (action: 'download' | 'share' | 'delete' | 'star' | 'preview' | 'rename', file: FileItem) => {
    switch (action) {
      case 'download':
        const baseURL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000/api/v1';
        window.open(`${baseURL}/files/${file.id}/download`, '_blank');
        toast.success('Download started');
        break;
      case 'share':
        navigator.clipboard.writeText(window.location.origin + '/share/' + file.id);
        toast.success('Share link copied');
        break;
      case 'delete':
        deleteFile(file.id);
        toast.success('File deleted');
        break;
      case 'star':
        toast.success('File starred');
        break;
      case 'preview':
        toast('Preview: ' + file.name);
        break;
      case 'rename':
        const newName = window.prompt('Enter new name:', file.name);
        if (newName && newName !== file.name) {
          toast.success(`Renamed to ${newName}`);
        }
        break;
    }
  };

  const getViewTitle = () => {
    if (kind === 'images') return 'Images';
    if (kind === 'videos') return 'Videos';
    if (kind === 'documents') return 'Documents';
    if (kind === 'archives') return 'Archives';
    if (status === 'failed') return 'Failed Uploads';
    return 'All Files';
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-950">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-hidden">
        <ExplorerHeader />
        <ExplorerToolbar viewTitle={getViewTitle()} />

        <FilterBar />

        <div className="flex-1 overflow-y-auto p-6">
          <QuickStats files={files} />

          {selectedIds.size > 0 && (
            <div className="mb-4 flex items-center justify-between px-2 py-2 bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 rounded-lg">
              <span className="text-sm font-medium text-brand-700 dark:text-brand-300">
                {selectedIds.size} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => clearSelection()}
                  className="px-3 py-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:bg-brand-100 dark:hover:bg-brand-800 rounded transition-colors"
                >
                  Clear
                </button>
                <button
                  onClick={handleBulkDelete}
                  className="px-3 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded transition-colors"
                >
                  Delete All
                </button>
              </div>
            </div>
          )}

          {viewMode === 'grid' ? (
            <FilesGrid
              files={filteredFiles}
              selectedIds={selectedIds}
              isSelected={isSelected}
              focusedIndex={focusedIndex}
              emptyTitle={
                status === 'failed'
                  ? 'No failed uploads'
                  : kind === 'images'
                  ? 'No images yet'
                  : kind === 'videos'
                  ? 'No videos yet'
                  : kind === 'documents'
                  ? 'No documents yet'
                  : kind === 'archives'
                  ? 'No archives yet'
                  : 'No files yet'
              }
              emptyMessage={
                status === 'failed'
                  ? 'Nice! All uploads completed successfully.'
                  : kind === 'images'
                  ? 'Upload your first image to get started.'
                  : kind === 'videos'
                  ? 'Upload your first video to get started.'
                  : kind === 'documents'
                  ? 'Upload your first document to get started.'
                  : kind === 'archives'
                  ? 'Upload your first archive to get started.'
                  : 'Upload files to get started.'
              }
              onFileClick={handleFileClick}
              onFileRightClick={handleFileRightClick}
              onContextMenuAction={handleContextMenuAction}
            />
          ) : (
            <FilesList
              files={filteredFiles}
              selectedIds={selectedIds}
              isSelected={isSelected}
              focusedIndex={focusedIndex}
              emptyTitle={
                status === 'failed'
                  ? 'No failed uploads'
                  : kind === 'images'
                  ? 'No images yet'
                  : kind === 'videos'
                  ? 'No videos yet'
                  : kind === 'documents'
                  ? 'No documents yet'
                  : kind === 'archives'
                  ? 'No archives yet'
                  : 'No files yet'
              }
              emptyMessage={
                status === 'failed'
                  ? 'Nice! All uploads completed successfully.'
                  : kind === 'images'
                  ? 'Upload your first image to get started.'
                  : kind === 'videos'
                  ? 'Upload your first video to get started.'
                  : kind === 'documents'
                  ? 'Upload your first document to get started.'
                  : kind === 'archives'
                  ? 'Upload your first archive to get started.'
                  : 'Upload files to get started.'
              }
              onFileClick={handleFileClick}
              onFileRightClick={handleFileRightClick}
              onContextMenuAction={handleContextMenuAction}
            />
          )}
        </div>
      </main>

      <DetailsPanel />
      <ContextMenu
        file={contextMenu?.file || null}
        position={contextMenu ? { x: contextMenu.x, y: contextMenu.y } : null}
        onClose={() => setContextMenu(null)}
        onDownload={(f) => handleContextMenuAction('download', f)}
        onShare={(f) => handleContextMenuAction('share', f)}
        onDelete={(f) => handleContextMenuAction('delete', f)}
        onStar={(f) => handleContextMenuAction('star', f)}
        onPreview={(f) => handleContextMenuAction('preview', f)}
        onRename={(f) => handleContextMenuAction('rename', f)}
      />
    </div>
  );
};

export default ExplorerLayout;
