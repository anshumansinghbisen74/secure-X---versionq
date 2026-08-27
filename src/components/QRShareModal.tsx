import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Key,
  Clock,
  Eye,
  X,
  Download,
  Share2,
  Send,
  MessageCircle,
  Mail,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { FileShareMetadata } from '../types';
import { formatBytes } from '../utils/crypto';

interface QRShareModalProps {
  share: FileShareMetadata;
  password: string;
  onClose: () => void;
  onOpenReceiver: (shareId: string, password?: string) => void;
}

export const QRShareModal: React.FC<QRShareModalProps> = ({
  share,
  password,
  onClose,
  onOpenReceiver,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [copiedBundle, setCopiedBundle] = useState(false);

  // Secure URL and QR payload (Strictly NO password in URL or QR payload)
  const secureShareUrl = `${window.location.origin}/#receive/${share.id}`;
  const qrPayload = secureShareUrl;

  const formattedShareMessage = `🔐 SECUREX Encrypted File Transfer\n\n📄 File: ${share.originalFileName} (${formatBytes(share.fileSize)})\n🔗 Share Link: ${secureShareUrl}\n🔑 Access Passkey: ${password}\n\n⏱️ Expiry: ${new Date(share.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\n👁️ Max Views: ${share.maxViews === 1 ? '1 View (Self-Destructs)' : `${share.maxViews} Views`}\n\n(Client-Side AES-256-GCM Encrypted. Passkey is required to decrypt.)`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(secureShareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyPassword = () => {
    navigator.clipboard.writeText(password);
    setCopiedPassword(true);
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  const handleCopyBundle = () => {
    navigator.clipboard.writeText(formattedShareMessage);
    setCopiedBundle(true);
    setTimeout(() => setCopiedBundle(false), 2000);
  };

  // WhatsApp Share
  const handleWhatsAppShare = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(formattedShareMessage)}`;
    window.open(waUrl, '_blank');
  };

  // Telegram Share
  const handleTelegramShare = () => {
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(secureShareUrl)}&text=${encodeURIComponent(`SECUREX: ${share.originalFileName}\nPasskey: ${password}`)}`;
    window.open(tgUrl, '_blank');
  };

  // SMS Share
  const handleSmsShare = () => {
    const smsUrl = `sms:?&body=${encodeURIComponent(formattedShareMessage)}`;
    window.location.href = smsUrl;
  };

  // Email Share
  const handleEmailShare = () => {
    const mailUrl = `mailto:?subject=${encodeURIComponent(`SECUREX: Secure Encrypted File (${share.originalFileName})`)}&body=${encodeURIComponent(formattedShareMessage)}`;
    window.location.href = mailUrl;
  };

  // Native Web Share API
  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `SECUREX: ${share.originalFileName}`,
          text: formattedShareMessage,
          url: secureShareUrl,
        });
      } catch (err) {
        // User cancelled or share failed
      }
    } else {
      handleCopyBundle();
    }
  };

  const handleDownloadQR = () => {
    const svg = document.getElementById('share-qr-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width + 40;
      canvas.height = img.height + 40;
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 20, 20);
        const pngFile = canvas.toDataURL('image/png');
        const downloadLink = document.createElement('a');
        downloadLink.download = `SECUREX_${share.originalFileName}.png`;
        downloadLink.href = pngFile;
        downloadLink.click();
      }
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-slate-900/95 border border-slate-700/80 rounded-3xl p-5 shadow-[0_10px_50px_rgba(0,0,0,0.8)] flex flex-col items-center relative max-h-[92vh] overflow-y-auto backdrop-blur-xl">
        {/* Close Button */}
        <button
          id="qr-modal-close-btn"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Badge */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-full text-cyan-400 text-[10px] font-bold uppercase tracking-wider mb-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>AES-256 Client-Side Encrypted</span>
        </div>

        <h3 className="text-base font-extrabold text-white text-center tracking-tight mb-1 truncate max-w-[260px]">
          {share.originalFileName}
        </h3>
        <p className="text-[11px] text-slate-400 text-center mb-3">
          {formatBytes(share.fileSize)} • Receiver needs passkey to decrypt
        </p>

        {/* QR Code Container (Contains only secure URL, NO password) */}
        <div className="bg-white p-3.5 rounded-3xl shadow-inner border-2 border-slate-200/80 mb-3.5 flex flex-col items-center relative group">
          <QRCodeSVG
            id="share-qr-svg"
            value={qrPayload}
            size={160}
            level="H"
            includeMargin={false}
          />
          <button
            id="qr-download-btn"
            onClick={handleDownloadQR}
            title="Download QR Image"
            className="absolute bottom-2 right-2 bg-slate-900 text-white p-2 rounded-xl opacity-80 group-hover:opacity-100 hover:scale-105 transition shadow cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Security Parameters Info Pill */}
        <div className="w-full grid grid-cols-2 gap-2 mb-3 text-[11px]">
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-2.5 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="truncate">
              <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-medium">Expires in</span>
              <span className="font-bold text-white text-[11px]">
                {new Date(share.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-2.5 flex items-center gap-2">
            <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="truncate">
              <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-medium">Max Views</span>
              <span className="font-bold text-white text-[11px]">
                {share.maxViews === 1 ? '1 View (Self-Destruct)' : `${share.maxViews} Views`}
              </span>
            </div>
          </div>
        </div>

        {/* Password Display Field */}
        <div className="w-full bg-slate-800/40 border border-slate-700/70 rounded-2xl p-3 mb-3 flex items-center justify-between backdrop-blur-sm">
          <div className="flex items-center gap-2.5 overflow-hidden mr-2">
            <Key className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="truncate">
              <span className="text-[9px] text-slate-400 block uppercase font-bold tracking-wider">
                Decryption Passkey
              </span>
              <span className="text-xs font-mono text-cyan-300 font-bold select-all tracking-wider">
                {password}
              </span>
            </div>
          </div>
          <button
            id="copy-password-btn"
            onClick={handleCopyPassword}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition shrink-0 cursor-pointer"
            title="Copy Password"
          >
            {copiedPassword ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>

        {/* One-Tap Instant Messaging Share Channel Grid */}
        <div className="w-full mb-3">
          <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider block mb-1.5 px-0.5">
            Share Directly Via:
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              id="share-whatsapp-btn"
              onClick={handleWhatsAppShare}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 transition cursor-pointer"
              title="Share to WhatsApp"
            >
              <MessageCircle className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] font-bold">WhatsApp</span>
            </button>

            <button
              id="share-telegram-btn"
              onClick={handleTelegramShare}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-400 transition cursor-pointer"
              title="Share to Telegram"
            >
              <Send className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] font-bold">Telegram</span>
            </button>

            <button
              id="share-email-btn"
              onClick={handleEmailShare}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-300 transition cursor-pointer"
              title="Share via Email"
            >
              <Mail className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] font-bold">Email</span>
            </button>

            <button
              id="share-sms-btn"
              onClick={handleSmsShare}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 transition cursor-pointer"
              title="Share via SMS"
            >
              <Smartphone className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] font-bold">SMS</span>
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              id="copy-link-btn"
              onClick={handleCopyLink}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
              <span>{copiedLink ? 'Copied Link' : 'Copy Link'}</span>
            </button>
            <button
              id="copy-bundle-btn"
              onClick={handleCopyBundle}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer"
            >
              {copiedBundle ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{copiedBundle ? 'Copied All' : 'Copy Message'}</span>
            </button>
          </div>

          <button
            id="test-receiver-btn"
            onClick={() => onOpenReceiver(share.id, password)}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-900 font-extrabold text-xs uppercase tracking-widest shadow-[0_4px_15px_rgba(34,211,238,0.3)] transition active:scale-[0.98] cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 stroke-[2.5]" />
            <span>Open Receiver Decrypt View</span>
          </button>
        </div>
      </div>
    </div>
  );
};
