import React from 'react';
import { Menu, Search } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useAppStore } from '../store/appStore';
import HeaderActions from './header/HeaderActions';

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
        <HeaderActions />
      </div>
    </header>
  );
};

export default Header;