import React from 'react';
import { Menu, Search, Bell, HelpCircle } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useAppStore } from '../store/appStore';

const Header: React.FC = () => {
  const { toggleSidebar } = useStore();
  const { searchQuery, setSearchQuery } = useAppStore();

  return (
    <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-10 transition-colors duration-300">
      <div className="flex items-center gap-4">
        <button 
          onClick={toggleSidebar}
          className="lg:hidden p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          aria-label="Toggle Menu"
        >
          <Menu size={20} />
        </button>
        
        {/* Search Bar */}
        <div className="hidden sm:flex items-center relative max-w-md w-full">
          <Search className="absolute left-3 text-gray-400 dark:text-gray-500" size={18} />
          <input 
            type="text" 
            placeholder="Search files..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-800 border-none rounded-full text-sm w-64 focus:ring-2 focus:ring-brand-500 dark:focus:ring-brand-500 focus:bg-white dark:focus:bg-gray-800 dark:text-gray-200 transition-all outline-none placeholder-gray-400 dark:placeholder-gray-500"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <button className="p-2 text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors relative">
          <Bell size={20} />
          <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-gray-900"></span>
        </button>
        <button className="p-2 text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
          <HelpCircle size={20} />
        </button>
      </div>
    </header>
  );
};

export default Header;