import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HardDrive, File as FileIcon, Image, Film, Share2, X, Loader2, ArrowUpDown, ChevronDown, CloudOff, Search } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { formatBytes } from '../utils/formatters';
import { toast } from 'react-hot-toast';
import { SortOption } from '../types';
import DropZone from '../components/Upload/DropZone';
import UploadQueue from '../components/Upload/UploadQueue';
import ShareModal from '../components/Modals/ShareModal';
import FileCard from '../components/FileList/FileCard';

const Dashboard: React.FC = () => {
  const { 
    files, filesLoading, uploads, fetchFiles, startUpload,
    searchQuery, sortOption, setSortOption,
    loadMore, hasMore, fetchStats, stats
  } = useAppStore();
  const [shareModalFileId, setShareModalFileId] = useState<string | null>(null);

  useEffect(() => {
    fetchFiles(true); // Initial load (reset)
    fetchStats();
  }, [fetchFiles, fetchStats]);

  const activeUploadsCount = uploads.filter(u => u.status === 'uploading').length;
  const isUploadDisabled = activeUploadsCount >= 3;

  const handleFilesDropped = useCallback(async (acceptedFiles: File[]) => {
    if (isUploadDisabled) {
      toast.error('Too many active uploads. Please wait.');
      return;
    }
    
    const filesToUpload = acceptedFiles.slice(0, 3 - activeUploadsCount);
    
    if (filesToUpload.length < acceptedFiles.length) {
       toast('Some files were skipped due to upload limit (max 3 concurrent).', { icon: '⚠️' });
    }

    for (const file of filesToUpload) {
      try {
        await startUpload(file);
      } catch (err: any) {
        console.error("Trigger upload error", err);
      }
    }
  }, [startUpload, isUploadDisabled, activeUploadsCount]);

  const handleShare = (id: string) => {
    setShareModalFileId(id);
  };

  // Client-side filtering as requested
  const filteredFiles = useMemo(() => {
    if (!searchQuery) return files;
    return files.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [files, searchQuery]);

  // Derived stats
  const totalSize = stats?.totalSize ?? files.reduce((acc, f) => acc + f.size, 0);
  const totalFilesCount = stats?.totalFiles ?? files.length;
  const imageCount = files.filter(f => f.mimeType.startsWith('image/')).length;
  const videoCount = files.filter(f => f.mimeType.startsWith('video/')).length;
  
  // Storage progress (Hardcoded 100GB limit as per UI)
  const maxStorage = 100 * 1024 * 1024 * 1024;
  const storageProgress = (totalSize / maxStorage) * 100;

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Manage your files and recent activity.</p>
        </div>
      </div>

      {/* Upload Section */}
      <div className="space-y-4">
        <DropZone onFilesDropped={handleFilesDropped} disabled={isUploadDisabled} />
        <UploadQueue />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Storage Used" 
          value={formatBytes(totalSize)} 
          subtitle="of 100 GB" 
          icon={<HardDrive className="text-brand-600 dark:text-brand-400" size={24} />} 
          color="bg-brand-50 dark:bg-brand-900/20"
          progress={storageProgress}
        />
        <StatCard 
          title="Total Files" 
          value={totalFilesCount.toString()} 
          subtitle="All types" 
          icon={<FileIcon className="text-blue-600 dark:text-blue-400" size={24} />} 
          color="bg-blue-50 dark:bg-blue-900/20"
        />
        <StatCard 
          title="Images" 
          value={imageCount.toString()} 
          subtitle="Photos (Visible)" 
          icon={<Image className="text-purple-600 dark:text-purple-400" size={24} />} 
          color="bg-purple-50 dark:bg-purple-900/20"
        />
        <StatCard 
          title="Videos" 
          value={videoCount.toString()} 
          subtitle="Clips (Visible)" 
          icon={<Film className="text-orange-600 dark:text-orange-400" size={24} />} 
          color="bg-orange-50 dark:bg-orange-900/20"
        />
      </div>

      {/* Files List Header & Controls */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
             <h2 className="font-semibold text-gray-900 dark:text-white">Your Files</h2>
             {filesLoading && <Loader2 className="animate-spin text-brand-600 dark:text-brand-400" size={18} />}
          </div>
          
          <div className="flex items-center gap-3">
            <div className="relative group">
               <button className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <ArrowUpDown size={16} />
                  <span className="capitalize">{sortOption}</span>
                  <ChevronDown size={14} className="text-gray-400" />
               </button>
               {/* Dropdown Menu */}
               <div className="absolute right-0 mt-2 w-40 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-lg shadow-lg dark:shadow-black/50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20">
                  {['newest', 'oldest', 'largest', 'smallest'].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setSortOption(opt as SortOption)}
                      className={`block w-full text-left px-4 py-2.5 text-sm capitalize hover:bg-gray-50 dark:hover:bg-gray-800 first:rounded-t-lg last:rounded-b-lg
                        ${sortOption === opt ? 'text-brand-600 dark:text-brand-400 font-medium bg-brand-50 dark:bg-brand-900/30' : 'text-gray-700 dark:text-gray-300'}
                      `}
                    >
                      {opt}
                    </button>
                  ))}
               </div>
            </div>
          </div>
        </div>
        
        {/* ModifiedFileGrid to accept props */}
        <ModifiedFileGrid files={filteredFiles} onShare={handleShare} />

        {/* Load More */}
        {hasMore && !searchQuery && (
           <div className="flex justify-center pt-4">
              <button 
                onClick={loadMore}
                disabled={filesLoading}
                className="flex items-center gap-2 px-6 py-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-full text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-brand-600 dark:hover:text-brand-400 hover:border-brand-200 dark:hover:border-brand-700 hover:shadow-sm transition-all disabled:opacity-50"
              >
                {filesLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                Load More
              </button>
           </div>
        )}
      </div>

      {/* Share Modal */}
      {shareModalFileId && (
        <ShareModal 
          file={files.find(f => f.id === shareModalFileId)!} 
          isOpen={!!shareModalFileId} 
          onClose={() => setShareModalFileId(null)} 
        />
      )}
    </div>
  );
};

