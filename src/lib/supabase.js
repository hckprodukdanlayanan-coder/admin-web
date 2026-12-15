import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !anonKey) console.warn('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
export const supabase = createClient(url || 'https://example.supabase.co', anonKey || 'public-anon-key');
