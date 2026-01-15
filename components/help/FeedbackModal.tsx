import React, { useEffect, useState } from 'react';
import { X, Send, Clipboard, Check, MessageSquare, AlertCircle, AlertTriangle } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface StatusResponse {
  success: boolean;
  dbReady: boolean;
  discordReady: boolean;
  apiUrl: string;
}

const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const { data } = await (await fetch('/api/v1/status')).json();
        setStatus(data as StatusResponse);
      } catch {
        setStatusError('Unable to fetch status');
      }
    };

    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleOpen = () => {
      onClose();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('open-feedback', handleOpen);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('open-feedback', handleOpen);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const diagnostics = [
    `App Version: 0.1.0`,
    `User Agent: ${navigator.userAgent}`,
    `VITE_API_URL: ${(import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL || 'not set'}`,
    `Last API Error: ${statusError || 'none'}`,
    `Status Response: ${status ? `dbReady=${status.dbReady}, discordReady=${status.discordReady}, apiUrl=${status.apiUrl}` : 'unavailable'}`,
    `Timestamp: ${new Date().toISOString()}`,
  ].join('\n');

  const handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(diagnostics);
      setCopied(true);
      toast.success('Diagnostics copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy diagnostics');
    }
  };

  const handleSubmitFeedback = () => {
    if (!feedback.trim()) {
      toast.error('Please enter your feedback');
      return;
    }

    const fullFeedback = `${diagnostics}\n\n---\nUser Feedback:\n${feedback}`;
    console.log('Feedback submitted:', fullFeedback);
    toast.success('Thank you for your feedback!');
    setFeedback('');
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 animate-in fade-in"
        onClick={onClose}
      />

      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg max-h-[80vh] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl z-50 flex flex-col animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <MessageSquare size={20} className="text-brand-500" />
            <h2 id="feedback-title" className="text-lg font-semibold text-gray-900 dark:text-gray-200">
              Report a Bug / Feedback
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium text-gray-900 dark:text-gray-200">
                Diagnostics
              </h4>
              <button
                onClick={handleCopyDiagnostics}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg transition-colors"
              >
                {copied ? <Check size={14} /> : <Clipboard size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="text-xs text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-900 p-3 rounded-lg border border-gray-200 dark:border-gray-700 overflow-x-auto">
              {diagnostics}
            </pre>
          </div>

          <div>
            <label
              htmlFor="feedback-text"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
            >
              Describe the issue or feedback
            </label>
            <textarea
              id="feedback-text"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="What happened? How can we improve?"
              className="w-full h-32 px-4 py-3 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl resize-none focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>

          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
            <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Please include steps to reproduce the issue and any relevant screenshots.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 rounded-b-2xl flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmitFeedback}
            disabled={!feedback.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 disabled:bg-gray-300 dark:disabled:bg-gray-700 rounded-lg transition-colors"
          >
            <Send size={16} />
            Submit Feedback
          </button>
        </div>
      </div>
    </>
  );
};

export default FeedbackModal;
