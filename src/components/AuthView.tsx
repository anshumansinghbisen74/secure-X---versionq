import React, { useState } from 'react';
import {
  Lock,
  Mail,
  User,
  Key,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import { UserSession } from '../types';

interface AuthViewProps {
  initialMode?: 'login' | 'signup';
  onLoginSuccess: (session: UserSession) => void;
  onBackToLanding: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode = 'login',
  onLoginSuccess,
  onBackToLanding,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (!password.trim() || password.length < 4) {
      setErrorMsg('Passkey must be at least 4 characters long.');
      return;
    }

    setIsLoading(true);

    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const bodyPayload = mode === 'signup'
        ? { email: email.trim(), password: password.trim(), name: name.trim() }
        : { email: email.trim(), password: password.trim() };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json();

      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Authentication failed. Please verify your credentials.');
      }

      const session: UserSession = {
        userId: data.user.userId,
        name: data.user.name || email.split('@')[0] || 'Vault User',
        email: data.user.email,
        token: data.token,
        avatarUrl: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(data.user.email)}`,
        loginTime: Date.now(),
      };

      if (rememberMe) {
        localStorage.setItem('secureshare_user_session', JSON.stringify(session));
        localStorage.setItem('securevault_sender_id', session.userId);
      }

      onLoginSuccess(session);
    } catch (err: any) {
      console.error('Auth error:', err);
      setErrorMsg(err.message || 'Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Demo 1-Click Fast Accounts (Signs up or logs into real server accounts)
  const handleQuickLogin = async (demoName: string, demoEmail: string) => {
    setErrorMsg(null);
    setIsLoading(true);
    setName(demoName);
    setEmail(demoEmail);
    const demoPassword = 'vault-pass-2026';
    setPassword(demoPassword);

    try {
      // Attempt login first
      let res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoEmail, password: demoPassword }),
      });

      // If user not found, auto-signup the demo user on backend
      if (!res.ok) {
        res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: demoEmail, password: demoPassword, name: demoName }),
        });
      }

      const data = await res.json();
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Quick login failed');
      }

      const session: UserSession = {
        userId: data.user.userId,
        name: data.user.name,
        email: data.user.email,
        token: data.token,
        avatarUrl: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(demoEmail)}`,
        loginTime: Date.now(),
      };

      if (rememberMe) {
        localStorage.setItem('secureshare_user_session', JSON.stringify(session));
        localStorage.setItem('securevault_sender_id', session.userId);
      }

      onLoginSuccess(session);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to authenticate demo profile.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col p-4 sm:p-6 overflow-y-auto max-w-sm mx-auto w-full">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between mb-4">
        <button
          id="auth-back-btn"
          onClick={onBackToLanding}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 font-bold uppercase tracking-wider transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-1 px-2.5 py-0.5 bg-white/5 border border-white/10 rounded-full text-cyan-400 text-[10px] font-bold uppercase tracking-wider">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          <span>Secure Auth</span>
        </div>
      </div>

      {/* Auth Card Container */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-3xl p-5 shadow-2xl backdrop-blur-xl mb-4">
        {/* Toggle Mode */}
        <div className="flex bg-slate-800/80 p-1 rounded-2xl border border-slate-700/60 mb-5">
          <button
            id="auth-tab-login"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              mode === 'login'
                ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            id="auth-tab-signup"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              mode === 'signup'
                ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign Up
          </button>
        </div>

        <div className="text-center mb-4">
          <h2 className="text-lg font-extrabold text-white tracking-tight">
            {mode === 'login' ? 'Access Your SECUREX Vault' : 'Create Your Zero-Knowledge Vault'}
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {mode === 'login'
              ? 'Enter your credentials to manage active shares and keys'
              : 'End-to-end encrypted storage linked to your device'}
          </p>
        </div>

        {errorMsg && (
          <div className="p-2.5 mb-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-[11px] text-rose-300 font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  id="auth-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Anshuman Singh"
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl pl-9 pr-3 py-2.5 text-xs focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                id="auth-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl pl-9 pr-3 py-2.5 text-xs focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Master Passkey / Password
            </label>
            <div className="relative">
              <Key className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                id="auth-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl pl-9 pr-9 py-2.5 text-xs font-mono focus:outline-none focus:border-cyan-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded bg-slate-950 border-slate-700 text-cyan-500 focus:ring-0 w-3.5 h-3.5"
              />
              <span className="text-[11px] text-slate-300">Save login locally</span>
            </label>
          </div>

          <button
            id="auth-submit-btn"
            type="submit"
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider shadow-[0_4px_15px_rgba(34,211,238,0.3)] flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer mt-2"
          >
            {isLoading ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>{mode === 'login' ? 'Enter Vault' : 'Create Account'}</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* 1-Click Demo Profiles */}
      <div className="p-3.5 bg-slate-800/40 border border-slate-700/60 rounded-2xl">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
          ⚡ 1-Click Fast Accounts (Demo)
        </span>
        <div className="flex flex-col gap-1.5">
          <button
            id="demo-anshuman-btn"
            onClick={() => handleQuickLogin('Anshuman Singh', 'anshuman@securex.io')}
            className="w-full p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left flex items-center justify-between transition cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-[10px] font-bold">
                AS
              </div>
              <div>
                <span className="text-xs font-bold text-white block">Anshuman Singh</span>
                <span className="text-[9px] text-slate-400">anshuman@securex.io</span>
              </div>
            </div>
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          </button>

          <button
            id="demo-cipher-btn"
            onClick={() => handleQuickLogin('Cipher Lead', 'cipher@vault.dev')}
            className="w-full p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left flex items-center justify-between transition cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[10px] font-bold">
                CL
              </div>
              <div>
                <span className="text-xs font-bold text-white block">Cipher Lead</span>
                <span className="text-[9px] text-slate-400">cipher@vault.dev</span>
              </div>
            </div>
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          </button>
        </div>
      </div>
    </div>
  );
};
