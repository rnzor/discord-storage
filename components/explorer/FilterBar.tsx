import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFilterStore, FileType, FileStatus, SortOption } from '../../store/filterStore';
import { useExplorerStore } from '../../store/explorerStore';
import { ArrowUpDown, Grid, List } from 'lucide-react';

const typeOptions: { value: FileType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'images', label: 'Images' },
  { value: 'videos', label: 'Videos' },
  { value: 'documents', label: 'Docs' },
  { value: 'archives', label: 'Archives' },
];

const statusOptions: { value: FileStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'complete', label: 'Complete' },
  { value: 'uploading', label: 'Uploading' },
  { value: 'failed', label: 'Failed' },
];

const sortOptions: { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'largest', label: 'Largest' },
  { value: 'smallest', label: 'Smallest' },
];

const FilterBar: React.FC = () => {
  const { filterType, filterStatus, sortBy, setFilterType, setFilterStatus, setSortBy } = useFilterStore();
  const { viewMode, setViewMode } = useExplorerStore();
  const [searchParams] = useSearchParams();
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);

  const type = searchParams.get('type') as FileType | null;
  const status = searchParams.get('status') as FileStatus | null;

  const activeType = type || filterType;
  const activeStatus = status || filterStatus;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-3 border-b border-gray-200/50 dark:border-gray-800/50 bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded-lg">
          {typeOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilterType(opt.value)}
              className={`
                px-3 py-1.5 text-xs font-medium rounded-md transition-all
                ${activeType === opt.value
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
                }
              `}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="hidden sm:flex items-center gap-1 px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded-lg">
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilterStatus(opt.value)}
              className={`
                px-3 py-1.5 text-xs font-medium rounded-md transition-all
                ${activeStatus === opt.value
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
                }
              `}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <ArrowUpDown size={14} />
            <span className="hidden sm:inline">{sortOptions.find((o) => o.value === sortBy)?.label}</span>
          </button>

          {sortDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setSortDropdownOpen(false)}
              />
              <div className="absolute right-0 top-full mt-1 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-20 min-w-32">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setSortBy(opt.value);
                      setSortDropdownOpen(false);
                    }}
                    className={`
                      w-full text-left px-4 py-2 text-sm transition-colors
                      ${sortBy === opt.value
                        ? 'text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/20'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }
                    `}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
            aria-label="Grid view"
          >
            <Grid size={16} />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'list'
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
            aria-label="List view"
          >
            <List size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default FilterBar;
