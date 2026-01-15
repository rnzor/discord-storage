import React, { useState } from 'react';
import { CloudOff, File as FileIcon, Loader2, AlertTriangle, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { FileItem } from '../../types';
import FileCard from './FileCard';
import { toast } from 'react-hot-toast';

interface FileGridProps {
  onShare: (fileId: string) => void;
}

const FileGrid: React.FC<FileGridProps> = ({ onShare }) => {
  const { files, filesLoading, filesError, deleteFile, fetchFiles } = useAppStore();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleDownload = (file: FileItem) => {
    // Determine API URL based on environment or default
    const baseURL = (import.meta as any).env?.VITE_API_URL || "http://localhost:3000/api/v1";
    const downloadUrl = `${baseURL}/files/${file.id}/download`;
    
    // Open in new tab which will trigger browser download behavior
    window.open(downloadUrl, '_blank');
    toast.success('Download started');
  };

  const confirmDelete = async () => {
    if (deleteId) {
      await deleteFile(deleteId);
      setDeleteId(null);
    }
  };

  if (filesLoading && files.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="bg-white p-4 rounded-xl border border-gray-200 h-32 animate-pulse">
            <div className="w-10 h-10 bg-gray-200 rounded-lg mb-4"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }

  if (filesError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center bg-white rounded-xl border border-gray-200 border-dashed">
        <div className="bg-red-50 p-4 rounded-full mb-3">
          <CloudOff className="text-red-500" size={24} />
        </div>
        <h3 className="text-lg font-medium text-gray-900">Unable to load files</h3>
        <p className="text-gray-500 max-w-sm mt-1 mb-4">{filesError}</p>
        <button 
          onClick={() => fetchFiles()} 
          className="inline-flex items-center gap-2 text-brand-600 hover:text-brand-700 font-medium px-4 py-2 hover:bg-brand-50 rounded-lg transition-colors"
        >
          <Loader2 size={16} /> Try Again
        </button>
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-xl border border-gray-200 border-dashed">
        <div className="bg-gray-50 p-4 rounded-full mb-3">
          <FileIcon className="text-gray-400" size={32} />
        </div>
        <h3 className="text-lg font-medium text-gray-900">No files yet</h3>
        <p className="text-gray-500 max-w-sm mt-1">
          Upload files to see them here.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {files.map((file) => (
          <FileCard
            key={file.id}
            file={file}
            onShare={(f) => onShare(f.id)}
            onDownload={handleDownload}
            onDelete={(f) => setDeleteId(f.id)}
          />
        ))}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in" onClick={() => setDeleteId(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 p-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4 text-red-600">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Delete File?</h3>
              <p className="text-sm text-gray-500 mt-2 mb-6">
                Are you sure you want to delete this file? This action cannot be undone.
              </p>
              
              <div className="flex gap-3 w-full">
                <button 
                  onClick={() => setDeleteId(null)}
                  className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default FileGrid;