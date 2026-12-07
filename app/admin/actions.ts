'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { authClient } from '@/lib/supabase/auth';
import { dataClient } from '@/lib/supabase/data';
import { audit, requireAdmin } from '@/lib/admin';

export async function signIn(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  if (!email || !password) redirect('/admin/login?error=missing');

  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect('/admin/login?error=credentials');

  const db = dataClient();
  const { data: admin } = await db.from('admin_users').select('email').eq('email', email).maybeSingle();
  if (!admin) {
    await supabase.auth.signOut();
    redirect('/admin/login?error=not_authorised');
  }
  await db.from('admin_users').update({ last_sign_in_at: new Date().toISOString() }).eq('email', email);
  await audit(email, 'signed in', 'admin_users', email);
  redirect('/admin');
}

export async function signOut() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}

export async function addMember(formData: FormData) {
  const admin = await requireAdmin();
  const db = dataClient();
  const num = (v: FormDataEntryValue | null) => (v == null || String(v).trim() === '' ? null : Number(v));
  const str = (v: FormDataEntryValue | null) => {
    const s = String(v ?? '').trim();
    return s === '' ? null : s;
  };

  let memberNo = num(formData.get('member_no'));
  if (!memberNo) {
    const { data: max } = await db.from('members').select('member_no').order('member_no', { ascending: false }).limit(1);
    memberNo = ((max?.[0]?.member_no as number) || 600000) + 1;
  }

  const row = {
    member_no: memberNo,
    status: str(formData.get('status')) || 'Active',
    member_type: str(formData.get('member_type')) || 'Full',
    category: str(formData.get('category')),
    gender: str(formData.get('gender')),
    first_name: str(formData.get('first_name')) || '',
    surname: str(formData.get('surname')) || '',
    preferred_name: str(formData.get('preferred_name')),
    date_of_birth: str(formData.get('date_of_birth')),
    mobile: str(formData.get('mobile')),
    email: str(formData.get('email')),
    starting_average: num(formData.get('starting_average'))
  };

  const { data, error } = await db.from('members').insert(row).select().single();
  if (error) redirect('/admin/members?error=' + encodeURIComponent(error.message));
  await audit(admin.email, 'member created', 'members', String(memberNo), null, data);
  revalidatePath('/admin/members');
  redirect('/admin/members?ok=created');
}

export async function updateMember(formData: FormData) {
  const admin = await requireAdmin();
  const db = dataClient();
  const id = String(formData.get('id'));
  const patch: Record<string, any> = {};
  for (const f of ['status', 'member_type', 'category', 'gender', 'first_name', 'surname', 'preferred_name', 'mobile', 'email', 'date_of_birth']) {
    const v = formData.get(f);
    if (v !== null) {
      const s = String(v).trim();
      patch[f] = s === '' ? null : s;
    }
  }
  if (formData.get('starting_average') !== null) {
    const s = String(formData.get('starting_average')).trim();
    patch.starting_average = s === '' ? null : Number(s);
  }
  patch.updated_at = new Date().toISOString();

  const { data: before } = await db.from('members').select('*').eq('id', id).maybeSingle();
  const { error } = await db.from('members').update(patch).eq('id', id);
  if (error) redirect('/admin/members?error=' + encodeURIComponent(error.message));
  await audit(admin.email, 'member updated', 'members', id, before, patch);
  revalidatePath('/admin/members');
  redirect('/admin/members?ok=updated');
}

export async function deleteMember(formData: FormData) {
  const admin = await requireAdmin();
  const db = dataClient();
  const id = String(formData.get('id'));
  const { data: before } = await db.from('members').select('*').eq('id', id).maybeSingle();
  await db.from('members').delete().eq('id', id);
  await audit(admin.email, 'member deleted', 'members', id, before, null);
  revalidatePath('/admin/members');
  redirect('/admin/members?ok=deleted');
}

export async function setTournamentStatus(formData: FormData) {
  const admin = await requireAdmin();
  const db = dataClient();
  const id = String(formData.get('id'));
  const status = String(formData.get('status'));
  const { data: before } = await db.from('tournaments').select('status').eq('id', id).maybeSingle();
  await db.from('tournaments').update({ status }).eq('id', id);
  await audit(admin.email, 'tournament status', 'tournaments', id, before, { status });
  revalidatePath('/admin/tournaments');
  redirect('/admin/tournaments?ok=status');
}

export async function sendPasswordReset(formData: FormData) {
  const admin = await requireAdmin();
  if (admin.role !== 'super_admin') redirect('/admin/users?error=role');
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const db = dataClient();
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: 'https://staging.atbsowa.com.au/admin/login'
  });
  await audit(admin.email, 'password reset sent', 'admin_users', email, null, { error: error?.message ?? null });
  redirect('/admin/users?' + (error ? 'error=' + encodeURIComponent(error.message) : 'ok=reset'));
}
