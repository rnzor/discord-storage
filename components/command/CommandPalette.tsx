import React, { useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, Command, Home, Upload, RefreshCw, Keyboard, ArrowRight, ArrowUp, ArrowDown, Check } from 'lucide-react';
import { useCommandStore } from '../../store/commandStore';
import { useAppStore } from '../../store/appStore';

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  category: string;
  action: () => void;
}

const CommandPalette: React.FC = () => {
  const { isOpen, close, query, setQuery, selectedIndex, setSelectedIndex } = useCommandStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { fetchFiles } = useAppStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const commands: CommandItem[] = useMemo(() => [
    {
      id: 'goto-dashboard',
      title: 'Go to Dashboard',
      subtitle: 'Navigate to the main dashboard',
      icon: <Home size={18} />,
      category: 'Navigation',
      action: () => {
        if (location.pathname !== '/') navigate('/');
      },
    },
    {
      id: 'goto-uploads',
      title: 'Go to Uploads',
      subtitle: 'View your uploads page',
      icon: <Upload size={18} />,
      category: 'Navigation',
      action: () => {
        if (location.pathname !== '/uploads') navigate('/uploads');
      },
    },
    {
      id: 'goto-sync',
      title: 'Go to Sync',
      subtitle: 'Manage sync settings',
      icon: <RefreshCw size={18} />,
      category: 'Navigation',
      action: () => {
        if (location.pathname !== '/sync') navigate('/sync');
      },
    },
    {
      id: 'focus-search',
      title: 'Focus Search',
      subtitle: 'Jump to the search input',
      icon: <Search size={18} />,
      category: 'Actions',
      action: () => {
        const searchInput = document.querySelector<HTMLInputElement>('input[type="text"], input[placeholder*="Search"]');
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
      },
    },
    {
      id: 'refresh-files',
      title: 'Refresh Files',
      subtitle: 'Reload the file list',
      icon: <RefreshCw size={18} />,
      category: 'Actions',
      action: () => {
        fetchFiles(true);
      },
    },
    {
      id: 'open-shortcuts',
      title: 'Open Keyboard Shortcuts',
      subtitle: 'View all keyboard shortcuts',
      icon: <Keyboard size={18} />,
      category: 'Help',
      action: () => {
        document.dispatchEvent(new CustomEvent('open-shortcuts'));
      },
    },
  ], [navigate, location.pathname, fetchFiles]);

  const filteredCommands = useMemo(() => {
    if (!query.trim()) return commands;
    const lowerQuery = query.toLowerCase();
    return commands.filter(cmd =>
      cmd.title.toLowerCase().includes(lowerQuery) ||
      cmd.subtitle?.toLowerCase().includes(lowerQuery) ||
      cmd.category.toLowerCase().includes(lowerQuery)
    );
  }, [commands, query]);

  const groupedCommands = useMemo(() => {
    const groups: Record<string, CommandItem[]> = {};
    filteredCommands.forEach(cmd => {
      if (!groups[cmd.category]) groups[cmd.category] = [];
      groups[cmd.category].push(cmd);
    });
    return groups;
  }, [filteredCommands]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const totalItems = filteredCommands.length;
    if (totalItems === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % totalItems);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + totalItems) % totalItems);
        break;
      case 'Enter':
        e.preventDefault();
        const selected = filteredCommands[selectedIndex];
        if (selected) {
          selected.action();
          close();
        }
        break;
      case 'Escape':
        e.preventDefault();
        close();
        break;
    }
  };

  const handleItemClick = (index: number) => {
    const selected = filteredCommands[index];
    if (selected) {
      selected.action();
      close();
    }
  };

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
      setSelectedIndex(0);
    }
  }, [isOpen, setSelectedIndex]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        isOpen ? close() : useCommandStore.getState().open();
      }
      if (e.key === 'Escape' && isOpen) {
        close();
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, close]);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 animate-in fade-in"
        onClick={close}
      />

      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg max-h-[70vh] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 dark:border-gray-800">
          <Search size={20} className="text-gray-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search..."
            className="flex-1 bg-transparent text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 outline-none"
          />
          <kbd className="px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 rounded">
            ESC
          </kbd>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto">
          {filteredCommands.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <Search size={32} className="text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">No commands found</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Try a different search term</p>
            </div>
          ) : (
            Object.entries(groupedCommands).map(([category, items]) => (
              <div key={category}>
                <div className="px-4 py-2 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50 sticky top-0">
                  {category}
                </div>
                {items.map((item, idx) => {
                  const globalIndex = filteredCommands.indexOf(item);
                  const isSelected = globalIndex === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(globalIndex)}
                      onMouseEnter={() => setSelectedIndex(globalIndex)}
                      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-brand-50 dark:bg-brand-900/20'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                      }`}
                    >
                      <span className={`shrink-0 ${isSelected ? 'text-brand-500' : 'text-gray-400'}`}>
                        {item.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium truncate ${
                          isSelected ? 'text-brand-700 dark:text-brand-300' : 'text-gray-900 dark:text-gray-200'
                        }`}>
                          {item.title}
                        </p>
                        {item.subtitle && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <ArrowRight size={16} className="text-brand-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
          <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1">
              <ArrowUp size={12} /> <ArrowDown size={12} /> Navigate
            </span>
            <span className="flex items-center gap-1">
              <Check size={12} /> Enter to select
            </span>
          </div>
          <kbd className="px-2 py-0.5 text-xs font-medium bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded flex items-center gap-1">
            <Command size={10} />K
          </kbd>
        </div>
      </div>
    </>
  );
};

export default CommandPalette;
