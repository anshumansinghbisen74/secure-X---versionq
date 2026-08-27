import React, { useState, useEffect } from 'react';
import {
  User,
  ShieldCheck,
  Lock,
  LogOut,
  Key,
  HardDrive,
  Bell,
  Sparkles,
  Check,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Database,
  Flame,
} from 'lucide-react';
import { UserSession, ServerConfigStatus } from '../types';

interface ProfileViewProps {
  userSession: UserSession;
  onLogout: () => void;
  onOpenAuditLogs: () => void;
  unreadCount?: number;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  userSession,
  onLogout,
  onOpenAuditLogs,
  unreadCount = 0,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);

  // Security preferences
  const [defaultDuration, setDefaultDuration] = useState('3600000');
  const [defaultViews, setDefaultViews] = useState('1');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const fetchStatus = async () => {
    try {
      setIsLoadingStatus(true);
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = await res.json();
        setConfigStatus(data);
      }
    } catch (err) {
      console.warn('Failed to fetch status:', err);
    } finally {
      setIsLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleCopyUserId = () => {
    navigator.clipboard.writeText(userSession.userId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleSavePreferences = () => {
    localStorage.setItem(
      'secureshare_prefs',
      JSON.stringify({ defaultDuration, defaultViews })
    );
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="flex-1 flex flex-col p-4 sm:p-5 overflow-y-auto max-w-lg mx-auto w-full">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
            <User className="w-5 h-5 text-cyan-400" />
            <span>User Profile</span>
          </h2>
          <p className="text-[11px] text-slate-400">
            Account identity, encryption keys, and security settings
          </p>
        </div>

        <button
          id="profile-logout-btn"
          onClick={onLogout}
          className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Log Out</span>
        </button>
      </div>

      {/* User Identity Card */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 mb-4 backdrop-blur-sm shadow-xl">
        <div className="flex items-center gap-3.5 mb-3">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-cyan-400 to-emerald-500 p-0.5 shadow-[0_0_20px_rgba(34,211,238,0.3)]">
            <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center font-black text-cyan-400 text-base uppercase">
              {userSession.name ? userSession.name.slice(0, 2) : 'UX'}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-white truncate">
                {userSession.name}
              </h3>
              <span className="text-[9px] uppercase font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded-md shrink-0">
                Verified
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">{userSession.email}</p>
          </div>
        </div>

        {/* User ID / Key Hash */}
        <div className="bg-slate-900/80 border border-slate-700/60 rounded-2xl p-2.5 flex items-center justify-between">
          <div className="min-w-0 mr-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">
              Local Vault Identity ID
            </span>
            <span className="text-[11px] font-mono text-cyan-300 font-bold truncate block">
              {userSession.userId}
            </span>
          </div>

          <button
            onClick={handleCopyUserId}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold transition cursor-pointer shrink-0"
            title="Copy User ID"
          >
            {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Key className="w-3.5 h-3.5 text-cyan-400" />}
          </button>
        </div>
      </div>

      {/* Security Telemetry & Notifications Quick Tile */}
      <button
        id="profile-open-audit-btn"
        onClick={onOpenAuditLogs}
        className="w-full bg-gradient-to-r from-slate-800/60 to-slate-800/40 hover:from-slate-800/80 hover:to-slate-800/60 border border-slate-700/80 rounded-3xl p-4 mb-4 flex items-center justify-between text-left transition backdrop-blur-sm cursor-pointer group"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center justify-center relative">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-black flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Security Audit & Access Logs
              </span>
              {unreadCount > 0 && (
                <span className="text-[9px] font-extrabold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-1.5 py-0.5 rounded-full">
                  {unreadCount} New
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Live recipient telemetry, IP alerts, and self-destruct logs
            </p>
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
      </button>

      {/* Zero-Knowledge Cryptographic Parameters */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 mb-4 backdrop-blur-sm shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Cryptographic Engine
            </h3>
          </div>
          <span className="text-[9px] uppercase font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded-full">
            E2EE Hardware Accel
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
            <span className="text-slate-500 text-[9px] uppercase font-bold block">Algorithm</span>
            <span className="text-slate-200 font-bold">AES-256-GCM</span>
          </div>

          <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
            <span className="text-slate-500 text-[9px] uppercase font-bold block">Key Derivation</span>
            <span className="text-slate-200 font-bold">PBKDF2 (100k)</span>
          </div>

          <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
            <span className="text-slate-500 text-[9px] uppercase font-bold block">Storage Driver</span>
            <span className="text-slate-200 font-bold">
              {configStatus?.hasS3Configured ? 'AWS S3 Cloud' : 'Encrypted Shards'}
            </span>
          </div>

          <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl">
            <span className="text-slate-500 text-[9px] uppercase font-bold block">Memory Isolation</span>
            <span className="text-emerald-400 font-bold">RAM Only (Zero Plaintext)</span>
          </div>
        </div>
      </div>

      {/* Security & Defaults Configuration */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 mb-4 backdrop-blur-sm shadow-xl">
        <div className="flex items-center gap-2 mb-3">
          <Flame className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Default Share Presets
          </h3>
        </div>

        <div className="space-y-3 mb-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Default Auto-Purge Expiration
            </label>
            <select
              value={defaultDuration}
              onChange={(e) => setDefaultDuration(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
            >
              <option value="900000">15 Minutes (High Security)</option>
              <option value="3600000">1 Hour (Standard)</option>
              <option value="86400000">24 Hours</option>
              <option value="604800000">7 Days</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Default View Limitation
            </label>
            <select
              value={defaultViews}
              onChange={(e) => setDefaultViews(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
            >
              <option value="1">1 View (Self-Destructs / Burn)</option>
              <option value="3">3 Views</option>
              <option value="10">10 Views</option>
              <option value="100">Unlimited / Multi-recipient</option>
            </select>
          </div>
        </div>

        <button
          onClick={handleSavePreferences}
          className="w-full py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-cyan-300 font-bold text-xs uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-1.5"
        >
          {savedSuccess ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Saved Locally</span>
            </>
          ) : (
            <span>Save Preferences</span>
          )}
        </button>
      </div>

      {/* App Branding & Build */}
      <div className="mt-4 pt-4 border-t border-white/5 flex flex-col items-center justify-center text-center">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-xs font-black tracking-wider text-white uppercase italic">
            SECURE<span className="text-cyan-400">X</span>
          </span>
          <span className="text-[9px] uppercase font-bold text-slate-400 bg-white/5 px-1.5 py-0.5 rounded border border-white/10">
            v2.4 Pro
          </span>
        </div>
        <p className="text-[10px] text-slate-500 max-w-xs">
          Client-Side AES-256-GCM Zero-Knowledge Storage & Ephemeral Link Dispatcher
        </p>
      </div>

      {/* Switch / Clear Account */}
      <div className="pt-3 text-center pb-2">
        <button
          onClick={onLogout}
          className="text-xs text-slate-500 hover:text-rose-400 transition font-medium cursor-pointer"
        >
          Clear Saved Local Session & Switch Account
        </button>
      </div>
    </div>
  );
};
