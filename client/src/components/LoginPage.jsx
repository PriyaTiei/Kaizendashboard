import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { authApi } from '../api/kaizenApi';

function ShieldLockBadge({ hasError, isFocused, isLoading }) {
  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl p-2 transition-all duration-300 ${
        hasError
          ? 'bg-red-50 ring-1 ring-red-200/80'
          : isFocused
          ? 'bg-blue-50 ring-1 ring-blue-200 shadow-[0_0_24px_-4px_rgba(0,82,204,0.3)]'
          : 'bg-blue-50/80 ring-1 ring-blue-100/90'
      }`}
    >
      <svg
        viewBox="0 0 44 48"
        className={`h-9 w-9 drop-shadow-sm transition-transform duration-300 ${
          isFocused ? 'scale-105' : ''
        } ${isLoading ? 'animate-pulse' : ''}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="kaizenShieldGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={hasError ? '#ef4444' : '#3b82f6'} />
            <stop offset="100%" stopColor={hasError ? '#b91c1c' : '#0047b3'} />
          </linearGradient>
          <linearGradient id="kaizenShieldGloss" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Outer shield shape */}
        <path
          d="M22 2.5L5.5 9.2v12.4c0 11.2 7.1 21 16.5 24 9.4-3 16.5-12.8 16.5-24V9.2L22 2.5z"
          fill="url(#kaizenShieldGrad)"
        />
        {/* Subtle inner specular gloss */}
        <path
          d="M22 4L7 10.1v11.5c0 10.3 6.4 19.3 15 22.1 8.6-2.8 15-11.8 15-22.1V10.1L22 4z"
          fill="url(#kaizenShieldGloss)"
        />
        {/* White padlock shackle */}
        <path
          d="M17.5 21.5v-3a4.5 4.5 0 019 0v3"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* White padlock body */}
        <rect x="14.5" y="21.2" width="15" height="11.5" rx="2.8" fill="#ffffff" />
        {/* Keyhole */}
        <circle cx="22" cy="26.2" r="1.45" fill={hasError ? '#b91c1c' : '#0047b3'} />
        <path
          d="M22 27.3v2.3"
          stroke={hasError ? '#b91c1c' : '#0047b3'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorSeq, setErrorSeq] = useState(0);
  const [logoFailed, setLogoFailed] = useState(false);

  const handleKeyState = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter both username and password.');
      setErrorSeq((n) => n + 1);
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.login(username.trim(), password);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || 'Sign in failed');
      setErrorSeq((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,_#ffffff_0%,_#f2f7ff_48%,_#e5effe_100%)] px-4 py-8 sm:py-12">
      {/* Subtle architectural dot pattern fading softly toward edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(#94a3b8 0.9px, transparent 0.9px)',
          backgroundSize: '24px 24px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
        }}
      />

      {/* Top atmospheric light glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-72 w-[540px] rounded-full bg-blue-200/30 blur-3xl"
      />

      {/* Sweeping layered bottom waves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="login-wave-float pointer-events-none absolute bottom-0 left-0 w-full h-44 sm:h-64 opacity-90"
      >
        <defs>
          <linearGradient id="waveLeft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#cfe3ff" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#e8f1ff" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="waveRight" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c7deff" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#eff6ff" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <path
          d="M0,170 C280,105 520,245 860,225 C1130,210 1300,130 1440,145 L1440,320 L0,320 Z"
          fill="url(#waveRight)"
        />
        <path
          d="M0,225 C340,150 610,275 980,235 C1200,210 1340,165 1440,190 L1440,320 L0,320 Z"
          fill="url(#waveLeft)"
        />
      </svg>

      {/* Main Centered Container */}
      <div className="login-fade-up relative z-10 w-full max-w-[420px] flex flex-col items-center">
        {/* Brand Lockup Pill + Title + Dual-Color Accent Divider */}
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex items-center justify-center rounded-full border border-slate-200/80 bg-white px-5 py-2 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.10)]">
            {!logoFailed ? (
              <img
                src="/tiei-logo.jpg"
                alt="TIEI India"
                className="h-7 w-auto object-contain"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span className="text-base font-extrabold tracking-tight text-[#004eb8]">
                TIEI <span className="text-[#f4793b]">India</span>
              </span>
            )}
          </div>

          <h1 className="mt-4 text-[24px] sm:text-[28px] font-bold tracking-tight text-[#0a1628] leading-tight">
            Kaizen Request Monitoring
          </h1>

          {/* TIEI Blue + Orange Accent Bar */}
          <div className="mt-2.5 flex items-center gap-2" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-[#004eb8]" />
            <span className="h-1 w-10 rounded-full bg-[#f4793b]" />
          </div>
        </div>

        {/* Elevated Login Card */}
        <div
          className={`mt-6 w-full rounded-2xl border bg-white/95 backdrop-blur-md p-6 sm:p-8 transition-all duration-300 ${
            focusedField
              ? 'border-blue-200/90 shadow-[0_24px_60px_-14px_rgba(0,78,184,0.18)]'
              : 'border-slate-200/90 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.12)]'
          }`}
        >
          {/* Card Header with Shield Lock Emblem */}
          <div className="flex flex-col items-center text-center mb-6">
            <ShieldLockBadge
              hasError={Boolean(error)}
              isFocused={Boolean(focusedField)}
              isLoading={loading}
            />
            <h2 className="mt-3.5 text-xl font-bold tracking-tight text-[#0a1628]">
              Welcome back
            </h2>
            <p className="mt-1 text-xs sm:text-[13px] text-slate-500">
              Sign in with your Admin or GL account to continue
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                key={errorSeq}
                role="alert"
                className="login-shake flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/90 px-3 py-2.5 text-xs font-medium text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span className="break-words">{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-800"
              >
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoFocus
                autoComplete="username"
                value={username}
                onFocus={() => setFocusedField('username')}
                onBlur={() => setFocusedField(null)}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. admin or gl"
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition-all placeholder:text-slate-400 focus:border-[#004eb8] focus:outline-none focus:ring-4 focus:ring-[#004eb8]/10"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Password
                </label>
                {capsLockOn && (
                  <span className="inline-flex items-center rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                    Caps Lock is on
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onFocus={(e) => {
                    setFocusedField('password');
                    handleKeyState(e);
                  }}
                  onBlur={() => {
                    setFocusedField(null);
                    setCapsLockOn(false);
                  }}
                  onKeyUp={handleKeyState}
                  onKeyDown={handleKeyState}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white pl-3.5 pr-10 py-2 text-sm text-slate-900 shadow-sm transition-all placeholder:text-slate-400 focus:border-[#004eb8] focus:outline-none focus:ring-4 focus:ring-[#004eb8]/10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#0057d9] to-[#0040a8] px-4 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(0,71,179,0.45)] hover:from-[#004ec4] hover:to-[#00358f] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#004eb8]/25 disabled:pointer-events-none disabled:opacity-55 transition-all"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>

        {/* Footer Support Note */}
        <p className="mt-5 text-center text-xs text-slate-500">
          Need access or a password reset? Contact your system Admin.
        </p>
      </div>
    </div>
  );
}
