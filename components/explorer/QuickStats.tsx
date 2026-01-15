import React from 'react';
import { Image, Film, FileText, Archive, Folder } from 'lucide-react';
import { FileItem } from '../../types';
import { getFileTypeCounts } from '../../store/filterStore';

interface QuickStatsProps {
  files: FileItem[];
}

const QuickStats: React.FC<QuickStatsProps> = ({ files }) => {
  const counts = getFileTypeCounts(files);

  const stats = [
    { label: 'Total', count: counts.all, icon: Folder, color: 'text-gray-600 dark:text-gray-400' },
    { label: 'Images', count: counts.images, icon: Image, color: 'text-purple-600 dark:text-purple-400' },
    { label: 'Videos', count: counts.videos, icon: Film, color: 'text-red-600 dark:text-red-400' },
    { label: 'Docs', count: counts.documents, icon: FileText, color: 'text-blue-600 dark:text-blue-400' },
    { label: 'Archives', count: counts.archives, icon: Archive, color: 'text-amber-600 dark:text-amber-400' },
  ];

  return (
    <div className="flex flex-wrap items-center gap-3 px-1">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex items-center gap-2 px-3 py-1.5 bg-gray-100/50 dark:bg-gray-800/50 rounded-full"
        >
          <stat.icon size={14} className={stat.color} />
          <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
            {stat.label}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {stat.count}
          </span>
        </div>
      ))}
    </div>
  );
};

export default QuickStats;
