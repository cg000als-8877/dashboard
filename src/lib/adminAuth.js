import crypto from 'crypto';
import { cookies } from 'next/headers';
import googleServices from '../../android/app/google-services.json';

export const ADMIN_SESSION_COOKIE = 'ba_admin_session';
export const REMEMBER_ME_TTL_SECONDS = 60 * 60 * 24 * 365 * 10; // 10 years (never auto-logs out)
export const SHORT_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function getSessionSecret() {
  const seed =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.DASHBOARD_PASSCODE ||
    process.env.FIREBASE_PRIVATE_KEY ||
    'byzid-apparels-admin-fallback-secret';
  return crypto.createHash('sha256').update(String(seed)).digest();
}

export function getAllowedAdminEmails() {
  const raw = process.env.ADMIN_ALLOWED_EMAILS || 'fforforhad@gmail.com,doizia@gmail.com';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowedAdmin(email) {
  if (!email) return false;
  const allowed = getAllowedAdminEmails();
  return allowed.includes(String(email).trim().toLowerCase());
}

export function createAdminSessionToken({ email, uid, rememberMe = true }) {
  const ttl = rememberMe ? REMEMBER_ME_TTL_SECONDS : SHORT_SESSION_TTL_SECONDS;
  const payload = {
    email: String(email).toLowerCase(),
    uid: String(uid || ''),
    rememberMe: Boolean(rememberMe),
    exp: Math.floor(Date.now() / 1000) + ttl,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || !parsed.email || !parsed.exp) return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    if (!isEmailAllowedAdmin(parsed.email)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminSessionFromCookies() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    return verifyAdminSessionToken(token);
  } catch {
    return null;
  }
}

function getFirebaseWebApiKey() {
  return (
    process.env.FIREBASE_WEB_API_KEY ||
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    googleServices?.client?.[0]?.api_key?.[0]?.current_key ||
    ''
  );
}

export async function signInWithFirebasePassword(email, password) {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) {
    throw new Error('FIREBASE_WEB_API_KEY is missing on the server.');
  }

  const trimmedEmail = String(email || '').trim().toLowerCase();
  if (!trimmedEmail || !password) {
    throw new Error('Email and password are required.');
  }

  if (!isEmailAllowedAdmin(trimmedEmail)) {
    throw new Error('This email is not authorized for admin access.');
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: trimmedEmail,
        password: String(password),
        returnSecureToken: true,
      }),
      cache: 'no-store',
    }
  );

  const data = await res.json();
  if (!res.ok || !data?.idToken) {
    const code = data?.error?.message || 'INVALID_LOGIN_CREDENTIALS';
    if (code.includes('TOO_MANY_ATTEMPTS')) {
      throw new Error('Too many failed attempts. Please wait a few minutes and try again.');
    }
    throw new Error('Invalid email or password.');
  }

  const verifiedEmail = String(data.email || trimmedEmail).trim().toLowerCase();
  if (!isEmailAllowedAdmin(verifiedEmail)) {
    throw new Error('This account is not authorized for admin access.');
  }

  return {
    email: verifiedEmail,
    uid: String(data.localId || verifiedEmail),
  };
}
