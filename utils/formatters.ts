import { format } from 'date-fns';

/**
 * Formats a number of bytes into a human-readable string (e.g., "1.5 MB").
 */
export const formatBytes = (bytes: number, decimals: number = 2): string => {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

/**
 * Formats an ISO date string into a readable format (e.g., "Oct 24, 2023").
 * Fallbacks to the original string if parsing fails.
 */
export const formatDate = (isoString: string, formatStr: string = 'MMM d, yyyy'): string => {
  try {
    return format(new Date(isoString), formatStr);
  } catch (error) {
    console.warn('Invalid date string provided to formatDate:', isoString);
    return isoString;
  }
};