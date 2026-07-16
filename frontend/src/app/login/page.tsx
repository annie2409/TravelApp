'use client';
// src/app/login/page.tsx
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores/authStore';

declare global {
  interface Window {
    google?: any;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { setAuth, hydrate, user } = useAuthStore();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [devLink, setDevLink] = useState('');

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || 'mock';

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    if (user) router.push('/dashboard');
  }, [user]);

  // Load Google Identity Services script
  useEffect(() => {
    if (clientId === 'mock') return;

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);

    script.onload = () => {
      if (window.google) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleGoogleSignIn,
        });
        window.google.accounts.id.renderButton(
          document.getElementById('google-signin-btn'),
          { theme: 'outline', size: 'large', width: '380' }
        );
      }
    };

    return () => {
      document.head.removeChild(script);
    };
  }, [clientId]);

  const handleGoogleSignIn = async (response: any) => {
    setError('');
    setLoading(true);
    try {
      const res = await authApi.googleLogin(response.credential);
      setAuth(res.data.user, res.data.token);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Google Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  const handleMockGoogleSignIn = async () => {
    const mockEmail = prompt('Enter mock email for Google Sign-In:', 'benny@example.com');
    if (!mockEmail) return;
    const mockName = prompt('Enter mock name:', 'Benny Dev');
    if (!mockName) return;

    setError('');
    setLoading(true);
    try {
      const mockCredential = JSON.stringify({ email: mockEmail, name: mockName });
      const res = await authApi.googleLogin(mockCredential);
      setAuth(res.data.user, res.data.token);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Mock Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setError('');
    setLoading(true);
    setMagicLinkSent(false);
    setDevLink('');

    try {
      const res = await authApi.requestMagicLink(email);
      setMagicLinkSent(true);
      if (res.data.devLink) {
        setDevLink(res.data.devLink);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to send magic link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4">
      {/* Background texture */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(197,170,130,0.08),transparent)]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23c5aa82' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" }}
        />
      </div>

      <div className="relative w-full max-w-sm animate-fade-in">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-3">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="text-sand-400">
              <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.5" />
              <path d="M8 16 C8 10 16 6 16 6 C16 6 24 10 24 16 C24 22 16 26 16 26 C16 26 8 22 8 16Z" stroke="currentColor" strokeWidth="1.5" fill="none"/>
              <path d="M16 6 L16 26M8 16 L24 16" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2"/>
            </svg>
            <span className="font-display text-2xl font-semibold text-sand-300 tracking-tight">
              WanderSync
            </span>
          </div>
          <p className="text-sm text-[var(--text-muted)]">Plan trips. Together.</p>
        </div>

        <div className="card p-8 space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">Welcome to WanderSync</h2>
            <p className="text-xs text-[var(--text-muted)]">Sign in or create a passwordless account below</p>
          </div>

          {/* Google Sign-In */}
          <div className="space-y-3">
            {clientId === 'mock' ? (
              <button
                onClick={handleMockGoogleSignIn}
                className="w-full flex items-center justify-center gap-3 px-4 py-2.5 border border-[var(--border)] rounded-xl bg-[var(--bg-card)] hover:bg-ink-800 transition-colors text-sm font-semibold text-[var(--text-secondary)] shadow-sm"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Continue with Google (Demo)
              </button>
            ) : (
              <div className="flex justify-center">
                <div id="google-signin-btn" />
              </div>
            )}
          </div>

          <div className="relative flex items-center justify-center py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border)]" />
            </div>
            <span className="relative px-3 bg-[var(--bg-card)] text-xs text-[var(--text-muted)] uppercase tracking-wider">Or</span>
          </div>

          {/* Magic Link Login */}
          <form onSubmit={handleMagicLinkSubmit} className="space-y-4">
            <div>
              <label className="label">Email Address</label>
              <input
                className="input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            {magicLinkSent && (
              <div className="text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 space-y-1">
                <p className="font-semibold">Check your inbox!</p>
                <p>We sent a secure magic sign-in link to your email address.</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Sending link...
                </span>
              ) : (
                'Continue with Email'
              )}
            </button>
          </form>

          {/* Developer Dev Link assistance panel */}
          {devLink && (
            <div className="mt-4 p-3 border border-amber-200 bg-amber-500/10 rounded-xl space-y-2">
              <h4 className="text-xs font-semibold text-amber-500 uppercase tracking-wide flex items-center gap-1">
                🔧 Developer Assistance
              </h4>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Click this simulated link directly to verify and log in (useful without SMTP keys configured):
              </p>
              <a
                href={devLink}
                className="block text-xs font-medium text-amber-400 hover:text-amber-300 underline break-all"
              >
                {devLink}
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
