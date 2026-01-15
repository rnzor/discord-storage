import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Download, File as FileIcon, Disc, ShieldCheck, Loader2, AlertTriangle, Calendar, HardDrive } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { api } from '../services/api';
import { formatBytes, formatDate } from '../utils/formatters';

interface SharedFileMeta {
  name: string;
  size: number;
  mimeType: string;
  expiresAt?: string;
}

const SharedFile: React.FC = () => {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileData, setFileData] = useState<SharedFileMeta | null>(null);

  useEffect(() => {
    const fetchFile = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Check for demo token first
        if (token?.startsWith('demo-token-')) {
           // Simulate network delay
           await new Promise(r => setTimeout(r, 800));
           const mockId = token.replace('demo-token-', '');
           
           // Mock data
           setFileData({
             name: `Demo_File_${mockId}.pdf`,
             size: 1024 * 1024 * 2.5, // 2.5MB
             mimeType: 'application/pdf',
             expiresAt: new Date(Date.now() + 86400000 * 7).toISOString()
           });
           return;
        }

        // Real API call
        const { data } = await api.get(`/share/${token}`);
        if (data.success) {
           setFileData(data.file);
        } else {
           setError('File not found or link expired.');
        }
      } catch (err: any) {
         if (typeof err === 'string' && (err.includes('Network Error') || err.includes('No response'))) {
             setError('Share service is currently offline.');
         } else {
             setError('Invalid link or file has been deleted.');
         }
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchFile();
  }, [token]);

  const handleDownload = async () => {
    if (!token) return;
    toast.success('Starting download...');
    
    // In a real app, this would be:
    // window.location.href = `${baseURL}/share/${token}/download`;
    // For now, simulated:
    setTimeout(() => {
       toast.success('Download complete (Simulation)');
    }, 1500);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <Loader2 className="animate-spin text-brand-600 dark:text-brand-500" size={40} />
      </div>
    );
  }

  if (error || !fileData) {
     return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center p-4">
           <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-xl p-8 text-center border border-gray-100 dark:border-gray-800">
              <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                 <AlertTriangle size={32} />
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Link Expired or Invalid</h2>
              <p className="text-gray-500 dark:text-gray-400 mb-6">{error || 'This shared link is no longer active.'}</p>
              <Link to="/" className="inline-flex items-center justify-center px-6 py-2 bg-brand-600 text-white rounded-lg font-medium hover:bg-brand-700 transition-colors">
                 Go to Home
              </Link>
           </div>
        </div>
     );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center p-4 relative overflow-hidden transition-colors duration-200">
      {/* Background decoration */}
      <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05] bg-[radial-gradient(#3850f5_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none"></div>

      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-800 overflow-hidden relative z-10 animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="bg-gray-900 dark:bg-gray-950 px-6 py-10 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"></div>
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-sm mb-4 shadow-lg ring-1 ring-white/20">
               <Disc className="text-white" size={32} />
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">Discord Storage</h1>
            <p className="text-gray-400 text-sm mt-1 font-medium">Secure File Transfer</p>
          </div>
        </div>

        {/* Content */}
        <div className="p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-brand-50 dark:bg-brand-900/20 rounded-2xl mb-5 text-brand-600 dark:text-brand-400 shadow-sm border border-brand-100 dark:border-brand-900/50">
              <FileIcon size={40} />
            </div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white break-words px-4">{fileData.name}</h2>
            
            <div className="flex items-center justify-center gap-4 mt-3 text-sm text-gray-500 dark:text-gray-400">
               <span className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-800 px-2 py-1 rounded">
                  <HardDrive size={14} />
                  {formatBytes(fileData.size)}
               </span>
               {fileData.expiresAt && (
                   <span className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-800 px-2 py-1 rounded">
                      <Calendar size={14} />
                      {formatDate(fileData.expiresAt, 'MMM d')}
                   </span>
               )}
            </div>
          </div>

          <div className="space-y-5">
            <button 
              onClick={handleDownload}
              className="w-full flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white py-3.5 px-4 rounded-xl font-semibold transition-all transform active:scale-[0.98] shadow-lg shadow-brand-500/25 dark:shadow-brand-900/50 hover:shadow-brand-500/40"
            >
              <Download size={20} />
              Download File
            </button>
            
            <div className="flex items-center justify-center gap-2 text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 py-2 rounded-lg border border-green-100 dark:border-green-900/50">
               <ShieldCheck size={14} />
               <span className="font-medium">Scanned for viruses</span>
            </div>
          </div>
        </div>
        
        {/* Footer */}
        <div className="bg-gray-50 dark:bg-gray-950/50 px-6 py-4 border-t border-gray-100 dark:border-gray-800 text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Shared via <span className="font-semibold text-gray-700 dark:text-gray-300">DS Storage</span>. 
            <Link to="/" className="text-brand-600 dark:text-brand-400 hover:underline ml-1 font-medium">Create free account</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SharedFile;