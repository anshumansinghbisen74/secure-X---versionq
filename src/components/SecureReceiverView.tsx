import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  Lock,
  Key,
  Eye,
  Clock,
  CheckCircle,
  AlertTriangle,
  FileText,
  Image as ImageIcon,
  Video as VideoIcon,
  Flame,
  ShieldCheck,
  EyeOff,
  Sparkles,
  ArrowLeft,
  Download,
  Share2,
  HardDrive,
  FileCode,
  Check,
} from 'lucide-react';
import { decryptFileAES256, deriveAuthVerifier, formatBytes } from '../utils/crypto';
import { FileShareMetadata } from '../types';

interface SecureReceiverViewProps {
  shareId: string;
  initialPassword?: string;
  onBackToMain: () => void;
}

export const SecureReceiverView: React.FC<SecureReceiverViewProps> = ({
  shareId,
  initialPassword = '',
  onBackToMain,
}) => {
  const [password, setPassword] = useState<string>(initialPassword);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [metadata, setMetadata] = useState<Partial<FileShareMetadata> | null>(null);
  const [loadingMeta, setLoadingMeta] = useState<boolean>(true);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPurged, setIsPurged] = useState<boolean>(false);
  const [purgeReason, setPurgeReason] = useState<string | null>(null);

  // Decrypted Media State
  const [decryptedUrl, setDecryptedUrl] = useState<string | null>(null);
  const [decryptedBlob, setDecryptedBlob] = useState<Blob | null>(null);
  const [decryptedText, setDecryptedText] = useState<string | null>(null);
  const [decryptedCategory, setDecryptedCategory] = useState<'image' | 'video' | 'document' | 'other'>('document');
  const [viewsRemaining, setViewsRemaining] = useState<number | null>(null);
  const [autoPurgedAfterView, setAutoPurgedAfterView] = useState<boolean>(false);
  const [shieldActive, setShieldActive] = useState<boolean>(false);
  const [downloadedSuccessfully, setDownloadedSuccessfully] = useState<boolean>(false);

  // Time remaining countdown
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);

  // Floating watermark position
  const [watermarkPos, setWatermarkPos] = useState({ top: 40, left: 30 });

  // Update password if initialPassword changes
  useEffect(() => {
    if (initialPassword) {
      setPassword(initialPassword);
    }
  }, [initialPassword]);

  // Load public share metadata
  const fetchMetadata = async () => {
    try {
      setLoadingMeta(true);
      setErrorMsg(null);

      const res = await fetch(`/api/shares/${shareId}`);
      if (res.status === 404) {
        setIsPurged(true);
        setPurgeReason('destroyed');
        setErrorMsg('This file share does not exist or has been permanently destroyed.');
        return;
      }
      if (res.status === 410) {
        const data = await res.json();
        setIsPurged(true);
        setPurgeReason(data.purgeReason || 'expired');
        setErrorMsg(data.error || 'This file has expired and was cryptographically shredded.');
        return;
      }

      const data = await res.json();
      setMetadata(data.share);
      setViewsRemaining(data.share.viewsRemaining);

      const timeLeftSec = Math.max(0, Math.floor((data.share.expiresAt - Date.now()) / 1000));
      setSecondsRemaining(timeLeftSec);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load file information');
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    fetchMetadata();
  }, [shareId]);

  // Expiration countdown
  useEffect(() => {
    if (secondsRemaining === null || secondsRemaining <= 0) return;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          setIsPurged(true);
          setPurgeReason('expired');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [secondsRemaining]);

  // Dynamic watermark movement to prevent static photographic capture
  useEffect(() => {
    if (!decryptedUrl && !decryptedText) return;
    const interval = setInterval(() => {
      setWatermarkPos({
        top: Math.floor(Math.random() * 70) + 15,
        left: Math.floor(Math.random() * 60) + 10,
      });
    }, 4000);
    return () => clearInterval(interval);
  }, [decryptedUrl, decryptedText]);

  // Anti-Screenshot / Window Blur Protection Shield
  useEffect(() => {
    const handleBlur = () => {
      setShieldActive(true);
    };
    const handleFocus = () => {
      setShieldActive(false);
    };

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      // Revoke ObjectURL on cleanup
      if (decryptedUrl) {
        URL.revokeObjectURL(decryptedUrl);
      }
    };
  }, [decryptedUrl]);

  // Handle Decryption Attempt
  const handleDecrypt = async () => {
    if (!password.trim()) {
      setErrorMsg('Please enter the decryption password.');
      return;
    }
    if (!metadata || !metadata.iv || !metadata.salt) {
      setErrorMsg('Missing cryptographic parameters.');
      return;
    }

    try {
      setIsDecrypting(true);
      setErrorMsg(null);

      // Derive zero-knowledge proof-of-password verifier
      const authVerifier = await deriveAuthVerifier(password.trim(), metadata.salt);

      // Step 1: Download ciphertext buffer from server / S3
      const accessRes = await fetch(`/api/shares/${shareId}/access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authVerifier,
          clientDetails: `Decrypted in secure sandbox at ${new Date().toLocaleTimeString()}`,
        }),
      });

      if (!accessRes.ok) {
        const errorData = await accessRes.json().catch(() => ({}));
        if (accessRes.status === 401) {
          throw new Error(errorData.error || 'Incorrect access passkey. Please check password and try again.');
        }
        if (accessRes.status === 410) {
          setIsPurged(true);
          setPurgeReason('max_views_reached');
        }
        throw new Error(errorData.error || 'Failed to download encrypted ciphertext');
      }

      const isPurgedNow = accessRes.headers.get('x-auto-purged') === 'true';
      const viewsLeft = accessRes.headers.get('x-views-remaining');
      if (viewsLeft !== null) {
        setViewsRemaining(parseInt(viewsLeft, 10));
      }
      if (isPurgedNow) {
        setAutoPurgedAfterView(true);
      }

      const cipherBuffer = await accessRes.arrayBuffer();

      // Step 2: Zero-Knowledge in-memory AES-256-GCM Decryption (Runs locally on receiver's device)
      let decryptedBuffer: ArrayBuffer;
      try {
        decryptedBuffer = await decryptFileAES256(
          cipherBuffer,
          password.trim(),
          metadata.iv,
          metadata.salt
        );
      } catch (decryptErr) {
        // Log failed password attempt on backend
        await fetch(`/api/shares/${shareId}/fail`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'Incorrect Password / GCM Auth Tag Failed' }),
        }).catch(() => {});

        throw new Error('Incorrect passkey or corrupted ciphertext payload.');
      }

      // Step 3: Parse and present decrypted media in memory
      const mime = metadata.mimeType || 'application/octet-stream';
      const category = metadata.fileCategory || 'document';
      setDecryptedCategory(category);

      const blob = new Blob([decryptedBuffer], { type: mime });
      setDecryptedBlob(blob);
      const url = URL.createObjectURL(blob);
      setDecryptedUrl(url);

      if (
        mime.startsWith('text/') ||
        mime.includes('json') ||
        metadata.originalFileName?.endsWith('.txt') ||
        metadata.originalFileName?.endsWith('.md')
      ) {
        const textDecoder = new TextDecoder();
        setDecryptedText(textDecoder.decode(decryptedBuffer));
      }
    } catch (err: any) {
      console.error('Decryption failed:', err);
      setErrorMsg(err.message || 'Decryption failed. Please check password.');
    } finally {
      setIsDecrypting(false);
    }
  };

  // Download decrypted file to receiver's disk
  const handleSaveToDisk = () => {
    if (!decryptedBlob && !decryptedUrl) return;

    const fileName = metadata?.originalFileName || 'decrypted_file.bin';
    const downloadUrl = decryptedUrl || URL.createObjectURL(decryptedBlob!);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setDownloadedSuccessfully(true);
    setTimeout(() => setDownloadedSuccessfully(false), 3000);
  };

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  return (
    <div
      className="flex-1 flex flex-col p-4 relative select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Top Bar with Back Button */}
      <div className="flex items-center justify-between mb-3">
        <button
          id="receiver-back-btn"
          onClick={onBackToMain}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 font-bold uppercase tracking-wider transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Exit Vault</span>
        </button>

        <div className="flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-full text-cyan-400 text-[10px] font-bold uppercase tracking-wider">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          <span>Receiver Decrypt View</span>
        </div>
      </div>

      {loadingMeta ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12">
          <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-3">
            <Lock className="w-6 h-6 text-cyan-400 animate-pulse" />
          </div>
          <span className="text-xs text-slate-300 font-bold uppercase tracking-wider">
            Fetching Encrypted Package...
          </span>
        </div>
      ) : isPurged ? (
        /* Purged / Self-Destructed Banner */
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-3 shadow-[0_0_25px_rgba(244,63,94,0.2)]">
            <Flame className="w-8 h-8 animate-bounce" />
          </div>
          <h3 className="text-base font-extrabold text-white mb-1 tracking-tight">
            File Cryptographically Shredded
          </h3>
          <p className="text-xs text-slate-400 max-w-xs mb-4">
            {purgeReason === 'max_views_reached'
              ? 'This secure file reached its maximum view limit and was permanently destroyed.'
              : purgeReason === 'expired'
              ? 'This secure file expired and was automatically deleted from cloud storage.'
              : 'This file share has been revoked and destroyed.'}
          </p>
          <button
            onClick={onBackToMain}
            className="px-5 py-2.5 bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition cursor-pointer"
          >
            Return to Vault
          </button>
        </div>
      ) : !decryptedUrl && !decryptedText ? (
        /* Password & Decrypt Screen */
        <div className="flex-1 flex flex-col">
          {/* Sender Share Banner */}
          <div className="mb-3 px-3.5 py-2 bg-gradient-to-r from-cyan-500/10 to-emerald-500/10 border border-cyan-500/20 rounded-2xl flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="text-[11px]">
              <span className="font-bold text-white block">A secure encrypted file was shared with you</span>
              <span className="text-slate-400 text-[10px]">Zero-Knowledge: Decrypts locally on your device. No login required.</span>
            </div>
          </div>

          {/* File Card Info */}
          <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 mb-3.5 backdrop-blur-sm shadow-xl">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center justify-center shrink-0">
                {metadata?.fileCategory === 'image' && <ImageIcon className="w-6 h-6" />}
                {metadata?.fileCategory === 'video' && <VideoIcon className="w-6 h-6" />}
                {metadata?.fileCategory === 'document' && <FileText className="w-6 h-6" />}
                {(!metadata?.fileCategory || metadata?.fileCategory === 'other') && (
                  <FileText className="w-6 h-6" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {metadata?.originalFileName || 'Protected File'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {formatBytes(metadata?.fileSize || 0)} • AES-256-GCM Encrypted
                </p>
              </div>
            </div>

            {/* Badges Grid */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-900/80 border border-slate-700/60 rounded-xl p-2.5 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-medium">Time Left</span>
                  <span className="font-bold text-white font-mono">
                    {secondsRemaining !== null ? formatCountdown(secondsRemaining) : '--:--'}
                  </span>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-700/60 rounded-xl p-2.5 flex items-center gap-2">
                <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-medium">Remaining Views</span>
                  <span className="font-bold text-white">
                    {viewsRemaining !== null
                      ? `${viewsRemaining} of ${metadata?.maxViews}`
                      : `${metadata?.maxViews} Views`}
                  </span>
                </div>
              </div>
            </div>

            {metadata?.passwordHint && (
              <div className="mt-3 p-2.5 bg-slate-900/90 border border-slate-700/60 rounded-xl text-[11px] text-slate-300">
                <span className="text-cyan-400 font-bold uppercase text-[9px] tracking-wider block mb-0.5">Sender Hint:</span>
                <span className="italic">"{metadata.passwordHint}"</span>
              </div>
            )}
          </div>

          {/* Decryption Input Card */}
          <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 mb-3.5 backdrop-blur-sm shadow-xl">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-cyan-400" />
                <span>Decryption Passkey</span>
              </label>

              {initialPassword && (
                <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-bold">
                  Key Auto-Loaded
                </span>
              )}
            </div>

            <div className="relative mb-3">
              <input
                id="receiver-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter decryption password"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-3 text-xs text-cyan-300 font-mono tracking-wider focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3.5 text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>

            {errorMsg && (
              <div className="mb-3 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              id="decrypt-file-btn"
              type="button"
              onClick={handleDecrypt}
              disabled={isDecrypting || !password.trim()}
              className="w-full py-4 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-900 font-extrabold text-xs uppercase tracking-widest shadow-[0_4px_15px_rgba(34,211,238,0.3)] flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              {isDecrypting ? (
                <>
                  <Lock className="w-4 h-4 animate-spin stroke-[2.5]" />
                  <span>Decrypting locally on your device...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
                  <span>Decrypt & Access File</span>
                </>
              )}
            </button>
          </div>

          <div className="p-3 bg-white/5 border border-white/10 rounded-2xl text-[11px] text-slate-400 space-y-1">
            <span className="font-bold text-cyan-400 uppercase tracking-wider text-[9px] block">Zero-Knowledge Architecture:</span>
            <p>
              The original file is reconstructed and decrypted purely in your browser's RAM via Web Crypto AES-256-GCM. The server never sees the plaintext file or the key.
            </p>
          </div>
        </div>
      ) : (
        /* Decrypted View & Download Screen */
        <div className="flex-1 flex flex-col relative overflow-hidden">
          {/* Burn Warning Banner */}
          {autoPurgedAfterView && (
            <div className="mb-2 p-2 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-300 text-xs flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
              <span>
                <strong>1-View Reached:</strong> Ciphertext deleted from server. Save your decrypted file below!
              </span>
            </div>
          )}

          {/* Secure Viewer Container with Anti-Screenshot Shield */}
          <div
            className="flex-1 bg-black rounded-2xl border-2 border-slate-800 relative overflow-hidden flex flex-col items-center justify-center select-none"
            style={{
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            {/* Screenshot Shield Protection Layer (Blurs when focus is lost) */}
            {shieldActive && (
              <div className="absolute inset-0 z-40 bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
                <ShieldAlert className="w-10 h-10 text-amber-400 mb-2" />
                <h4 className="text-sm font-bold text-slate-100 mb-1">
                  Screen Shield Activated
                </h4>
                <p className="text-xs text-slate-400">
                  Content hidden to protect secure assets. Click anywhere inside the window to restore viewing.
                </p>
              </div>
            )}

            {/* Dynamic Watermark */}
            {metadata?.watermarkEnabled && (
              <div
                className="absolute pointer-events-none z-30 transition-all duration-1000 opacity-25 font-mono text-[10px] text-white rotate-[-15deg] whitespace-nowrap bg-black/40 px-2 py-1 rounded"
                style={{
                  top: `${watermarkPos.top}%`,
                  left: `${watermarkPos.left}%`,
                }}
              >
                <span>SECUREX • {metadata.originalFileName} • {new Date().toLocaleTimeString()}</span>
              </div>
            )}

            {/* Media Renderers */}
            {decryptedCategory === 'image' && decryptedUrl && (
              <div className="w-full h-full flex items-center justify-center p-2 relative">
                <img
                  src={decryptedUrl}
                  alt="Decrypted secure content"
                  className="max-w-full max-h-[380px] object-contain rounded-lg pointer-events-none"
                  draggable={false}
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            {decryptedCategory === 'video' && decryptedUrl && (
              <div className="w-full h-full flex items-center justify-center p-2">
                <video
                  src={decryptedUrl}
                  controls
                  controlsList="noplaybackrate"
                  className="max-w-full max-h-[380px] rounded-lg"
                />
              </div>
            )}

            {decryptedText && (
              <div className="w-full h-full p-4 overflow-y-auto font-mono text-xs text-emerald-300 whitespace-pre-wrap select-none bg-slate-950/90 rounded-xl max-h-[380px]">
                {decryptedText}
              </div>
            )}

            {decryptedCategory === 'document' && !decryptedText && decryptedUrl && (
              <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center">
                <FileText className="w-12 h-12 text-emerald-400 mb-2" />
                <h4 className="text-xs font-bold text-slate-100 mb-1 truncate max-w-xs">
                  {metadata?.originalFileName}
                </h4>
                <p className="text-[11px] text-slate-400 max-w-xs mb-3">
                  Document decrypted in memory.
                </p>
                <div className="w-full max-h-[260px] overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                  <iframe
                    src={decryptedUrl}
                    title="Protected Document Viewer"
                    className="w-full h-56 border-none pointer-events-auto"
                  />
                </div>
              </div>
            )}

            {decryptedCategory === 'other' && !decryptedText && (
              <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center">
                <FileCode className="w-14 h-14 text-cyan-400 mb-3" />
                <h4 className="text-sm font-bold text-white mb-1 truncate max-w-xs">
                  {metadata?.originalFileName}
                </h4>
                <p className="text-xs text-slate-400 mb-4">
                  {formatBytes(metadata?.fileSize || 0)} • Ready to download to your device
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons: Save/Download Decrypted File + Exit */}
          <div className="mt-3 flex flex-col gap-2">
            <button
              id="save-decrypted-file-btn"
              onClick={handleSaveToDisk}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider rounded-2xl shadow-[0_4px_15px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              {downloadedSuccessfully ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Saved to Device Successfully!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 stroke-[2.5]" />
                  <span>Save / Download Original File</span>
                </>
              )}
            </button>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/70 rounded-2xl flex items-center justify-between text-xs backdrop-blur-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                <span className="text-white font-bold text-[10px] uppercase tracking-wider truncate">
                  {metadata?.originalFileName}
                </span>
              </div>

              <button
                id="close-secure-viewer-btn"
                onClick={() => {
                  if (decryptedUrl) URL.revokeObjectURL(decryptedUrl);
                  setDecryptedUrl(null);
                  setDecryptedText(null);
                  setDecryptedBlob(null);
                  onBackToMain();
                }}
                className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[10px] font-bold uppercase tracking-wider rounded-xl transition cursor-pointer shrink-0"
              >
                Exit Viewer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
