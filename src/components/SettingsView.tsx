import React, { useState, useEffect } from 'react';
import {
  Settings,
  HardDrive,
  Cloud,
  ShieldCheck,
  Zap,
  Lock,
  Cpu,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Key,
} from 'lucide-react';
import { ServerConfigStatus } from '../types';
import { encryptFileAES256, decryptFileAES256 } from '../utils/crypto';

interface SettingsViewProps {
  senderId: string;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ senderId }) => {
  const [status, setStatus] = useState<ServerConfigStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [benchmarking, setBenchmarking] = useState<boolean>(false);
  const [benchmarkResult, setBenchmarkResult] = useState<{
    encTimeMs: number;
    decTimeMs: number;
    speedMBps: number;
  } | null>(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch (err) {
      console.error('Error loading server status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const runCryptoBenchmark = async () => {
    setBenchmarking(true);
    setBenchmarkResult(null);

    try {
      // Create a 2MB test payload
      const testSize = 2 * 1024 * 1024;
      const testBuffer = new Uint8Array(testSize);
      for (let i = 0; i < testSize; i++) {
        testBuffer[i] = i % 256;
      }
      const testPass = 'benchmark-secret-key-12345';

      // Measure AES-256 encryption speed
      const t0 = performance.now();
      const encrypted = await encryptFileAES256(testBuffer.buffer, testPass);
      const t1 = performance.now();

      // Measure AES-256 decryption speed
      const decrypted = await decryptFileAES256(
        encrypted.ciphertextBuffer,
        testPass,
        encrypted.ivBase64,
        encrypted.saltBase64
      );
      const t2 = performance.now();

      const encTimeMs = Math.round(t1 - t0);
      const decTimeMs = Math.round(t2 - t1);
      const totalTimeSec = (t2 - t0) / 1000;
      const speedMBps = parseFloat(((testSize / (1024 * 1024)) / totalTimeSec).toFixed(1));

      setBenchmarkResult({
        encTimeMs,
        decTimeMs,
        speedMBps,
      });
    } catch (err) {
      console.error('Benchmark failed:', err);
    } finally {
      setBenchmarking(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col p-4 overflow-y-auto pb-6 space-y-4">
      {/* Header with Immersive UI Styling */}
      <div>
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest">
            Cryptographic Node
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
        </div>
        <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-1.5">
          <Settings className="w-4 h-4 text-cyan-400" />
          <span>Storage & Security Engine</span>
        </h2>
        <p className="text-xs text-slate-400">
          Cloud storage backend, encryption specs, and hardware benchmarking
        </p>
      </div>

      {/* Storage Backend Card */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 backdrop-blur-sm shadow-lg">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-white flex items-center gap-1.5 uppercase tracking-wider">
            <HardDrive className="w-4 h-4 text-cyan-400" />
            <span>Storage Adapter Status</span>
          </h3>
          <button
            onClick={fetchStatus}
            className="p-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-cyan-400 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="p-3 bg-slate-900/90 rounded-2xl border border-slate-700/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <Cloud className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-white block text-xs">AWS S3 Cloud Storage</span>
                <span className="text-[10px] text-slate-400">
                  {status?.hasS3Configured
                    ? `Connected: ${status.s3Bucket || 'Active Bucket'}`
                    : 'Encrypted S3 Storage Engine (Active)'}
                </span>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                status?.hasS3Configured
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                  : 'bg-white/5 border border-white/10 text-cyan-400'
              }`}
            >
              {status?.hasS3Configured ? 'AWS S3' : 'Encrypted Local'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
            <div className="bg-slate-900/90 p-3 rounded-2xl border border-slate-700/70">
              <span className="text-slate-400 block text-[9px] uppercase font-bold tracking-wider mb-0.5">Active Vault Files</span>
              <span className="text-base font-extrabold text-cyan-400">
                {status?.activeSharesCount ?? 0}
              </span>
            </div>
            <div className="bg-slate-900/90 p-3 rounded-2xl border border-slate-700/70">
              <span className="text-slate-400 block text-[9px] uppercase font-bold tracking-wider mb-0.5">Shredded / Purged</span>
              <span className="text-base font-extrabold text-amber-400">
                {status?.totalPurgedCount ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Zero-Knowledge Security Specs */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 backdrop-blur-sm shadow-lg">
        <h3 className="text-xs font-bold text-white flex items-center gap-1.5 mb-3 uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Cryptographic Security Standards</span>
        </h3>

        <div className="space-y-2.5 text-[11px] text-slate-400">
          <div className="flex items-start gap-2.5 p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block text-[11px]">AES-256-GCM Cipher:</strong>
              Authenticated symmetric encryption with 128-bit integrity authentication tags.
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block text-[11px]">PBKDF2 Key Derivation:</strong>
              100,000 SHA-256 iterations with 16-byte random cryptographic salt.
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block text-[11px]">Cryptographic Shredding:</strong>
              Expired files are overwritten with random entropy before deletion.
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block text-[11px]">DRM Screen Shield:</strong>
              Prevents browser downloads, disables context menu, and blurs on window loss.
            </div>
          </div>
        </div>
      </div>

      {/* Hardware Benchmark Test */}
      <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-4 backdrop-blur-sm shadow-lg">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-white flex items-center gap-1.5 uppercase tracking-wider">
            <Cpu className="w-4 h-4 text-amber-400" />
            <span>Hardware Crypto Benchmark</span>
          </h3>
          <button
            id="run-benchmark-btn"
            onClick={runCryptoBenchmark}
            disabled={benchmarking}
            className="px-3 py-1.5 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-900 text-[10px] font-extrabold uppercase tracking-wider rounded-xl transition flex items-center gap-1 cursor-pointer shadow-[0_2px_8px_rgba(34,211,238,0.25)]"
          >
            <Zap className="w-3 h-3 stroke-[2.5]" />
            <span>{benchmarking ? 'Testing...' : 'Run Test'}</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 mb-3">
          Benchmarks WebCrypto hardware acceleration (SubtleCrypto) on this device using a 2MB payload.
        </p>

        {benchmarkResult && (
          <div className="bg-slate-900/90 p-3 rounded-2xl border border-slate-700/80 grid grid-cols-3 gap-2 text-center text-[10px]">
            <div>
              <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-bold">Encrypt 2MB</span>
              <span className="font-mono font-extrabold text-cyan-400 text-sm">
                {benchmarkResult.encTimeMs} ms
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-bold">Decrypt 2MB</span>
              <span className="font-mono font-extrabold text-emerald-400 text-sm">
                {benchmarkResult.decTimeMs} ms
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-bold">Throughput</span>
              <span className="font-mono font-extrabold text-amber-400 text-sm">
                {benchmarkResult.speedMBps} MB/s
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Client Identity */}
      <div className="p-3.5 bg-slate-800/30 border border-slate-700/50 rounded-2xl text-[10px] text-slate-400 flex items-center justify-between backdrop-blur-sm font-mono">
        <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">Session Key ID:</span>
        <span className="text-cyan-300 font-bold">{senderId.slice(0, 16)}...</span>
      </div>
    </div>
  );
};
