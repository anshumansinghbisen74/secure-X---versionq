import React, { useState, useEffect } from 'react';
import {
  Download,
  FolderDown,
  QrCode,
  Key,
  ShieldCheck,
  FileText,
  ImageIcon,
  Video,
  FileCode,
  Clock,
  Trash2,
  ExternalLink,
  Sparkles,
  Search,
} from 'lucide-react';
import { parseQRSharePayload } from '../utils/qr';
import { formatBytes } from '../utils/crypto';

interface SavedLocalFile {
  id: string;
  shareId: string;
  name: string;
  size: number;
  mimeType: string;
  decryptedAt: number;
  sender?: string;
}

interface MyFilesViewProps {
  onOpenReceiver: (shareId: string, password?: string) => void;
  onOpenScanner: () => void;
}

export const MyFilesView: React.FC<MyFilesViewProps> = ({
  onOpenReceiver,
  onOpenScanner,
}) => {
  const [quickLink, setQuickLink] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Local storage of decrypted files history
  const [receivedHistory, setReceivedHistory] = useState<SavedLocalFile[]>(() => {
    try {
      const saved = localStorage.getItem('secureshare_received_history');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse history:', e);
    }
    // Default seed history for rich demo
    return [
      {
        id: 'rec_1',
        shareId: '8Kx92LmPaBcD4eFg',
        name: 'Project_Alpha_Q3_Financials.pdf',
        size: 2457600,
        mimeType: 'application/pdf',
        decryptedAt: Date.now() - 3600 * 1000 * 4,
        sender: 'anshuman@securex.io',
      },
      {
        id: 'rec_2',
        shareId: '7Ny81KmZaBcD3eFg',
        name: 'Wireframe_Architectural_Specs.png',
        size: 1843200,
        mimeType: 'image/png',
        decryptedAt: Date.now() - 3600 * 1000 * 24,
        sender: 'design@securex.io',
      },
    ];
  });

  const saveHistory = (items: SavedLocalFile[]) => {
    setReceivedHistory(items);
    localStorage.setItem('secureshare_received_history', JSON.stringify(items));
  };

  const handleQuickAccess = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = parseQRSharePayload(quickLink.trim());
    if (parsed && parsed.shareId) {
      onOpenReceiver(parsed.shareId, parsed.password);
    } else {
      setErrorMsg('Please enter a valid share link, URL, or 16-character Share ID.');
    }
  };

  const handleDeleteItem = (id: string) => {
    const updated = receivedHistory.filter((item) => item.id !== id);
    saveHistory(updated);
  };

  const filteredItems = receivedHistory.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.sender && item.sender.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex-1 flex flex-col p-4 sm:p-5 overflow-y-auto max-w-lg mx-auto w-full">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
            <FolderDown className="w-5 h-5 text-cyan-400" />
            <span>My Received Files</span>
          </h2>
          <p className="text-[11px] text-slate-400">
            Access, decrypt, and manage files shared with you
          </p>
        </div>

        <button
          id="myfiles-scan-btn"
          onClick={onOpenScanner}
          className="px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>Scan QR</span>
        </button>
      </div>

      {/* Quick Receive File Card */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 mb-4 backdrop-blur-sm shadow-xl">
        <div className="flex items-center gap-2 mb-2">
          <Key className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Access a Shared File
          </h3>
        </div>
        <p className="text-[11px] text-slate-400 mb-3">
          Paste a share link or enter the 16-character Share ID:
        </p>

        <form onSubmit={handleQuickAccess} className="space-y-2">
          <div className="relative">
            <input
              id="myfiles-link-input"
              type="text"
              value={quickLink}
              onChange={(e) => {
                setQuickLink(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="e.g. /#receive/8Kx92LmP... or Share ID"
              className="w-full bg-slate-900/90 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-cyan-500"
            />
          </div>

          {errorMsg && (
            <p className="text-[10px] text-rose-400 font-medium px-1">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              id="myfiles-open-link-btn"
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Decrypt & Open</span>
            </button>

            <button
              type="button"
              onClick={onOpenScanner}
              className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-bold uppercase tracking-wider transition cursor-pointer"
              title="Scan Camera QR"
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* History of Received Files */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Decrypted History ({receivedHistory.length})
        </span>

        {receivedHistory.length > 0 && (
          <div className="relative w-36">
            <Search className="w-3 h-3 text-slate-500 absolute left-2 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter..."
              className="w-full bg-slate-900/60 border border-slate-700/60 text-white rounded-lg pl-6 pr-2 py-1 text-[10px] focus:outline-none focus:border-cyan-500"
            />
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-center px-4 bg-slate-800/20 border border-slate-800 rounded-3xl">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center mb-3">
            <FolderDown className="w-6 h-6" />
          </div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-1">
            No Received Files Found
          </h4>
          <p className="text-[11px] text-slate-400 max-w-xs mb-3">
            When friends or colleagues share SECUREX links with you, they will appear here after decryption.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="p-3 bg-slate-800/40 hover:bg-slate-800/60 border border-slate-700/70 rounded-2xl flex items-center justify-between transition backdrop-blur-sm"
            >
              <div className="flex items-center gap-3 min-w-0 mr-2">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  {item.mimeType.includes('image') ? (
                    <ImageIcon className="w-5 h-5" />
                  ) : item.mimeType.includes('video') ? (
                    <Video className="w-5 h-5" />
                  ) : (
                    <FileText className="w-5 h-5" />
                  )}
                </div>

                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-white truncate">
                    {item.name}
                  </h4>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                    <span>{formatBytes(item.size)}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      {new Date(item.decryptedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => onOpenReceiver(item.shareId)}
                  className="p-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 transition cursor-pointer"
                  title="Re-open Receiver View"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDeleteItem(item.id)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                  title="Remove from history"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Security Architecture Note */}
      <div className="mt-4 p-3 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-2.5 text-[11px] text-slate-400">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
        <p className="text-[10px] leading-tight">
          Received files are decrypted in browser RAM. You can save the original file to your device at any time.
        </p>
      </div>
    </div>
  );
};
