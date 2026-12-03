"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Eye, EyeOff, Check } from 'lucide-react';
import { cn } from '@/components/layout/Sidebar';
import { Card } from '@/components/ui/Card';

const BACKEND_TABS = [
  { label: 'Data Entry', href: '/admin' },
  { label: 'Check', href: '/admin/telemetry' },
  { label: 'Summary', href: '/admin/summary' },
];

export function AdminShell({ children }) {
  const pathname = usePathname();
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const [loginEmail, setLoginEmail] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ba_admin_saved_email') || 'fforforhad@gmail.com';
    }
    return 'fforforhad@gmail.com';
  });
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const res = await fetch('/api/admin/auth', { cache: 'no-store' });
        const json = await res.json();
        if (json?.authenticated) {
          if (active) {
            setAuthenticated(true);
          }
          return;
        }

        // Fallback: restore persistent "Remember me" session if browser/WebView evicted cookies
        const savedToken =
          typeof window !== 'undefined' ? localStorage.getItem('ba_admin_persist_token') : null;
        if (savedToken) {
          const restoreRes = await fetch('/api/admin/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ restoreToken: savedToken }),
          });
          const restoreJson = await restoreRes.json();
          if (restoreRes.ok && restoreJson?.authenticated) {
            if (restoreJson.persistentToken && typeof window !== 'undefined') {
              localStorage.setItem('ba_admin_persist_token', restoreJson.persistentToken);
            }
            if (active) {
              setAuthenticated(true);
            }
            return;
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem('ba_admin_persist_token');
          }
        }

        if (active) {
          setAuthenticated(false);
        }
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword, rememberMe }),
      });
      const json = await res.json();
      if (!res.ok || !json?.authenticated) {
        setLoginError(json?.error || 'Invalid email or password.');
        return;
      }
      if (typeof window !== 'undefined') {
        if (rememberMe) {
          localStorage.setItem('ba_admin_saved_email', json.email || loginEmail);
          if (json.persistentToken) {
            localStorage.setItem('ba_admin_persist_token', json.persistentToken);
          }
        } else {
          localStorage.removeItem('ba_admin_persist_token');
        }
      }
      setAuthenticated(true);
      setLoginPassword('');
    } catch {
      setLoginError('Network error while signing in.');
    } finally {
      setLoginSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[calc(100dvh-140px)] flex items-center justify-center px-4">
        <Card className="p-8 text-center max-w-md w-full">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-text-secondary)]">
            Checking Session
          </p>
        </Card>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-[calc(100dvh-140px)] md:min-h-[calc(100dvh-100px)] flex items-center justify-center px-4 py-6">
        <Card className="w-full max-w-md p-6 sm:p-8 shadow-xl">
          <div className="mb-6 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-primary)] mb-1">
              BYZID APPARELS BACKEND
            </p>
            <h1 className="text-2xl font-black tracking-tight text-[var(--color-text-main)]">
              Admin Sign In
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
              Sign in with your Firebase account to manage daily floor entries.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-secondary)] mb-1.5"
              >
                Firebase Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--color-surface)] focus:bg-[var(--color-surface-hover)] text-sm font-medium text-[var(--color-text-main)] outline-none border-0 transition-colors"
                placeholder="fforforhad@gmail.com"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-secondary)] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[var(--color-surface)] focus:bg-[var(--color-surface-hover)] text-sm font-medium text-[var(--color-text-main)] outline-none border-0 transition-colors"
                  placeholder="Enter Firebase password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Remember Me (Keep Signed In) */}
            <button
              type="button"
              onClick={() => setRememberMe((v) => !v)}
              role="checkbox"
              aria-checked={rememberMe}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--color-surface)]/80 hover:bg-[var(--color-surface)] transition-colors cursor-pointer text-left"
            >
              <div>
                <p className="text-xs font-bold text-[var(--color-text-main)]">
                  Remember me
                </p>
                <p className="text-[10px] text-[var(--color-text-muted)]">
                  Stay signed in until you click Sign Out
                </p>
              </div>
              <span
                className={cn(
                  'w-6 h-6 rounded-lg flex items-center justify-center transition-colors shrink-0',
                  rememberMe
                    ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                    : 'bg-[var(--color-bg-card)] text-transparent'
                )}
              >
                <Check size={14} strokeWidth={3} />
              </span>
            </button>

            {loginError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[var(--color-danger)]/15 text-[var(--color-danger-text)] text-xs font-semibold">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginSubmitting}
              className="w-full h-11 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] font-black text-xs uppercase tracking-widest transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {loginSubmitting ? 'Verifying...' : 'Sign In'}
            </button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="-mx-2.5 sm:mx-0 pt-0 md:pt-2 space-y-3">
      {/* Scrollable Top Backend Pills with Curved Connectors */}
      <div className="flex items-center justify-center pt-1 pb-3 sm:pb-4">
        <nav className="inline-flex items-center justify-center">
          {BACKEND_TABS.map((tab, idx) => {
            const isActive =
              tab.href === '/admin'
                ? pathname === '/admin'
                : pathname.startsWith(tab.href);
            const nextTab = BACKEND_TABS[idx + 1];
            const isNextActive = nextTab
              ? nextTab.href === '/admin'
                ? pathname === '/admin'
                : pathname.startsWith(nextTab.href)
              : false;
            const gradId = `tabCurveBridge_${idx}`;

            return (
              <React.Fragment key={tab.href}>
                <Link
                  href={tab.href}
                  className={cn(
                    'relative rounded-xl uppercase tracking-wider transition-all duration-200 whitespace-nowrap select-none active:scale-95',
                    isActive
                      ? 'z-10 px-3.5 py-1.5 md:px-4 md:py-1.5 text-[10.5px] sm:text-[11px] font-extrabold scale-[1.03] bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-md'
                      : 'px-3 py-1 md:px-3.5 md:py-1 text-[9.5px] sm:text-[10.5px] font-bold scale-[0.97] bg-[var(--color-bg-card)]/95 hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] shadow-sm'
                  )}
                >
                  {tab.label}
                </Link>

                {nextTab && (
                  <svg
                    viewBox="0 0 28 24"
                    aria-hidden="true"
                    className="w-6 h-4 -mx-1 shrink-0 pointer-events-none select-none"
                  >
                    <defs>
                      <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop
                          offset="0%"
                          stopColor={isActive ? 'var(--color-primary)' : 'var(--color-bg-card)'}
                        />
                        <stop
                          offset="100%"
                          stopColor={
                            isNextActive ? 'var(--color-primary)' : 'var(--color-bg-card)'
                          }
                        />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 0,5 C 9,11 19,11 28,5 L 28,19 C 19,13 9,13 0,19 Z"
                      fill={`url(#${gradId})`}
                    />
                  </svg>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {typeof children === 'function'
        ? children({ onUnauthorized: () => setAuthenticated(false) })
        : children}
    </div>
  );
}
