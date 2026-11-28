'use client';
// src/app/login/verify/page.tsx
import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { usesSupabase } from '@/lib/supabase';
import { authApi, getApiErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/lib/stores/authStore';

function VerifyMagicLinkContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuth } = useAuthStore();
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(true);

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token && !usesSupabase()) {
      setError('No verification token found. Please try logging in again.');
      setVerifying(false);
      return;
    }

    const verifyToken = async () => {
      try {
        const res = await authApi.verifyMagicLink(token || '');
        setAuth(res.data.user, res.data.token);
        router.push('/dashboard');
      } catch (err: unknown) {
        setError(getApiErrorMessage(err, 'Invalid or expired magic link token'));
      } finally {
        setVerifying(false);
      }
    };

    verifyToken();
  }, [router, searchParams, setAuth]);

  return (
    <div className="card p-8 text-center max-w-sm w-full space-y-6 animate-fade-in">
      <div className="flex justify-center">
        <svg width="40" height="40" viewBox="0 0 32 32" fill="none" className="text-sand-400">
          <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 16 C8 10 16 6 16 6 C16 6 24 10 24 16 C24 22 16 26 16 26 C16 26 8 22 8 16Z" stroke="currentColor" strokeWidth="1.5" fill="none"/>
        </svg>
      </div>

      {verifying && (
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Verifying Magic Link</h3>
            <p className="text-xs text-[var(--text-muted)]">Signing you in to WanderSync...</p>
          </div>
        </div>
      )}

      {error && (
        <div className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-red-500">Sign-in Failed</h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">{error}</p>
          </div>
          <button
            onClick={() => router.push('/login')}
            className="btn-primary w-full justify-center text-xs py-2"
          >
            Go Back to Sign In
          </button>
        </div>
      )}
    </div>
  );
}

export default function VerifyMagicLinkPage() {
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
      
      <Suspense fallback={
        <div className="card p-8 text-center max-w-sm w-full space-y-4">
          <div className="flex justify-center">
            <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-xs text-[var(--text-muted)]">Loading...</p>
        </div>
      }>
        <VerifyMagicLinkContent />
      </Suspense>
    </div>
  );
}
