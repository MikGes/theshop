'use server';

import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import {
  checkLoginRateLimit,
  clearFailedLogins,
  createAdminSession,
  destroyAdminSession,
  recordFailedLogin,
} from '@/lib/auth';
import { verifyPassword } from '@/lib/password';
import { LoginSchema } from '@/lib/validators';

export type LoginState = {
  error?: string;
};

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const parsed = LoginSchema.safeParse({
    username: formData.get('username'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid credentials.' };
  }

  const { username, password } = parsed.data;
  const nextPathRaw = String(formData.get('next') || '/admin');
  const nextPath =
    nextPathRaw.startsWith('/admin') && !nextPathRaw.startsWith('/admin/login')
      ? nextPathRaw
      : '/admin';

  const rateLimit = await checkLoginRateLimit(username);
  if (!rateLimit.allowed) {
    return {
      error: `Too many failed attempts. Please wait ${rateLimit.retryAfterMinutes} minute(s) and try again.`,
    };
  }

  const admin = await prisma.adminUser.findUnique({
    where: { username },
  });

  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    await recordFailedLogin(username);
    return { error: 'Invalid username or password.' };
  }

  await clearFailedLogins(username);
  await createAdminSession(admin.id);

  redirect(nextPath);
}

export async function logoutAction(): Promise<void> {
  await destroyAdminSession();
  redirect('/admin/login');
}
