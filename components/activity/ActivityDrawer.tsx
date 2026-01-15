import React, { useEffect, useRef } from 'react';
import { X, CheckCheck, Bell } from 'lucide-react';
import { useActivityStore, selectUnreadCount } from '../../store/activityStore';
import ActivityItemRow from './ActivityItemRow';

interface ActivityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const ActivityDrawer: React.FC<ActivityDrawerProps> = ({ isOpen, onClose }) => {
  const { items, markAllRead, clear } = useActivityStore();
  const drawerRef = useRef<HTMLDivElement>(null);
  const unreadCount = useActivityStore(selectUnreadCount);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] animate-in fade-in"
        onClick={onClose}
      />

      <div
        ref={drawerRef}
        className="fixed right-0 top-0 h-full w-full max-w-sm bg-white dark:bg-gray-900 shadow-xl z-[60] flex flex-col animate-in slide-in-from-right duration-300"
        role="dialog"
        aria-modal="true"
        aria-label="Activity Center"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Bell size={20} className="text-gray-600 dark:text-gray-300" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-200">
              Activity
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-medium bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300 rounded-full">
                {unreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {items.length > 0 && (
              <button
                onClick={markAllRead}
                className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                title="Mark all as read"
              >
                <CheckCheck size={18} />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex border-b border-gray-200 dark:border-gray-800">
          <button className="flex-1 px-4 py-3 text-sm font-medium text-brand-600 dark:text-brand-400 border-b-2 border-brand-500 bg-brand-50/50 dark:bg-brand-900/10">
            Activity
          </button>
          <button className="flex-1 px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 border-b-2 border-transparent hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
            Alerts
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <div className="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-3">
                <Bell size={24} className="text-gray-400" />
              </div>
              <h3 className="text-sm font-medium text-gray-900 dark:text-gray-200">
                No activity yet
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                We'll notify you when something happens
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {items.map((item) => (
                <ActivityItemRow
                  key={item.id}
                  item={item}
                  onClose={onClose}
                />
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800">
            <button
              onClick={clear}
              className="w-full py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            >
              Clear all activity
            </button>
          </div>
        )}
      </div>
    </>
  );
};

export default ActivityDrawer;
