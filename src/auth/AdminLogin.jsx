import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ADMIN_EMAIL, isAllowedAdminEmail } from './adminAccess';
import { jujugLogoUrl } from '../lib/brandAssets';

export default function AdminLogin({ accessError = '' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(accessError);
  const [loading, setLoading] = useState('');

  useEffect(() => setError(accessError), [accessError]);

  async function submit(event) {
    event.preventDefault();
    if (!isAllowedAdminEmail(email)) {
      setError(`Hanya ${ADMIN_EMAIL} yang diizinkan masuk ke dashboard admin.`);
      return;
    }

    setLoading('password');
    setError('');
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) setError(authError.message);
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Gagal masuk dengan email dan password.');
    } finally {
      setLoading('');
    }
  }

  async function signInWithGoogle() {
    setLoading('google');
    setError('');
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (authError) setError(authError.message);
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Gagal memulai login Google.');
    } finally {
      setLoading('');
    }
  }

  return <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 p-4 sm:p-6">
    <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-amber-100/60 blur-3xl" />
    <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
      <div className="rounded-2xl bg-slate-50 py-3">
        <img src={jujugLogoUrl} alt="Harles Jujug" className="mx-auto h-20 w-52 object-contain" />
      </div>
      <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-slate-900">Login Admin</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">Akses hanya untuk {ADMIN_EMAIL}.</p>
      <button
        type="button"
        onClick={signInWithGoogle}
        className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-3 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        disabled={Boolean(loading)}
      >
        <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-sm font-black text-blue-600">G</span>
        {loading === 'google' ? 'Membuka Google...' : 'Masuk dengan Google'}
      </button>
      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        atau gunakan password akun ini
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <form onSubmit={submit}>
        <label className="block text-sm font-semibold">Email
          <input className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 outline-none transition focus:border-brand-teal focus:ring-4 focus:ring-emerald-100" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required />
        </label>
        <label className="mt-4 block text-sm font-semibold">Password
          <input className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 outline-none transition focus:border-brand-teal focus:ring-4 focus:ring-emerald-100" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button className="mt-6 w-full rounded-xl bg-brand-teal p-3 font-bold text-white shadow-sm shadow-emerald-900/10 hover:bg-brand-deep disabled:opacity-50" disabled={Boolean(loading)}>
          {loading === 'password' ? 'Memeriksa...' : 'Masuk dengan email'}
        </button>
      </form>
    </div>
  </div>;
}
