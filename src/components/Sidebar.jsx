import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, MessageSquare, Radio, MapPinned, Users, Award, Ban, FileBarChart, UserRound, LogOut, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { jujugLogoUrl } from '../lib/brandAssets';

const items = [
  ['/', 'Ringkasan', LayoutDashboard], ['/orders', 'Pesanan', ClipboardList],
  ['/chat', 'Harga & Chat', MessageSquare, true], ['/dispatch', 'Dispatch / Chat Driver', Radio],
  ['/maps', 'Live Maps Tracking', MapPinned], ['/drivers', 'Mitra / Driver', Users],
  ['/quality', 'Kualitas Driver', Award], ['/rejected', 'Ditolak', Ban], ['/reports', 'Laporan', FileBarChart],
];
export default function Sidebar({ user }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const fullName = user?.user_metadata?.full_name || user?.user_metadata?.name || 'Admin';
  const email = user?.email || '';
  const avatarLetter = (fullName || email || 'A').charAt(0).toUpperCase();

  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setLogoutError(error.message);
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Gagal keluar dari akun.');
    } finally {
      setLoggingOut(false);
    }
  }

  return <aside className="fixed inset-y-0 left-0 z-20 flex w-[72px] flex-col border-r border-slate-200 bg-white px-2 py-4 text-slate-800 shadow-sm md:w-64 md:px-4 md:py-6">
    <div className="mb-6 px-1 md:mb-9 md:px-2">
      <img src={jujugLogoUrl} alt="Harles Jujug" className="h-12 w-full rounded-xl bg-white p-1 object-contain md:h-14 md:p-2" />
      <div className="mt-2 hidden text-center text-xs font-medium text-slate-500 md:block">Bisa Jujug Apa Bae!</div>
    </div>
    <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto">{items.map(([to,label,Icon,badge]) =>
      <NavLink key={to} to={to} end={to==='/'} title={label} className={({isActive}) => `flex items-center justify-center gap-3 rounded-xl px-2 py-3 text-sm transition-colors md:justify-start md:px-3 ${isActive ? 'bg-emerald-50 font-bold text-brand-teal' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
        <Icon size={19}/><span className="hidden flex-1 md:block">{label}</span>{badge && <span className="hidden rounded-full bg-brand-yellow px-2 py-0.5 text-xs font-bold text-brand-dark md:block">!</span>}
      </NavLink>)}</nav>
    <div className="mt-4 border-t border-slate-200 pt-4">
      <button type="button" onClick={() => setProfileOpen(true)} title="Profil" className="flex w-full items-center justify-center gap-3 rounded-xl p-2 text-left hover:bg-slate-50 md:justify-start">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 font-bold text-brand-teal">{avatarLetter}</span>
        <span className="hidden min-w-0 flex-1 md:block">
          <span className="block text-sm font-bold">Profil</span>
          <span className="block truncate text-xs text-slate-500">{email}</span>
        </span>
        <UserRound size={17} className="text-slate-500"/>
      </button>
      {logoutError && <p className="px-2 pt-2 text-xs text-red-600" role="alert">{logoutError}</p>}
      <button type="button" onClick={logout} disabled={loggingOut} title="Keluar" className="mt-2 flex w-full items-center justify-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 md:justify-start">
        <LogOut size={18}/><span className="hidden md:block">{loggingOut ? 'Keluar...' : 'Keluar'}</span>
      </button>
    </div>
    {profileOpen && <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Tutup profil" onClick={() => setProfileOpen(false)} className="absolute inset-0 bg-slate-950/50"/>
      <section role="dialog" aria-modal="true" aria-labelledby="admin-profile-title" className="relative z-10 w-full max-w-sm rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="admin-profile-title" className="text-lg font-extrabold">Profil Admin</h2>
          <button type="button" aria-label="Tutup profil" onClick={() => setProfileOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 font-bold text-brand-teal">{avatarLetter}</span>
          <div className="min-w-0">
            <p className="truncate font-bold">{fullName}</p>
            <p className="truncate text-sm text-slate-500">{email}</p>
          </div>
        </div>
        <div className="mt-5 rounded-xl bg-brand-bg p-4 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Peran</span><span className="font-semibold">Admin</span></div>
          <div className="mt-3 flex justify-between"><span className="text-slate-500">Login</span><span className="font-semibold">{user?.app_metadata?.provider === 'google' ? 'Google' : 'Email'}</span></div>
        </div>
      </section>
    </div>}
  </aside>;
}
