"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Eye, EyeOff, Check, LogOut, Home } from 'lucide-react';
import { cn } from '@/components/layout/Sidebar';
import { Card } from '@/components/ui/Card';
import { clearKpiClientCache } from '@/utils/useKpiData';
import { useIdle } from '@/components/providers/IdleProvider';

const BACKEND_TABS = [
  { label: 'Data Entry', href: '/admin' },
  { label: 'Check', href: '/admin/telemetry' },
  { label: 'Summary', href: '/admin/summary' },
];

const ADMIN_CARD_RED_WASHES = [
  'radial-gradient(ellipse 42% 95% at 8% 15%, rgba(239, 68, 68, 0.20) 0%, rgba(239, 68, 68, 0.06) 48%, transparent 78%)',
  'radial-gradient(ellipse 32% 80% at 38% 92%, rgba(220, 38, 38, 0.14) 0%, rgba(220, 38, 38, 0.04) 50%, transparent 78%)',
  'radial-gradient(ellipse 28% 70% at 64% 8%, rgba(244, 63, 94, 0.13) 0%, transparent 72%)',
  'radial-gradient(ellipse 38% 95% at 94% 80%, rgba(239, 68, 68, 0.22) 0%, rgba(239, 68, 68, 0.06) 48%, transparent 78%)',
];

export function AdminShell({ children }) {
  const pathname = usePathname();
  const { isBarsHidden } = useIdle();
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');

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
            setAdminEmail(json?.email || '');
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
              setAdminEmail(restoreJson.email || '');
            }
            return;
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem('ba_admin_persist_token');
          }
        }

        if (active) {
          setAuthenticated(false);
          setAdminEmail('');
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
      const rawText = await res.text();
      let json = null;
      try {
        json = rawText ? JSON.parse(rawText) : null;
      } catch {}
      if (!res.ok || !json?.authenticated) {
        setLoginError(json?.error || `Sign in failed (HTTP ${res.status}).`);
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
      setAdminEmail(json.email || loginEmail);
      setLoginPassword('');
    } catch {
      setLoginError('Network error while signing in.');
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ba_admin_persist_token');
    }
    await fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => {});
    setAuthenticated(false);
    setAdminEmail('');
  };

  if (authLoading) {
    return (
      <div className="min-h-[calc(100dvh-160px)] -mx-2.5 sm:mx-0 flex items-center justify-center py-4">
        <Card className="w-full sm:max-w-md p-6 text-center shadow-sm">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            Checking session
          </p>
        </Card>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-[calc(100dvh-160px)] md:min-h-[calc(100dvh-112px)] -mx-2.5 sm:mx-0 flex items-center justify-center py-4">
        <Card className="w-full sm:max-w-md p-5 sm:p-6 shadow-sm">
          <div className="mb-5 text-center md:text-left">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text-main)]">
              Admin sign in
            </h1>
            <p className="text-xs text-[var(--color-text-muted)] mt-1">
              Byzid Apparels floor backend
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
              >
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--color-surface)] focus:bg-[var(--color-surface-hover)] text-sm font-medium text-[var(--color-text-main)] outline-none border-0 transition-colors"
                placeholder="name@company.com"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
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
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-main)] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} strokeWidth={1.6} /> : <Eye size={16} strokeWidth={1.6} />}
                </button>
              </div>
            </div>

            {/* Inline Remember Me Row */}
            <button
              type="button"
              onClick={() => setRememberMe((v) => !v)}
              role="checkbox"
              aria-checked={rememberMe}
              className="w-full flex items-center justify-between py-1 cursor-pointer text-left group"
            >
              <span className="text-xs font-medium text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)] transition-colors">
                Keep me signed in
              </span>
              <span
                className={cn(
                  'w-5 h-5 rounded-md flex items-center justify-center transition-colors shrink-0',
                  rememberMe
                    ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                    : 'bg-[var(--color-surface)] text-transparent'
                )}
              >
                <Check size={13} strokeWidth={2.5} />
              </span>
            </button>

            {loginError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[var(--color-danger)]/15 text-[var(--color-danger-text)] text-xs font-medium">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginSubmitting}
              className="w-full h-11 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] font-semibold text-sm transition-[opacity,transform] duration-150 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {loginSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="-mx-2.5 sm:mx-0 pt-0 md:pt-2">
      {/* Mobile-Only Compact One-Line Admin Panel Under Top Bar (Hides with Top/Bottom Bars) */}
      <div
        className={cn(
          'md:hidden overflow-hidden transition-all duration-500 ease-in-out origin-top',
          isBarsHidden
            ? '-translate-y-full opacity-0 pointer-events-none max-h-0 mb-0'
            : 'translate-y-0 opacity-100 pointer-events-auto max-h-14 mb-2.5'
        )}
      >
        <div
          className="bg-[var(--color-bg-card)]/95 rounded-xl px-3 py-1.5 shadow-sm flex items-center justify-between gap-2"
          style={{ backgroundImage: ADMIN_CARD_RED_WASHES.join(', ') }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-[2px] rounded text-[7px] font-black uppercase tracking-widest leading-none shrink-0 bg-[var(--color-primary)] text-[var(--color-on-primary)]">
              ADMIN
            </span>
            <span className="text-[11px] font-medium text-[var(--color-text-secondary)] truncate min-w-0">
              {adminEmail}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/"
              onClick={() => clearKpiClientCache()}
              aria-label="Live Home"
              title="Live Home"
              className="w-7 h-7 rounded-lg bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text-main)] inline-flex items-center justify-center transition-colors"
            >
              <Home size={14} strokeWidth={1.9} />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="w-7 h-7 rounded-lg bg-[var(--color-danger)]/15 hover:bg-[var(--color-danger)]/25 text-[var(--color-danger-text)] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut size={14} strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </div>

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
                      'relative rounded-full uppercase tracking-wider transition-all duration-200 whitespace-nowrap select-none active:scale-95 inline-flex items-center justify-center leading-none',
                      isActive
                        ? 'z-10 h-6 md:h-7 px-3 md:px-4 text-[9.5px] sm:text-[10.5px] font-extrabold bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-md'
                        : 'h-[22px] md:h-6 px-2.5 md:px-3.5 text-[9px] sm:text-[10px] font-bold bg-[var(--color-bg-card)]/95 hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] shadow-sm'
                    )}
                  >
                    {tab.label}
                  </Link>

                  {nextTab && (
                    <svg
                      viewBox="0 0 28 24"
                      aria-hidden="true"
                      className="w-5 h-3 md:w-6 md:h-3.5 -mx-1.5 shrink-0 pointer-events-none select-none"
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
