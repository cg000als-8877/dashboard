import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  REMEMBER_ME_TTL_SECONDS,
  createAdminSessionToken,
  getAdminSessionFromCookies,
  signInWithFirebasePassword,
  verifyAdminSessionToken,
} from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

function isHttpsRequest(request) {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) return forwardedProto.split(',')[0].trim() === 'https';
  return request.nextUrl?.protocol === 'https:';
}

function setSessionCookie(response, request, token, rememberMe) {
  const options = {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(request),
    path: '/',
  };
  if (rememberMe) {
    options.maxAge = REMEMBER_ME_TTL_SECONDS;
  }
  response.cookies.set(ADMIN_SESSION_COOKIE, token, options);
}

export async function GET(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ authenticated: false, email: null });
  }

  const response = NextResponse.json({
    authenticated: true,
    email: session.email,
    rememberMe: session.rememberMe !== false,
  });

  if (session.rememberMe !== false) {
    const refreshedToken = createAdminSessionToken({
      email: session.email,
      uid: session.uid,
      rememberMe: true,
    });
    setSessionCookie(response, request, refreshedToken, true);
  }

  return response;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, password, rememberMe = true, restoreToken } = body || {};

    // Restore persistent Remember Me session if cookie was cleared by browser/WebView
    if (restoreToken && typeof restoreToken === 'string') {
      const verified = verifyAdminSessionToken(restoreToken);
      if (!verified) {
        return NextResponse.json({ authenticated: false, error: 'Session expired' }, { status: 401 });
      }
      const freshToken = createAdminSessionToken({
        email: verified.email,
        uid: verified.uid,
        rememberMe: true,
      });
      const response = NextResponse.json({
        authenticated: true,
        email: verified.email,
        rememberMe: true,
        persistentToken: freshToken,
      });
      setSessionCookie(response, request, freshToken, true);
      return response;
    }

    const verifiedUser = await signInWithFirebasePassword(email, password);
    const persist = rememberMe !== false;
    const token = createAdminSessionToken({
      ...verifiedUser,
      rememberMe: persist,
    });

    const response = NextResponse.json({
      authenticated: true,
      email: verifiedUser.email,
      rememberMe: persist,
      ...(persist ? { persistentToken: token } : {}),
    });

    setSessionCookie(response, request, token, persist);
    return response;
  } catch (error) {
    return NextResponse.json(
      { authenticated: false, error: error.message || 'Authentication failed' },
      { status: 401 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false, email: null });
  response.cookies.delete(ADMIN_SESSION_COOKIE);
  return response;
}
