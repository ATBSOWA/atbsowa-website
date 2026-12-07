import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Service-role client. Server components and server actions only.
// Every table has RLS enabled with no policies, so this key is the only way in.
export function dataClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase env vars are missing');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'X-Client-Info': 'atbsowa-website-server' } }
  });
}
