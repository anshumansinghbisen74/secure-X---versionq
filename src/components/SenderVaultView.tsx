import React, { useState, useEffect } from 'react';
import {
  Shield,
  Clock,
  Eye,
  Trash2,
  QrCode,
  ExternalLink,
  Flame,
  FileText,
  Image as ImageIcon,
  Video as VideoIcon,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { FileShareMetadata } from '../types';
import { formatBytes } from '../utils/crypto';

interface SenderVaultViewProps {
  senderId: string;
  token?: string;
  onOpenQR: (share: FileShareMetadata) => void;
  onOpenReceiver: (shareId: string) => void;
}

export const SenderVaultView: React.FC<SenderVaultViewProps> = ({
  senderId,
  token,
  onOpenQR,
  onOpenReceiver,
}) => {
  const [shares, setShares] = useState<FileShareMetadata[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'purged'>('active');
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const fetchShares = async () => {
    try {
      setLoading(true);
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch('/api/shares', {
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setShares(data.shares || []);
      }
    } catch (err) {
      console.error('Error loading vault shares:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShares();
    const interval = setInterval(fetchShares, 4000);
    return () => clearInterval(interval);
  }, [senderId, token]);

  const handleRevoke = async (shareId: string) => {
    if (!confirm('Are you sure you want to immediately shred and destroy this file?')) {
      return;
    }

    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`/api/shares/${shareId}/revoke`, {
        method: 'POST',
        headers,
      });
      if (res.ok) {
        setActionMessage('File was cryptographically shredded from cloud storage.');
        setTimeout(() => setActionMessage(null), 3000);
        fetchShares();
      }
    } catch (err: any) {
      alert('Failed to revoke file: ' + err.message);
    }
  };

  const filteredShares = shares.filter((s) => {
    const isExpired = Date.now() >= s.expiresAt;
    const isInactive = s.isPurged || isExpired;
    if (filter === 'active') return !isInactive;
    if (filter === 'purged') return isInactive;
    return true;
  });

  return (
    <div className="flex-1 flex flex-col p-4">
      {/* Header with Immersive UI Styling */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest">
              Outbound Shares
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
          </div>
          <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>Shared Files</span>
          </h2>
          <p className="text-xs text-slate-400">
            Active share links, real-time views, and instant shredding
          </p>
        </div>

        <button
          onClick={fetchShares}
          className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-cyan-400 hover:bg-white/10 transition cursor-pointer"
          title="Refresh Shared Files"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex bg-slate-900/90 border border-slate-800 p-1 rounded-2xl mb-4 text-xs">
        <button
          onClick={() => setFilter('active')}
          className={`flex-1 py-2 rounded-xl font-bold uppercase tracking-wider text-[10px] transition ${
            filter === 'active'
              ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 shadow-[0_2px_10px_rgba(34,211,238,0.3)]'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Active
        </button>
        <button
          onClick={() => setFilter('purged')}
          className={`flex-1 py-2 rounded-xl font-bold uppercase tracking-wider text-[10px] transition ${
            filter === 'purged'
              ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 shadow-[0_2px_10px_rgba(34,211,238,0.3)]'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Shredded
        </button>
        <button
          onClick={() => setFilter('all')}
          className={`flex-1 py-2 rounded-xl font-bold uppercase tracking-wider text-[10px] transition ${
            filter === 'all'
              ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 shadow-[0_2px_10px_rgba(34,211,238,0.3)]'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          All ({shares.length})
        </button>
      </div>

      {/* Action Notification */}
      {actionMessage && (
        <div className="mb-3 p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-1.5">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Share List */}
      <div className="flex-1 overflow-y-auto space-y-3 pb-6">
        {loading && shares.length === 0 ? (
          <div className="text-center py-10 text-xs text-slate-400">
            Loading encrypted vault items...
          </div>
        ) : filteredShares.length === 0 ? (
          <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-6 text-center backdrop-blur-sm">
            <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/10">
              <Shield className="w-6 h-6 text-slate-500" />
            </div>
            <h4 className="text-xs font-bold text-slate-200 mb-1 uppercase tracking-wider">
              No files in this category
            </h4>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Upload a file with AES-256 zero-knowledge encryption to share with a dynamic QR code.
            </p>
          </div>
        ) : (
          filteredShares.map((share) => {
            const isExpired = Date.now() >= share.expiresAt;
            const isShredded = share.isPurged || isExpired;
            const viewPercent = Math.min(100, (share.currentViews / share.maxViews) * 100);

            return (
              <div
                key={share.id}
                className={`bg-slate-800/40 border rounded-2xl p-3.5 transition-all backdrop-blur-sm ${
                  isShredded
                    ? 'border-rose-950/40 opacity-70 bg-slate-900/40'
                    : 'border-slate-700/70 hover:border-cyan-500/50 shadow-lg'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isShredded
                          ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                      }`}
                    >
                      {share.fileCategory === 'image' && <ImageIcon className="w-5 h-5" />}
                      {share.fileCategory === 'video' && <VideoIcon className="w-5 h-5" />}
                      {share.fileCategory === 'document' && <FileText className="w-5 h-5" />}
                      {share.fileCategory === 'other' && <FileText className="w-5 h-5" />}
                    </div>

                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white truncate">
                        {share.originalFileName}
                      </h4>
                      <p className="text-[10px] text-slate-400">
                        {formatBytes(share.fileSize)} • Storage: {share.storageProvider.toUpperCase()}
                      </p>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                      isShredded
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    }`}
                  >
                    {isShredded ? 'Shredded' : 'Active'}
                  </span>
                </div>

                {/* View Counts and Expiry Stats */}
                <div className="grid grid-cols-2 gap-2 mb-3 text-[10px]">
                  <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-700/60">
                    <div className="flex items-center justify-between text-slate-400 mb-1">
                      <span className="flex items-center gap-1 font-medium text-[9px] uppercase tracking-wider">
                        <Eye className="w-3 h-3 text-cyan-400" />
                        <span>Views</span>
                      </span>
                      <span className="font-bold text-white">
                        {share.currentViews} / {share.maxViews}
                      </span>
                    </div>
                    {/* Mini Progress Bar */}
                    <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                        style={{ width: `${viewPercent}%` }}
                      ></div>
                    </div>
                  </div>

                  <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-700/60 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <div className="truncate">
                      <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-medium">Expires</span>
                      <span className="font-bold text-white truncate block text-[10px]">
                        {new Date(share.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-1.5 pt-1">
                  {!isShredded ? (
                    <>
                      <button
                        onClick={() => onOpenQR(share)}
                        className="flex-1 py-2 px-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5 text-cyan-300" />
                        <span>Share & QR</span>
                      </button>

                      <button
                        onClick={() => onOpenReceiver(share.id)}
                        className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 rounded-xl transition"
                        title="Open in Receiver View"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleRevoke(share.id)}
                        className="py-2 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[10px] font-bold uppercase tracking-wider rounded-xl flex items-center justify-center gap-1 transition"
                        title="Shred Now"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>Shred</span>
                      </button>
                    </>
                  ) : (
                    <div className="w-full text-center text-[10px] text-slate-500 italic py-1">
                      Purged reason: {share.purgeReason || 'Expired & Destroyed'}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
