import React, { useState } from 'react';
import { X, Share2, Copy, Check, Globe, Loader2, AlertCircle, Link as LinkIcon, FileText } from 'lucide-react';
import { FileItem } from '../../types';
import { api } from '../../services/api';
import { toast } from 'react-hot-toast';

interface ShareModalProps {
  file: FileItem;
  isOpen: boolean;
  onClose: () => void;
}

const ShareModal: React.FC<ShareModalProps> = ({ file, isOpen, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCreateLink = async () => {
    setLoading(true);
    setError(null);
    try {
      // API Call
      const { data } = await api.post(`/files/${file.id}/share`, {
        expiresIn: 7, // days
        maxDownloads: 0 // unlimited
      });
      
      const token = data.token;
      const link = `${window.location.origin}/#/share/${token}`;
      setShareLink(link);
      toast.success('Share link created');
    } catch (err: any) {
      // Fallback for demo / offline
      if (typeof err === 'string' && (err.includes('Network Error') || err.includes('No response'))) {
        const demoToken = `demo-token-${file.id}`;
        const link = `${window.location.origin}/#/share/${demoToken}`;
        setShareLink(link);
        toast('Offline mode: Demo link created', { icon: '⚠️' });
      } else {
        setError(typeof err === 'string' ? err : 'Failed to create link');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (shareLink) {
      navigator.clipboard.writeText(shareLink);
      setCopied(true);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in" 
        onClick={onClose}
      />
      <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-gray-200 dark:border-gray-800">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50/50 dark:bg-gray-800/50">
          <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Share2 size={18} className="text-brand-600 dark:text-brand-400" />
            Share File
          </h3>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700 mb-6">
            <div className="w-10 h-10 rounded-lg bg-white dark:bg-gray-700 flex items-center justify-center text-gray-400 dark:text-gray-300 shadow-sm shrink-0">
              <FileText size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate" title={file.name}>{file.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                 Anyone with the link can view
              </p>
            </div>
          </div>

          {error && (
             <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-lg flex items-center gap-2">
                <AlertCircle size={16} />
                {error}
             </div>
          )}

          {!shareLink ? (
            <div className="space-y-4">
               <div className="space-y-3">
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Link Settings</label>
                 <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg border border-gray-100 dark:border-gray-700">
                    <Globe size={16} className="text-gray-400" />
                    <span>Public access</span>
                    <span className="mx-2 text-gray-300 dark:text-gray-600">|</span>
                    <span>Expires in 7 days</span>
                 </div>
               </div>

               <button
                 onClick={handleCreateLink}
                 disabled={loading}
                 className="w-full bg-brand-600 hover:bg-brand-700 dark:bg-brand-600 dark:hover:bg-brand-500 disabled:opacity-70 disabled:cursor-not-allowed text-white py-2.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
               >
                 {loading ? <Loader2 size={18} className="animate-spin" /> : <LinkIcon size={18} />}
                 Create Share Link
               </button>
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-wider">Share Link</label>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <input 
                      readOnly 
                      value={shareLink}
                      className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg pl-3 pr-10 py-2.5 text-sm text-gray-600 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                  <button 
                    onClick={handleCopy}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 min-w-[100px] justify-center
                      ${copied 
                        ? 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-200 dark:border-green-800' 
                        : 'bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 border border-brand-100 dark:border-brand-800 hover:bg-brand-100 dark:hover:bg-brand-900/50'}`}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              
              <div className="text-center">
                 <button onClick={() => setShareLink(null)} className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 underline">
                    Generate new link
                 </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShareModal;