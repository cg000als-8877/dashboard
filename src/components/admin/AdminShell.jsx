"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Eye, EyeOff, Check, Home, LogOut } from 'lucide-react';
import { cn } from '@/components/layout/Sidebar';
import { Card } from '@/components/ui/Card';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';
import { clearKpiClientCache } from '@/utils/useKpiData';

const BACKEND_TABS = [
  { label: 'Data entry', href: '/admin' },
  { label: 'Check', href: '/admin/telemetry' },
  { label: 'Summary', href: '/admin/summary' },
];

export function AdminShell({ children }) {
  const pathname = usePathname();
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
    <div className="w-full max-w-3xl mx-auto space-y-4 pt-1 md:pt-2">
      {/* Segmented Workspace Switcher (4px rhythm, sentence case, zero SVG pill blobs) */}
      <nav
        aria-label="Admin sections"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--color-bg-card)] shadow-sm select-none"
      >
        {BACKEND_TABS.map((tab, idx) => {
          const isActive =
            tab.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'relative h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
                isActive
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)]'
              )}
            >
              <WinterSnowCap size="tab" placement="rim" seed={`backend-tab-${tab.href}`} variant={idx % 5} />
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {typeof children === 'function'
        ? children({ onUnauthorized: () => setAuthenticated(false) })
        : children}

      {/* Compact Admin Session Footer Card (Mobile & Desktop) */}
      <footer className="relative rounded-2xl bg-[var(--color-bg-card)] px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <WinterSnowCap placement="rim" seed="admin-footer-card" variant={4} />
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-[var(--color-surface)] text-[var(--color-text-main)] shrink-0">
            Admin
          </span>
          <span className="text-xs text-[var(--color-text-secondary)] truncate min-w-0">
            {adminEmail}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/"
            onClick={() => clearKpiClientCache()}
            className="h-8 px-3 rounded-lg bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-xs font-medium text-[var(--color-text-main)] inline-flex items-center gap-1.5 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <Home size={16} strokeWidth={1.5} className="text-[var(--color-text-secondary)]" />
            <span>Dashboard</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="h-8 px-3 rounded-lg bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-xs font-medium text-[var(--color-danger-text)] inline-flex items-center gap-1.5 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
          >
            <LogOut size={16} strokeWidth={1.5} />
            <span>Sign out</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