// Wrapper/Modified version of FileGrid to accept props. 
const ModifiedFileGrid: React.FC<{ files: any[], onShare: (id: string) => void }> = ({ files, onShare }) => {
  const { filesLoading, filesError, deleteFile, fetchFiles, searchQuery } = useAppStore(); // Added searchQuery
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleDownload = (file: any) => {
    const baseURL = (import.meta as any).env?.VITE_API_URL || "http://localhost:3000/api/v1";
    window.open(`${baseURL}/files/${file.id}/download`, '_blank');
    toast.success('Download started');
  };

  if (filesLoading && files.length === 0) {
     return <div className="p-4 text-center text-gray-400 dark:text-gray-500">Loading...</div>; // simplified skeleton
  }

  if (filesError) {
     return <div className="text-red-500 text-center py-10">{filesError}</div>;
  }

  if (files.length === 0) {
     return (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 border-dashed">
           {searchQuery ? (
             <>
               <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-full mb-3"><Search className="text-gray-400 dark:text-gray-500" size={32} /></div>
               <h3 className="text-lg font-medium text-gray-900 dark:text-white">No files match your search</h3>
               <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Try different keywords.</p>
             </>
           ) : (
             <>
               <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-full mb-3"><FileIcon className="text-gray-400 dark:text-gray-500" size={32} /></div>
               <h3 className="text-lg font-medium text-gray-900 dark:text-white">No files yet</h3>
               <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Upload files to see them here.</p>
             </>
           )}
        </div>
     );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {files.map((file) => (
          <FileCard
            key={file.id}
            file={file}
            onShare={() => onShare(file.id)}
            onDownload={() => handleDownload(file)}
            onDelete={() => deleteFile(file.id)}
          />
        ))}
    </div>
  );
};

const StatCard: React.FC<{
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  progress?: number;
}> = ({ title, value, subtitle, icon, color, progress }) => (
  <div className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow h-full">
    <div className="flex items-start justify-between mb-4">
        <div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mt-1 tracking-tight">{value}</h3>
        </div>
        <div className={`p-3 rounded-lg ${color}`}>
            {icon}
        </div>
    </div>
    <div>
        <p className="text-xs text-gray-400 dark:text-gray-500">{subtitle}</p>
        {progress !== undefined && (
            <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-1.5 mt-2 overflow-hidden">
                <div className="bg-brand-500 dark:bg-brand-600 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(progress, 100)}%` }}></div>
            </div>
        )}
    </div>
  </div>
);

export default Dashboard;