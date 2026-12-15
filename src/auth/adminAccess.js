import { supabase } from '../lib/supabase';

export const ADMIN_EMAIL = 'hckprodukdanlayanan@gmail.com';

export function isAllowedAdminEmail(email) {
  return email?.trim().toLowerCase() === ADMIN_EMAIL;
}

function hasAllowedGoogleIdentity(user) {
  return user?.identities?.some(identity =>
    identity.provider === 'google' &&
    isAllowedAdminEmail(identity.identity_data?.email)
  );
}

export async function getAdminAccessError(user) {
  if (!isAllowedAdminEmail(user?.email) && !hasAllowedGoogleIdentity(user)) {
    const returnedEmails = [...new Set([
      user?.email,
      ...(user?.identities ?? []).map(identity => identity.identity_data?.email),
    ].filter(Boolean))];
    const detail = returnedEmails.length
      ? ` Supabase mengembalikan email: ${returnedEmails.join(', ')}.`
      : ' Supabase tidak mengembalikan email untuk sesi ini.';
    return `Hanya ${ADMIN_EMAIL} yang diizinkan masuk ke dashboard admin.${detail}`;
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    return `Tidak dapat memeriksa akses admin: ${error.message}`;
  }
  if (profile?.role !== 'ADMIN') {
    return 'Akun ini belum diberi peran ADMIN di Supabase.';
  }

  return null;
}
