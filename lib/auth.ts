import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { generateSessionToken, hashSessionToken } from '@/lib/password';

export const ADMIN_SESSION_COOKIE = 'theshop_admin_session';
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export type AdminSessionDTO = {
  sessionId: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    role: string;
    lastLoginAt: Date | null;
  };
};

// Simple in-memory brute-force throttle (per Node process).
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

export async function checkLoginRateLimit(username: string): Promise<{
  allowed: boolean;
  retryAfterMinutes?: number;
}> {
  const hdrs = await headers();
  const forwarded = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const key = `${forwarded}:${username.toLowerCase()}`;
  const now = Date.now();
  const entry = loginAttempts.get(key);

  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }

  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterMinutes: Math.max(1, Math.ceil((entry.resetAt - now) / 60000)),
    };
  }

  return { allowed: true };
}

export async function recordFailedLogin(username: string): Promise<void> {
  const hdrs = await headers();
  const forwarded = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const key = `${forwarded}:${username.toLowerCase()}`;
  const now = Date.now();
  const entry = loginAttempts.get(key);

  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
    loginAttempts.set(key, entry);
  }
}

export async function clearFailedLogins(username: string): Promise<void> {
  const hdrs = await headers();
  const forwarded = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  loginAttempts.delete(`${forwarded}:${username.toLowerCase()}`);
}

export async function createAdminSession(adminUserId: string): Promise<void> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const hdrs = await headers();
  const userAgent = hdrs.get('user-agent')?.slice(0, 255) ?? null;

  await prisma.$transaction([
    prisma.adminSession.create({
      data: {
        tokenHash,
        adminUserId,
        expiresAt,
        userAgent,
      },
    }),
    prisma.adminUser.update({
      where: { id: adminUserId },
      data: { lastLoginAt: new Date() },
    }),
  ]);

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export const getAdminSession = cache(async (): Promise<AdminSessionDTO | null> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  if (!rawToken) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      expiresAt: true,
      adminUser: {
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          lastLoginAt: true,
        },
      },
    },
  });

  if (!session || session.expiresAt <= new Date()) {
    if (session) {
      await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  return {
    sessionId: session.id,
    user: session.adminUser,
  };
});

export async function requireAdmin(): Promise<AdminSessionDTO> {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }
  return session;
}

export async function requireAdminForAction(): Promise<AdminSessionDTO> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error('Unauthorized: Please sign in as admin.');
  }
  return session;
}

export async function destroyAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.adminSession.deleteMany({ where: { tokenHash } }).catch(() => {});
  }

  cookieStore.delete(ADMIN_SESSION_COOKIE);
}
