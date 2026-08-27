import React, { useState } from 'react';
import { Smartphone, Monitor, Wifi, Battery, ShieldCheck, Lock, Activity } from 'lucide-react';

interface MobileFrameProps {
  children: React.ReactNode;
  activeTabTitle?: string;
  isReceiving?: boolean;
}

export const MobileFrame: React.FC<MobileFrameProps> = ({
  children,
  activeTabTitle,
  isReceiving = false,
}) => {
  const [isMobileView, setIsMobileView] = useState<boolean>(true);
  const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="min-h-screen bg-[#05070A] text-slate-200 flex flex-col items-center justify-start p-2 sm:p-4 md:p-6 select-none font-sans antialiased relative overflow-x-hidden selection:bg-cyan-500/30">
      {/* Immersive Background Ambient Lighting */}
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_-20%,#1E293B_0%,#05070A_70%)] z-0"></div>
      <div className="fixed top-[-100px] left-[-100px] w-[420px] h-[420px] bg-cyan-500/10 rounded-full blur-[140px] pointer-events-none z-0"></div>
      <div className="fixed bottom-[-100px] right-[-100px] w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none z-0"></div>

      {/* Top Ambient Navigation Bar */}
      <header className="relative z-10 w-full max-w-5xl flex items-center justify-between py-3 px-4 sm:px-6 mb-4 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.4)] text-xs">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 bg-gradient-to-br from-cyan-400 to-emerald-500 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.3)]">
            <Lock className="w-5 h-5 text-slate-900 stroke-[2.4]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base sm:text-lg font-black tracking-wider text-white uppercase italic">
                SECURE<span className="text-cyan-400">X</span>
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded-md">
                E2EE Active
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Zero-Knowledge AES-256 Cloud File Sharing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center space-x-4 text-[11px] font-medium uppercase tracking-wider text-slate-400 mr-2">
            <span className="flex items-center gap-1.5 text-cyan-400">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
              AES-GCM
            </span>
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              S3 Ready
            </span>
          </div>

          <div className="flex items-center bg-slate-900/80 rounded-xl p-1 border border-white/10 shadow-inner">
            <button
              id="view-mode-mobile-btn"
              onClick={() => setIsMobileView(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
                isMobileView
                  ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 shadow-[0_2px_10px_rgba(34,211,238,0.3)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Mobile Frame</span>
            </button>
            <button
              id="view-mode-responsive-btn"
              onClick={() => setIsMobileView(false)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
                !isMobileView
                  ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 shadow-[0_2px_10px_rgba(34,211,238,0.3)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Full Canvas</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`relative z-10 w-full transition-all duration-300 flex justify-center mb-6 ${
          isMobileView ? 'max-w-[420px]' : 'max-w-4xl'
        }`}
      >
        {isMobileView ? (
          /* Phone Device Shell with Immersive Dark Slate Aesthetic */
          <div className="w-full bg-[#0F172A] rounded-[3rem] p-2.5 sm:p-3 shadow-2xl shadow-black/90 border-[8px] border-slate-800 relative overflow-hidden ring-1 ring-cyan-500/20">
            {/* Top Notch Notch Bar */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-5 bg-slate-800 rounded-b-2xl z-40 flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-slate-900/90 mr-2 border border-slate-700/60"></div>
              <div className="w-10 h-1 bg-slate-700/60 rounded-full"></div>
            </div>

            {/* Inner Phone Screen */}
            <div className="bg-[#05070A] rounded-[2.4rem] overflow-hidden flex flex-col h-[820px] max-h-[88vh] relative border border-white/5 shadow-inner">
              {/* Status Bar */}
              <div className="h-10 bg-[#05070A]/90 px-6 pt-2.5 flex items-center justify-between z-30 shrink-0 select-none backdrop-blur-md">
                <span className="text-[12px] font-bold text-slate-300 tracking-tight">
                  {currentTime}
                </span>

                {/* E2EE Pill Indicator */}
                <div className="h-5 px-3 bg-white/5 rounded-full border border-white/10 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
                  <span className="text-[9px] text-cyan-300 font-mono tracking-wider uppercase font-bold">256-BIT</span>
                </div>

                <div className="flex items-center gap-1.5 text-slate-300">
                  <Wifi className="w-3.5 h-3.5" />
                  <Battery className="w-4 h-4" />
                </div>
              </div>

              {/* Screen Body */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col relative bg-gradient-to-b from-[#05070A] via-[#0F172A]/70 to-[#05070A]">
                {children}
              </div>

              {/* Home Bar Indicator */}
              <div className="h-4 bg-[#05070A] flex items-center justify-center pb-1 shrink-0 z-30">
                <div className="w-28 h-1 bg-slate-700/60 rounded-full"></div>
              </div>
            </div>
          </div>
        ) : (
          /* Full Responsive Canvas View */
          <div className="w-full bg-[#0F172A]/90 backdrop-blur-xl rounded-[2.5rem] p-4 sm:p-8 border border-white/10 shadow-2xl min-h-[760px] flex flex-col ring-1 ring-cyan-500/20">
            {children}
          </div>
        )}
      </main>

      {/* Immersive Footer Status Bar */}
      <footer className="relative z-10 w-full max-w-5xl py-2 px-4 flex flex-col sm:flex-row justify-between items-center text-[10px] text-slate-500 uppercase tracking-widest gap-2 opacity-80">
        <div className="flex items-center space-x-4 sm:space-x-6">
          <span className="hover:text-slate-300 transition-colors">Client AES-GCM Zero-Knowledge</span>
          <span className="hidden xs:inline">•</span>
          <span className="hover:text-slate-300 transition-colors">PBKDF2 SHA-256 (100k)</span>
          <span className="hidden xs:inline">•</span>
          <span className="hover:text-slate-300 transition-colors">Ephemeral Auto-Shred</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
          <span className="text-slate-400 font-medium">All Security Systems Operational</span>
        </div>
      </footer>
    </div>
  );
};

