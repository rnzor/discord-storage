import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share2, Trash2, Star, Copy, Eye } from 'lucide-react';
import { FileItem } from '../../types';
import { toast } from 'react-hot-toast';

interface ContextMenuProps {
  file: FileItem | null;
  position: { x: number; y: number } | null;
  onClose: () => void;
  onDownload: (file: FileItem) => void;
  onShare: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
  onStar: (file: FileItem) => void;
  onPreview: (file: FileItem) => void;
  onRename: (file: FileItem) => void;
}

const ContextMenu: React.FC<ContextMenuProps> = ({
  file,
  position,
  onClose,
  onDownload,
  onShare,
  onDelete,
  onStar,
  onPreview,
  onRename,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [starred, setStarred] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (position) {
      document.addEventListener('click', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [position, onClose]);

  useEffect(() => {
    if (file) {
      const saved = localStorage.getItem('ds-starred');
      if (saved) {
        const starred = JSON.parse(saved);
        setStarred(starred.includes(file.id));
      }
    }
  }, [file]);

  if (!position || !file) return null;

  const handleCopyUrl = () => {
    const url = window.location.origin + '/share/' + file.id;
    navigator.clipboard.writeText(url);
    toast.success('URL copied to clipboard');
    onClose();
  };

  const handleStar = () => {
    const saved = localStorage.getItem('ds-starred');
    let starred: string[] = saved ? JSON.parse(saved) : [];
    
    if (starred.includes(file.id)) {
      starred = starred.filter((id: string) => id !== file.id);
      setStarred(false);
      toast.success('Removed from favorites');
    } else {
      starred.push(file.id);
      setStarred(true);
      toast.success('Added to favorites');
    }
    localStorage.setItem('ds-starred', JSON.stringify(starred));
    onStar(file);
  };

  const menuItems = [
    { icon: Eye, label: 'Preview', action: () => { onPreview(file); onClose(); } },
    { icon: Download, label: 'Download', action: () => { onDownload(file); onClose(); } },
    { icon: Share2, label: 'Share link', action: () => { onShare(file); onClose(); } },
    { icon: Copy, label: 'Copy URL', action: handleCopyUrl },
    { icon: Star, label: starred ? 'Unstar' : 'Star', action: handleStar },
    { icon: Trash2, label: 'Delete', action: () => { onDelete(file); onClose(); }, danger: true },
  ];

  const portalId = typeof document !== 'undefined' ? 'context-menu-portal' : null;
  const portal = portalId ? document.getElementById(portalId) : null;

  const menuContent = (
    <div
      ref={menuRef}
      className="fixed bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 py-1 min-w-44 z-[100] animate-in fade-in zoom-in-95 duration-75"
      style={{
        left: Math.min(position.x, window.innerWidth - 180),
        top: Math.min(position.y, window.innerHeight - 300),
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {menuItems.map((item, index) => (
        <button
          key={index}
          onClick={item.action}
          className={`
            w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors
            ${item.danger
              ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'
              : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
            }
          `}
        >
          <item.icon size={16} />
          {item.label}
        </button>
      ))}
    </div>
  );

  if (portal) {
    return createPortal(menuContent, portal);
  }

  return menuContent;
};

export default ContextMenu;
