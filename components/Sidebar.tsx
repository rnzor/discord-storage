import React from 'react';
import { NavLink } from 'react-router-dom';
import { X, Clock, Image, Film, FileText, Archive, AlertCircle, Folder, Upload, RefreshCw } from 'lucide-react';
import { useStore } from '../store/useStore';

const Sidebar: React.FC = () => {
  const { isSidebarOpen, closeSidebar } = useStore();

  const savedViews = [
    { name: 'All Files', path: '/', icon: Folder },
    { name: 'Recent', path: '/recent', icon: Clock },
    { name: 'Images', path: '/type/images', icon: Image },
    { name: 'Videos', path: '/type/videos', icon: Film },
    { name: 'Documents', path: '/type/documents', icon: FileText },
    { name: 'Archives', path: '/type/archives', icon: Archive },
    { name: 'Failed', path: '/status/failed', icon: AlertCircle },
  ];

  const otherItems = [
    { name: 'Uploads', path: '/uploads', icon: Upload },
    { name: 'Sync', path: '/sync', icon: RefreshCw },
  ];

  return (
    <>
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-20 lg:hidden"
          onClick={closeSidebar}
        />
      )}

      <aside 
        className={`
          fixed inset-y-0 left-0 z-30 w-60 bg-gray-50/80 dark:bg-gray-900/80 backdrop-blur-xl border-r border-gray-200/50 dark:border-gray-800/50
          transform transition-transform duration-200 ease-out lg:translate-x-0 lg:static lg:h-full
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex flex-col h-full">
          <div className="h-14 flex items-center justify-between px-4 border-b border-gray-200/50 dark:border-gray-800/50">
            <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 font-bold">
              <span className="text-lg">DS</span>
            </div>
            <button 
              onClick={closeSidebar}
              className="lg:hidden p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          <nav className="flex-1 px-3 py-4 overflow-y-auto">
            <div className="mb-6">
              <p className="px-3 mb-2 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                Saved Views
              </p>
              <div className="space-y-0.5">
                {savedViews.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => {
                      if (window.innerWidth < 1024) closeSidebar();
                    }}
                    className={({ isActive }) => `
                      flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                      ${isActive 
                        ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100' 
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100/50 dark:hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-gray-100'}
                    `}
                  >
                    <item.icon size={17} />
                    {item.name}
                  </NavLink>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200/50 dark:border-gray-800/50">
              <div className="space-y-0.5">
                {otherItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => {
                      if (window.innerWidth < 1024) closeSidebar();
                    }}
                    className={({ isActive }) => `
                      flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                      ${isActive 
                        ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100' 
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100/50 dark:hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-gray-100'}
                    `}
                  >
                    <item.icon size={17} />
                    {item.name}
                  </NavLink>
                ))}
              </div>
            </div>
          </nav>

          <div className="p-3 border-t border-gray-200/50 dark:border-gray-800/50">
            <div className="flex items-center gap-3 px-2 py-2 rounded-lg bg-gray-100/50 dark:bg-gray-800/50">
              <div className="w-7 h-7 rounded-full bg-brand-100 dark:bg-brand-900/50 flex items-center justify-center text-brand-600 dark:text-brand-400 text-xs font-semibold">
                JD
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">John Doe</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
