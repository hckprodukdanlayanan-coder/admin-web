import { useEffect, useState } from 'react';
import AdminLogin from './AdminLogin';
import App from '../App';
import { supabase } from '../lib/supabase';
import { getAdminAccessError } from './adminAccess';

export default function AdminAuthGate() {
  const [session, setSession] = useState(undefined);
  const [status, setStatus] = useState('checking');
  const [accessError, setAccessError] = useState('');

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setSession(null);
        setAccessError(`Tidak dapat memuat sesi: ${error.message}`);
        return;
      }
      setSession(data.session);
    }).catch(error => {
      if (!active) return;
      setSession(null);
      setAccessError(`Tidak dapat memuat sesi: ${error instanceof Error ? error.message : 'Terjadi kesalahan.'}`);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (session === undefined) return undefined;
    if (!session) {
      setStatus('login');
      return undefined;
    }

    let active = true;
    setStatus('checking');

    async function verifyAccess() {
      try {
        const error = await getAdminAccessError(session.user);
        if (!active) return;
        if (error) {
          setAccessError(error);
          const { error: signOutError } = await supabase.auth.signOut();
          if (signOutError && active) {
            setAccessError(`${error} Gagal mengakhiri sesi: ${signOutError.message}`);
          }
          if (active) setStatus('login');
          return;
        }

        setAccessError('');
        setStatus('authorized');
      } catch (error) {
        if (!active) return;
        setAccessError(`Tidak dapat memeriksa akses admin: ${error instanceof Error ? error.message : 'Terjadi kesalahan.'}`);
        setStatus('login');
      }
    }

    verifyAccess();
    return () => { active = false; };
  }, [session]);

  if (session === undefined || status === 'checking') return <div className="p-8">Memuat...</div>;
  if (status === 'authorized') return <App user={session.user} />;
  return <AdminLogin accessError={accessError} />;
}
