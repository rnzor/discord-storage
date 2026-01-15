import React from 'react';
import {
  Info,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Upload,
  Share2,
  RefreshCw,
  Copy,
  ArrowRight,
  X,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ActivityItem, useActivityStore } from '../../store/activityStore';

interface ActivityItemRowProps {
  item: ActivityItem;
  onClose: () => void;
}

const typeIcons = {
  info: Info,
  success: CheckCircle,
  warning: AlertTriangle,
  error: XCircle,
  upload: Upload,
  share: Share2,
};

const typeColors = {
  info: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20',
  success: 'text-green-500 bg-green-50 dark:bg-green-900/20',
  warning: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20',
  error: 'text-red-500 bg-red-50 dark:bg-red-900/20',
  upload: 'text-brand-500 bg-brand-50 dark:bg-brand-900/20',
  share: 'text-purple-500 bg-purple-50 dark:bg-purple-900/20',
};

const ActionIcon = ({ kind }: { kind: string }) => {
  switch (kind) {
    case 'retry_upload':
      return <RefreshCw size={14} />;
    case 'copy_link':
      return <Copy size={14} />;
    case 'navigate':
      return <ArrowRight size={14} />;
    default:
      return null;
  }
};

const ActivityItemRow: React.FC<ActivityItemRowProps> = ({ item, onClose }) => {
  const { markRead, removeItem } = useActivityStore();
  const Icon = typeIcons[item.type] || Info;
  const colors = typeColors[item.type] || typeColors.info;

  const handleClick = () => {
    if (!item.read) {
      markRead(item.id);
    }
  };

  const handleAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.action?.kind === 'retry_upload' && item.action.payload?.uploadId) {
      console.log('Retry upload:', item.action.payload.uploadId);
    }
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    removeItem(item.id);
    onClose();
  };

  return (
    <div
      onClick={handleClick}
      className={`relative p-4 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer ${
        !item.read ? 'bg-brand-50/30 dark:bg-brand-900/10' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${colors}`}>
          <Icon size={18} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-medium text-gray-900 dark:text-gray-200 truncate">
              {item.title}
            </h4>
            <span className="text-xs text-gray-400 shrink-0 whitespace-nowrap">
              {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
            </span>
          </div>

          {item.description && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">
              {item.description}
            </p>
          )}

          {item.action && (
            <button
              onClick={handleAction}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
            >
              <ActionIcon kind={item.action.kind} />
              {item.action.label}
            </button>
          )}
        </div>

        <button
          onClick={handleDismiss}
          className="shrink-0 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded transition-colors opacity-0 group-hover:opacity-100"
          title="Dismiss"
        >
          <X size={14} />
        </button>
      </div>

      {!item.read && (
        <div className="absolute right-2 top-2 w-2 h-2 bg-brand-500 rounded-full" />
      )}
    </div>
  );
};

export default ActivityItemRow;
