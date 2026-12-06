import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { authApi } from '@/api/kaizenApi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex flex-col items-center text-center">
          {!logoFailed ? (
            <img
              src="/tiei-logo.jpg"
              alt="TIEI India"
              className="h-9 w-auto object-contain"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <span className="text-lg font-bold tracking-tight text-primary">
              TIEI <span className="text-[#f4793b]">India</span>
            </span>
          )}
          <h1 className="mt-3 text-xl font-semibold tracking-tight text-foreground">
            TIEI Kaizen Portal
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Kaizen Request Monitoring &amp; Work Details
          </p>
        </div>

        <Card className="border-t-2 border-t-primary shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Sign in</CardTitle>
            <p className="text-xs text-muted-foreground">
              Enter your Admin or GL credentials to continue.
            </p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  key={errorSeq}
                  role="alert"
                  className="login-shake flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span className="break-words">{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="login-username">Username</Label>
                <Input
                  id="login-username"
                  type="text"
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin or gl"
                  className="h-9 text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">Password</Label>
                  {capsLockOn && (
                    <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                      Caps Lock is on
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onFocus={handleKeyState}
                    onBlur={() => setCapsLockOn(false)}
                    onKeyUp={handleKeyState}
                    onKeyDown={handleKeyState}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-9 pr-9 text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={loading} size="lg" className="w-full">
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Contact TNGA Admin for login access or password resets.
        </p>
      </div>
    </div>
  );
}
