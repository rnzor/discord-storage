import React from 'react';
import { useAppStore } from '../../store/appStore';
import UploadCard from './UploadCard';

const UploadQueue: React.FC = () => {
  const { uploads, removeUpload } = useAppStore();

  if (uploads.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-sm font-medium text-gray-700">
          Uploads ({uploads.length})
        </h3>
      </div>
      <div className="grid gap-3 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {uploads.map((upload) => (
          <UploadCard 
            key={upload.id} 
            upload={upload} 
            onCancel={removeUpload} 
          />
        ))}
      </div>
    </div>
  );
};

export default UploadQueue;