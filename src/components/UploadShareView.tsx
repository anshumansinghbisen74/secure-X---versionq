import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Video as VideoIcon,
  Lock,
  Key,
  Clock,
  Eye,
  ShieldCheck,
  RefreshCw,
  EyeOff,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  encryptFileAES256,
  deriveAuthVerifier,
  generateSecurePassword,
  formatBytes,
} from '../utils/crypto';
import { FileShareMetadata } from '../types';

interface UploadShareViewProps {
  onUploadSuccess: (share: FileShareMetadata, password: string) => void;
  senderId: string;
  token?: string;
}

export const UploadShareView: React.FC<UploadShareViewProps> = ({
  onUploadSuccess,
  senderId,
  token,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileCategory, setFileCategory] = useState<'image' | 'video' | 'document' | 'other'>('document');
  const [password, setPassword] = useState<string>(() => generateSecurePassword(16));
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [passwordHint, setPasswordHint] = useState<string>('');
  const [expiryMinutes, setExpiryMinutes] = useState<number>(60); // 1 hour default
  const [maxViews, setMaxViews] = useState<number>(1); // 1 view default (burn after reading)
  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(true);
  const [notifyOnAccess, setNotifyOnAccess] = useState<boolean>(true);
  const [isEncrypting, setIsEncrypting] = useState<boolean>(false);
  const [encryptionProgress, setEncryptionProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const categorizeFile = (file: File): 'image' | 'video' | 'document' | 'other' => {
    const type = file.type;
    if (type.startsWith('image/')) return 'image';
    if (type.startsWith('video/')) return 'video';
    if (
      type.includes('pdf') ||
      type.includes('document') ||
      type.includes('sheet') ||
      type.includes('presentation') ||
      type.includes('text') ||
      file.name.endsWith('.pdf') ||
      file.name.endsWith('.doc') ||
      file.name.endsWith('.docx') ||
      file.name.endsWith('.txt') ||
      file.name.endsWith('.md')
    ) {
      return 'document';
    }
    return 'other';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 50 * 1024 * 1024) {
        setErrorMsg('File size limit is 50MB for zero-knowledge encryption.');
        return;
      }
      setSelectedFile(file);
      setFileCategory(categorizeFile(file));
      setErrorMsg(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (file.size > 50 * 1024 * 1024) {
        setErrorMsg('File size limit is 50MB for zero-knowledge encryption.');
        return;
      }
      setSelectedFile(file);
      setFileCategory(categorizeFile(file));
      setErrorMsg(null);
    }
  };

  const handleRegeneratePassword = () => {
    setPassword(generateSecurePassword(16));
  };

  const handleEncryptAndUpload = async () => {
    if (!selectedFile) {
      setErrorMsg('Please select a file to share.');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Please enter or generate an access password.');
      return;
    }

    try {
      setIsEncrypting(true);
      setErrorMsg(null);
      setEncryptionProgress(20);

      // Step 1: Read raw file array buffer
      const fileBuffer = await selectedFile.arrayBuffer();
      setEncryptionProgress(50);

      // Step 2: Zero-Knowledge Client-Side AES-256-GCM Encryption
      const encrypted = await encryptFileAES256(fileBuffer, password);
      const authVerifier = await deriveAuthVerifier(password.trim(), encrypted.saltBase64);
      setEncryptionProgress(80);

      // Step 3: Prepare form data with ciphertext buffer and cryptographic parameters
      const formData = new FormData();
      const cipherBlob = new Blob([encrypted.ciphertextBuffer], {
        type: 'application/octet-stream',
      });
      formData.append('file', cipherBlob, `${selectedFile.name}.enc`);
      formData.append('originalFileName', selectedFile.name);
      formData.append('fileSize', String(selectedFile.size));
      formData.append('mimeType', selectedFile.type || 'application/octet-stream');
      formData.append('fileCategory', fileCategory);
      formData.append('iv', encrypted.ivBase64);
      formData.append('salt', encrypted.saltBase64);
      formData.append('authVerifier', authVerifier);
      formData.append('expiresInMs', String(expiryMinutes * 60 * 1000));
      formData.append('maxViews', String(maxViews));
      formData.append('watermarkEnabled', String(watermarkEnabled));
      formData.append('notifyOnAccess', String(notifyOnAccess));
      if (passwordHint.trim()) {
        formData.append('passwordHint', passwordHint.trim());
      }

      setEncryptionProgress(90);

      // Step 4: Transmit ciphertext to server with JWT Authorization
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Server upload failed');
      }

      const data = await res.json();
      setEncryptionProgress(100);

      // Confetti celebration
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
      });

      onUploadSuccess(data.share, password);
    } catch (err: any) {
      console.error('Encryption/Upload error:', err);
      setErrorMsg(err.message || 'Encryption or upload failed');
    } finally {
      setIsEncrypting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col p-4 pb-6 overflow-y-auto">
      {/* Header with Immersive UI Styling */}
      <div className="mb-4">
        <div className="flex items-center gap-1.5 mb-1">
          <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest">
            Sender Mode
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
        </div>
        <h2 className="text-base font-extrabold text-white tracking-tight flex items-center justify-between">
          <span>Zero-Knowledge Transfer</span>
          <span className="text-[11px] font-mono font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
            AES-256-GCM
          </span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Files are encrypted in browser memory before uploading.
        </p>
      </div>

      {/* Military Grade & Self Destruct Feature Badges */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="flex items-center space-x-2.5 p-2.5 bg-white/5 rounded-2xl border border-white/10">
          <div className="p-1.5 bg-cyan-500/20 rounded-lg text-cyan-400 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-white uppercase tracking-wider truncate">Military Grade</p>
            <p className="text-[9px] text-slate-400 truncate">AES-256 bit active</p>
          </div>
        </div>
        <div className="flex items-center space-x-2.5 p-2.5 bg-white/5 rounded-2xl border border-white/10">
          <div className="p-1.5 bg-emerald-500/20 rounded-lg text-emerald-400 shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-white uppercase tracking-wider truncate">Self Destruct</p>
            <p className="text-[9px] text-slate-400 truncate">Auto-purges on expiry</p>
          </div>
        </div>
      </div>

      {/* File Dropzone */}
      <div
        id="file-dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`w-full rounded-3xl border-2 border-dashed transition-all p-4 flex flex-col items-center justify-center cursor-pointer mb-4 ${
          selectedFile
            ? 'border-cyan-400 bg-cyan-950/20 shadow-[0_0_20px_rgba(34,211,238,0.15)] ring-1 ring-cyan-500/30'
            : 'border-slate-700/80 bg-slate-900/50 hover:bg-slate-900/80 hover:border-cyan-500/50'
        }`}
      >
        <input
          ref={fileInputRef}
          id="file-input-native"
          type="file"
          className="hidden"
          onChange={handleFileChange}
        />

        {selectedFile ? (
          <div className="flex items-center gap-3 w-full">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0 border border-cyan-500/30">
              {fileCategory === 'image' && <ImageIcon className="w-5 h-5" />}
              {fileCategory === 'video' && <VideoIcon className="w-5 h-5" />}
              {fileCategory === 'document' && <FileText className="w-5 h-5" />}
              {fileCategory === 'other' && <FileText className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-white block truncate">
                {selectedFile.name}
              </span>
              <span className="text-[11px] text-slate-400">
                {formatBytes(selectedFile.size)} • {fileCategory.toUpperCase()}
              </span>
            </div>
            <span className="px-2.5 py-1 bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 text-[10px] font-bold uppercase tracking-wider rounded-lg shrink-0">
              Ready
            </span>
          </div>
        ) : (
          <>
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 text-cyan-400 flex items-center justify-center mb-2 shadow-inner">
              <UploadCloud className="w-6 h-6 stroke-[2.2]" />
            </div>
            <span className="text-xs font-bold text-slate-200 mb-0.5">
              Upload Documents & Media
            </span>
            <span className="text-[10px] text-slate-500 text-center">
              PDF, JPG, MP4, Docs (Max 50MB)
            </span>
          </>
        )}
      </div>

      {/* Encryption & Security Parameters Card */}
      <div className="bg-slate-800/40 border border-slate-700/80 rounded-2xl p-3.5 space-y-3 mb-4 backdrop-blur-sm">
        {/* Password Generator */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Key className="w-3 h-3 text-cyan-400" />
              <span>Access Password / Passkey</span>
            </label>
            <button
              id="regenerate-password-btn"
              type="button"
              onClick={handleRegeneratePassword}
              className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-bold uppercase tracking-wider"
            >
              <RefreshCw className="w-3 h-3" />
              <span>New Key</span>
            </button>
          </div>

          <div className="relative">
            <input
              id="encryption-password-input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter or generate passkey"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-cyan-300 font-mono tracking-wider focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-3 text-slate-500 hover:text-slate-300"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Optional Password Hint */}
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Passkey Hint (Optional)
          </label>
          <input
            id="password-hint-input"
            type="text"
            value={passwordHint}
            onChange={(e) => setPasswordHint(e.target.value)}
            placeholder="e.g. Project codename or secret phrase"
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400"
          />
        </div>

        {/* Expiry and Max Views Configuration */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {/* Expiry Time Picker */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
              <Clock className="w-3 h-3 text-emerald-400" />
              <span>Auto-Purge Expiry</span>
            </label>
            <select
              id="expiry-select"
              value={expiryMinutes}
              onChange={(e) => setExpiryMinutes(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 cursor-pointer"
            >
              <option value={5}>5 Minutes (Quick)</option>
              <option value={15}>15 Minutes</option>
              <option value={60}>1 Hour (Default)</option>
              <option value={360}>6 Hours</option>
              <option value={1440}>24 Hours (1 Day)</option>
              <option value={4320}>3 Days</option>
              <option value={10080}>7 Days</option>
            </select>
          </div>

          {/* Maximum Views Picker */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
              <Eye className="w-3 h-3 text-cyan-400" />
              <span>Max View Limit</span>
            </label>
            <select
              id="max-views-select"
              value={maxViews}
              onChange={(e) => setMaxViews(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 cursor-pointer"
            >
              <option value={1}>1 View (Burn After Reading)</option>
              <option value={2}>2 Views</option>
              <option value={5}>5 Views</option>
              <option value={10}>10 Views</option>
              <option value={50}>50 Views</option>
              <option value={9999}>Unlimited until Expiry</option>
            </select>
          </div>
        </div>

        {/* Security Toggles */}
        <div className="pt-2 border-t border-slate-700/60 space-y-2 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300 text-[11px] font-medium flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Dynamic Anti-Leak DRM Shield</span>
            </span>
            <input
              id="watermark-toggle"
              type="checkbox"
              checked={watermarkEnabled}
              onChange={(e) => setWatermarkEnabled(e.target.checked)}
              className="accent-cyan-400 w-4 h-4 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300 text-[11px] font-medium flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Live Audit Notification Alerts</span>
            </span>
            <input
              id="notify-toggle"
              type="checkbox"
              checked={notifyOnAccess}
              onChange={(e) => setNotifyOnAccess(e.target.checked)}
              className="accent-emerald-400 w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="mb-3 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Progress or Submit Button */}
      {isEncrypting ? (
        <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col items-center shadow-lg">
          <div className="flex items-center gap-2 text-xs text-cyan-400 font-bold uppercase tracking-wider mb-2">
            <Lock className="w-4 h-4 animate-spin" />
            <span>Encrypting with AES-256-GCM ({encryptionProgress}%)...</span>
          </div>
          <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-white/5">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${encryptionProgress}%` }}
            ></div>
          </div>
        </div>
      ) : (
        <button
          id="encrypt-and-share-btn"
          type="button"
          onClick={handleEncryptAndUpload}
          disabled={!selectedFile}
          className="w-full py-4 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl text-slate-900 font-extrabold text-xs uppercase tracking-widest shadow-[0_4px_15px_rgba(34,211,238,0.3)] flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
        >
          <Lock className="w-4 h-4 stroke-[2.4]" />
          <span>Encrypt & Generate QR Code</span>
        </button>
      )}
    </div>
  );
};
