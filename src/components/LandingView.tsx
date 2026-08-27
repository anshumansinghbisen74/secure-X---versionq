import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  ArrowRight,
  Sparkles,
  QrCode,
  Flame,
  Key,
  Share2,
  Download,
  Smartphone,
  ExternalLink,
  Zap,
} from 'lucide-react';
import { parseQRSharePayload } from '../utils/qr';

interface LandingViewProps {
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  onQuickDecrypt: (shareId: string, password?: string) => void;
  onOpenScanner: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onOpenAuth,
  onQuickDecrypt,
  onOpenScanner,
}) => {
  const [quickLinkInput, setQuickLinkInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInputError(null);

    const parsed = parseQRSharePayload(quickLinkInput.trim());
    if (parsed && parsed.shareId) {
      onQuickDecrypt(parsed.shareId, parsed.password);
    } else {
      setInputError('Please enter a valid SECUREX share link or 16-character Share ID.');
    }
  };

  return (
    <div className="flex-1 flex flex-col p-4 sm:p-6 overflow-y-auto max-w-lg mx-auto w-full">
      {/* Top Header Badge */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 flex items-center justify-center text-slate-950 shadow-[0_0_15px_rgba(34,211,238,0.4)]">
            <Lock className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-base font-black tracking-wider text-white uppercase italic">
              SECURE<span className="text-cyan-400">X</span>
            </span>
          </div>
        </div>

        <button
          id="landing-signin-btn"
          onClick={() => onOpenAuth('login')}
          className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-cyan-300 hover:text-cyan-200 text-xs font-bold uppercase tracking-wider transition cursor-pointer"
        >
          Sign In
        </button>
      </div>

      {/* Hero Headline */}
      <div className="text-center my-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-cyan-400 text-[10px] font-bold uppercase tracking-wider mb-3">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Zero-Knowledge AES-256-GCM</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug mb-2">
          Share files with <br className="hidden xs:inline" />
          <span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent">
            Zero Server Footprint
          </span>
        </h1>

        <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
          Encrypt files locally on your phone. Send links via WhatsApp, Telegram, SMS, or QR. Recipients decrypt in-memory without needing an account.
        </p>
      </div>

      {/* Primary CTA Buttons */}
      <div className="flex flex-col gap-2.5 mb-6">
        <button
          id="landing-get-started-btn"
          onClick={() => onOpenAuth('signup')}
          className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider shadow-[0_4px_20px_rgba(34,211,238,0.35)] flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
        >
          <span>Get Started — Free Vault</span>
          <ArrowRight className="w-4 h-4 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-2">
          <button
            id="landing-demo-login-btn"
            onClick={() => onOpenAuth('login')}
            className="flex-1 py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-bold uppercase tracking-wider text-center transition cursor-pointer"
          >
            Enter Demo Account
          </button>
          <button
            id="landing-scan-qr-btn"
            onClick={onOpenScanner}
            className="py-2.5 px-3.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
            title="Scan QR Code"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan QR</span>
          </button>
        </div>
      </div>

      {/* Quick Decrypt File Input (For Recipients) */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 mb-6 backdrop-blur-sm shadow-xl">
        <div className="flex items-center gap-2 mb-2">
          <Download className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Received a SecureShare Link?
          </h3>
        </div>
        <p className="text-[11px] text-slate-400 mb-3">
          Paste a share link or 16-character Share ID to decrypt and download directly:
        </p>

        <form onSubmit={handleQuickSubmit} className="space-y-2">
          <div className="relative">
            <input
              id="landing-quick-input"
              type="text"
              value={quickLinkInput}
              onChange={(e) => {
                setQuickLinkInput(e.target.value);
                setInputError(null);
              }}
              placeholder="e.g. /#receive/8Kx92LmP... or Share ID"
              className="w-full bg-slate-900/80 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
            />
          </div>

          {inputError && (
            <p className="text-[10px] text-rose-400 font-medium px-1">
              {inputError}
            </p>
          )}

          <button
            id="landing-quick-decrypt-btn"
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Key className="w-3.5 h-3.5 text-cyan-400" />
            <span>Decrypt & Access File</span>
          </button>
        </form>
      </div>

      {/* Architecture Highlights Grid */}
      <div className="grid grid-cols-2 gap-2.5 mb-6 text-left">
        <div className="p-3 bg-slate-800/30 border border-slate-700/60 rounded-2xl">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center mb-2 border border-cyan-500/20">
            <Lock className="w-3.5 h-3.5" />
          </div>
          <h4 className="text-[11px] font-bold text-white mb-0.5">Zero-Knowledge</h4>
          <p className="text-[10px] text-slate-400 leading-tight">
            Encrypted client-side in RAM. The server never gets the plaintext.
          </p>
        </div>

        <div className="p-3 bg-slate-800/30 border border-slate-700/60 rounded-2xl">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-2 border border-emerald-500/20">
            <Flame className="w-3.5 h-3.5" />
          </div>
          <h4 className="text-[11px] font-bold text-white mb-0.5">Self-Destruct</h4>
          <p className="text-[10px] text-slate-400 leading-tight">
            Auto-purges from S3 after 1 view or when the countdown timer expires.
          </p>
        </div>

        <div className="p-3 bg-slate-800/30 border border-slate-700/60 rounded-2xl">
          <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center mb-2 border border-sky-500/20">
            <Share2 className="w-3.5 h-3.5" />
          </div>
          <h4 className="text-[11px] font-bold text-white mb-0.5">Universal Share</h4>
          <p className="text-[10px] text-slate-400 leading-tight">
            Send via WhatsApp, Telegram, SMS, Email, or dynamic QR code.
          </p>
        </div>

        <div className="p-3 bg-slate-800/30 border border-slate-700/60 rounded-2xl">
          <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center mb-2 border border-purple-500/20">
            <Smartphone className="w-3.5 h-3.5" />
          </div>
          <h4 className="text-[11px] font-bold text-white mb-0.5">No-Login Receiver</h4>
          <p className="text-[10px] text-slate-400 leading-tight">
            Recipients tap your link to decrypt and download directly.
          </p>
        </div>
      </div>

      {/* Trust Footer */}
      <div className="text-center pt-2 border-t border-slate-800">
        <p className="text-[10px] text-slate-500 font-mono">
          SECUREX v2.4 • Web Crypto AES-GCM • E2EE
        </p>
      </div>
    </div>
  );
};
