import React from 'react';
import { Bell } from 'lucide-react';
import ThemeToggle from '../theme/ThemeToggle';
import { useActivityStore, selectUnreadCount } from '../../store/activityStore';
import ActivityDrawer from '../activity/ActivityDrawer';

const ExplorerHeader: React.FC = () => {
  const [activityOpen, setActivityOpen] = React.useState(false);
  const unreadCount = useActivityStore(selectUnreadCount);

  return (
    <>
      <header className="h-14 flex items-center justify-between px-6 border-b border-gray-200/50 dark:border-gray-800/50 bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-brand-600 dark:text-brand-400">DS</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setActivityOpen(true)}
            className="relative p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
            )}
          </button>

          <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-1" />

          <ThemeToggle />
        </div>
      </header>

      <ActivityDrawer isOpen={activityOpen} onClose={() => setActivityOpen(false)} />
    </>
  );
};

export default ExplorerHeader;
