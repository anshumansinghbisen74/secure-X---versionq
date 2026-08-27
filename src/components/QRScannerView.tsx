import React, { useState, useEffect, useRef } from 'react';
import jsQR from 'jsqr';
import { Camera, Image as ImageIcon, Flashlight, RefreshCw, AlertCircle, ArrowRight, ShieldCheck, Zap, ArrowLeft } from 'lucide-react';
import { decodeQRFromImage, parseQRSharePayload } from '../utils/qr';

interface QRScannerViewProps {
  onScanSuccess: (shareId: string, password?: string) => void;
  onClose?: () => void;
}

export const QRScannerView: React.FC<QRScannerViewProps> = ({ onScanSuccess, onClose }) => {
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(true);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState<string>('');
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Start camera stream
  const startCamera = async () => {
    stopCamera();
    setErrorMsg(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access not supported in this browser environment');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        setHasCameraPermission(true);
        setIsScanning(true);
        scanFrame();
      }
    } catch (err: any) {
      console.warn('Camera initialization warning:', err);
      setHasCameraPermission(false);
      setErrorMsg(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. You can scan by uploading a QR image below or typing the share ID.'
          : 'Could not access device camera. Please upload a QR code image or enter ID directly.'
      );
    }
  };

  // Stop camera stream
  const stopCamera = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  // Scan frame continuously with jsQR
  const scanFrame = () => {
    if (!videoRef.current || !canvasRef.current || !isScanning) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
      canvas.height = video.videoHeight;
      canvas.width = video.videoWidth;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });

      if (code && code.data) {
        const parsed = parseQRSharePayload(code.data);
        if (parsed && parsed.shareId) {
          stopCamera();
          onScanSuccess(parsed.shareId, parsed.password);
          return;
        }
      }
    }

    animationFrameRef.current = requestAnimationFrame(scanFrame);
  };

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, [facingMode]);

  // Handle uploaded QR image
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingImage(true);
    setErrorMsg(null);

    try {
      const decodedData = await decodeQRFromImage(file);
      if (decodedData) {
        const parsed = parseQRSharePayload(decodedData);
        if (parsed && parsed.shareId) {
          stopCamera();
          onScanSuccess(parsed.shareId, parsed.password);
          return;
        } else {
          setErrorMsg(`Found QR content (${decodedData}) but it is not a valid SecureVault share.`);
        }
      } else {
        setErrorMsg('No valid QR code found in the uploaded image. Please try another photo.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to scan QR image');
    } finally {
      setIsProcessingImage(false);
    }
  };

  // Handle manual code entry
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;

    const parsed = parseQRSharePayload(manualCode.trim());
    if (parsed && parsed.shareId) {
      stopCamera();
      onScanSuccess(parsed.shareId, parsed.password);
    } else {
      setErrorMsg('Invalid Share ID or Link format');
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && 'applyConstraints' in track) {
      try {
        const newStatus = !torchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: newStatus }],
        });
        setTorchOn(newStatus);
      } catch (err) {
        console.warn('Torch not supported on this device/browser');
      }
    }
  };

  const flipCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  return (
    <div className="flex-1 flex flex-col p-4 overflow-y-auto">
      {/* Header with Immersive UI Styling */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-400 border border-white/10 transition cursor-pointer shrink-0"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest">
                Live Optical Decoder
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
            </div>
            <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-cyan-400" />
              <span>Scan Receiver QR</span>
            </h2>
            <p className="text-xs text-slate-400">
              Point camera at transfer QR to decrypt payload
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            id="scanner-torch-btn"
            onClick={toggleTorch}
            className={`p-2 rounded-xl border transition ${
              torchOn
                ? 'bg-amber-400 text-slate-950 font-bold border-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.5)]'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
            }`}
            title="Toggle Flashlight"
          >
            <Flashlight className="w-4 h-4" />
          </button>
          <button
            id="scanner-flip-btn"
            onClick={flipCamera}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-cyan-400 transition"
            title="Flip Camera"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Camera Viewfinder Box */}
      <div className="relative w-full aspect-square max-h-[300px] bg-black rounded-3xl overflow-hidden border border-slate-700/80 flex items-center justify-center shadow-2xl mb-4 group ring-1 ring-cyan-500/20">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          muted
          playsInline
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Optical HUD Reticle & Laser Scan Line */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
          <div className="w-48 h-48 border border-cyan-400/40 rounded-3xl relative flex items-center justify-center shadow-[0_0_25px_rgba(34,211,238,0.2)]">
            {/* Corner Bracket Accents */}
            <div className="absolute -top-1 -left-1 w-6 h-6 border-t-3 border-l-3 border-cyan-400 rounded-tl-xl"></div>
            <div className="absolute -top-1 -right-1 w-6 h-6 border-t-3 border-r-3 border-cyan-400 rounded-tr-xl"></div>
            <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-3 border-l-3 border-emerald-400 rounded-bl-xl"></div>
            <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-3 border-r-3 border-emerald-400 rounded-br-xl"></div>

            {/* Animated Laser Scan Bar */}
            <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22d3ee] animate-pulse"></div>
          </div>
        </div>

        {/* Camera Permission fallback message */}
        {hasCameraPermission === false && (
          <div className="absolute inset-0 bg-slate-950/90 p-4 flex flex-col items-center justify-center text-center backdrop-blur-sm">
            <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
            <p className="text-xs text-white font-bold mb-1 uppercase tracking-wider">Camera Stream Inactive</p>
            <p className="text-[11px] text-slate-400 max-w-xs mb-3">
              Upload a QR code screenshot or enter the share ID manually below.
            </p>
            <button
              onClick={startCamera}
              className="px-4 py-2 bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold uppercase tracking-wider rounded-xl text-cyan-400 transition"
            >
              Retry Camera
            </button>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="mb-3 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Alternative 1: Upload QR Photo */}
      <div className="mb-3">
        <label
          htmlFor="qr-file-input"
          className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-dashed border-slate-700/80 bg-slate-800/40 hover:bg-slate-800/80 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition backdrop-blur-sm ${
            isProcessingImage ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <ImageIcon className="w-4 h-4 text-cyan-400" />
          <span>{isProcessingImage ? 'Decoding QR...' : 'Scan from Photo Gallery'}</span>
          <input
            id="qr-file-input"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
            disabled={isProcessingImage}
          />
        </label>
      </div>

      {/* Alternative 2: Manual Share ID Entry */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-2xl p-3.5 backdrop-blur-sm shadow-lg">
        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1.5">
          Or Enter Share ID / Secure Link Manually:
        </span>
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            id="manual-share-id-input"
            type="text"
            placeholder="e.g. d7b8a1c94e02 or link"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-cyan-300 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 font-mono tracking-wider"
          />
          <button
            id="manual-submit-btn"
            type="submit"
            disabled={!manualCode.trim()}
            className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-900 font-extrabold rounded-xl text-xs uppercase tracking-wider flex items-center gap-1.5 transition shadow-[0_2px_10px_rgba(34,211,238,0.3)] cursor-pointer"
          >
            <span>Open</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
