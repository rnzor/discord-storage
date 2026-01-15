import React, { useState, useRef, useEffect } from 'react';
import { Bell, HelpCircle, ExternalLink, Keyboard, Activity, Bug, ChevronUp } from 'lucide-react';
import { useActivityStore, selectUnreadCount } from '../../store/activityStore';
import ActivityDrawer from '../activity/ActivityDrawer';
import ShortcutsModal from '../help/ShortcutsModal';
import SystemStatusModal from '../help/SystemStatusModal';
import FeedbackModal from '../help/FeedbackModal';

const HeaderActions: React.FC = () => {
  const [activityOpen, setActivityOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const helpRef = useRef<HTMLDivElement>(null);
  const helpButtonRef = useRef<HTMLButtonElement>(null);
  const unreadCount = useActivityStore(selectUnreadCount);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) {
        setHelpOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivityOpen(false);
        setHelpOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleKeyboardShortcuts = () => {
    setShortcutsOpen(true);
    setHelpOpen(false);
  };

  const handleSystemStatus = () => {
    setStatusOpen(true);
    setHelpOpen(false);
  };

  const handleReportBug = () => {
    setFeedbackOpen(true);
    setHelpOpen(false);
  };

  const docsUrl = (import.meta as { env?: { VITE_DOCS_URL?: string } }).env?.VITE_DOCS_URL;

  return (
    <>
      <div className="flex items-center gap-2 sm:gap-4">
        <button
          onClick={() => setActivityOpen(true)}
          className="relative p-2 text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
          aria-label="Activity"
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-5 h-5 flex items-center justify-center bg-red-500 text-white text-xs font-bold rounded-full border-2 border-white dark:border-gray-900">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <div className="relative">
          <button
            ref={helpButtonRef}
            onClick={() => setHelpOpen(!helpOpen)}
            className="p-2 text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            aria-label="Help"
            aria-expanded={helpOpen}
            aria-haspopup="true"
          >
            <HelpCircle size={20} />
            <ChevronUp
              size={14}
              className={`absolute -bottom-1 -right-1 text-gray-400 transition-transform ${
                helpOpen ? 'rotate-0' : 'rotate-180'
              }`}
            />
          </button>

          {helpOpen && (
            <div
              ref={helpRef}
              className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 py-2 z-50 animate-in fade-in zoom-in-95 duration-100"
              role="menu"
            >
              <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Help & Support
              </div>

              {docsUrl ? (
                <a
                  href={docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  role="menuitem"
                >
                  <ExternalLink size={16} className="text-gray-400" />
                  Documentation
                </a>
              ) : (
                <div
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-400 dark:text-gray-500 cursor-not-allowed"
                  role="menuitem"
                  title="Documentation URL not configured"
                >
                  <ExternalLink size={16} />
                  Documentation
                  <span className="ml-auto text-xs bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">
                    disabled
                  </span>
                </div>
              )}

              <button
                onClick={handleKeyboardShortcuts}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left"
                role="menuitem"
              >
                <Keyboard size={16} className="text-gray-400" />
                Keyboard Shortcuts
              </button>

              <button
                onClick={handleSystemStatus}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left"
                role="menuitem"
              >
                <Activity size={16} className="text-gray-400" />
                System Status
              </button>

              <button
                onClick={handleReportBug}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left"
                role="menuitem"
              >
                <Bug size={16} className="text-gray-400" />
                Report a Bug
              </button>

              <div className="border-t border-gray-100 dark:border-gray-700 mt-2 pt-2">
                <div className="px-4 py-2 text-xs text-gray-500 dark:text-gray-400">
                  DS Storage v1.0.0
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ActivityDrawer isOpen={activityOpen} onClose={() => setActivityOpen(false)} />
      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <SystemStatusModal isOpen={statusOpen} onClose={() => setStatusOpen(false)} />
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </>
  );
};

export default HeaderActions;
