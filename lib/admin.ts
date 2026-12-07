import 'server-only';
import { redirect } from 'next/navigation';
import { authClient } from '@/lib/supabase/auth';
import { dataClient } from '@/lib/supabase/data';

export type AdminUser = {
  email: string;
  role: 'super_admin' | 'tournament_director' | 'treasurer' | 'read_only';
  can_edit_workbook: boolean;
};

export async function currentUser() {
  const supabase = await authClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

// Same lookup, but returns null instead of redirecting, for route handlers.
export async function getAdminRow(email: string): Promise<AdminUser | null> {
  const db = dataClient();
  const { data } = await db
    .from('admin_users')
    .select('email,role,can_edit_workbook')
    .eq('email', email.toLowerCase())
    .maybeSingle();
  return (data as AdminUser) ?? null;
}

// Every admin page calls this. No session, no admin row, no access.
export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentUser();
  if (!user?.email) redirect('/admin/login');
  const db = dataClient();
  const { data } = await db
    .from('admin_users')
    .select('email,role,can_edit_workbook')
    .eq('email', user.email.toLowerCase())
    .maybeSingle();
  if (!data) redirect('/admin/login?error=not_authorised');
  await db
    .from('admin_users')
    .update({ last_sign_in_at: new Date().toISOString() })
    .eq('email', data.email);
  return data as AdminUser;
}

export async function audit(actor: string, action: string, table?: string, recordId?: string, before?: any, after?: any) {
  const db = dataClient();
  await db.from('audit_log').insert({
    actor_email: actor,
    action,
    table_name: table ?? null,
    record_id: recordId ?? null,
    before: before ?? null,
    after: after ?? null
  });
}

export function money(cents: number | null, note?: string | null) {
  if (cents == null) return note || 'TBC';
  return '$' + (cents / 100).toFixed(2);
}

export function dmy(iso: string) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
