import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Shield, ArrowLeft } from 'lucide-react';
import { getAdminSession } from '@/lib/auth';
import LoginForm from '@/components/admin/LoginForm';

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getAdminSession();
  if (session) {
    redirect('/admin');
  }

  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith('/admin') && !params.next.startsWith('/admin/login')
      ? params.next
      : '/admin';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 ring-1 ring-indigo-400/30">
            <Shield className="h-7 w-7 text-indigo-300" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            The Shop Admin Console
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Sign in with your administrator credentials to manage orders, stock, and products.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-7 shadow-2xl">
          <LoginForm nextPath={nextPath} />
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
