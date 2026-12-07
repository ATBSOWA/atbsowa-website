'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import * as XLSX from 'xlsx';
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

/* ---------------- workbook import ---------------- */

const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];

function parseDob(day: any, month: any, year: any): string | null {
  const d = Number(day);
  const y = Number(year);
  const m = typeof month === 'number' ? month : MONTHS.indexOf(String(month || '').trim().toLowerCase()) + 1;
  if (!d || !m || !y || y < 1900) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function normCategory(v: any): string | null {
  const s = String(v || '').trim().toUpperCase();
  if (s.startsWith('OPEN')) return 'OPEN';
  if (s.startsWith('RESTR') || s.startsWith('GRADED')) return 'RESTRICTED';
  if (s.startsWith('JUN')) return 'JUNIOR';
  return null;
}

function readBowlerRows(buf: Buffer) {
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: false });
  const sheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('bowler details')) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  // Row 2 holds the headers in the committee workbook, data starts at row 3.
  const start = rows.findIndex((r) => String(r?.[0] || '').toLowerCase().includes('unique')) + 1 || 2;
  const out: any[] = [];
  for (let i = start; i < rows.length; i++) {
    const r = rows[i] || [];
    const memberNo = Number(r[0]);
    if (!memberNo || Number.isNaN(memberNo)) continue;
    const first = String(r[5] || '').trim();
    const surname = String(r[6] || '').trim();
    if (!first && !surname) continue;
    out.push({
      member_no: memberNo,
      status: String(r[1] || 'Active').trim() || 'Active',
      member_type: String(r[2] || 'Full').trim() || 'Full',
      category: normCategory(r[3]),
      gender: String(r[4] || '').trim().toUpperCase().slice(0, 1) || null,
      first_name: first,
      surname,
      preferred_name: r[7] ? String(r[7]).trim() : null,
      date_of_birth: parseDob(r[8], r[9], r[10]),
      mobile: r[12] ? String(r[12]).trim() : null,
      email: r[13] ? String(r[13]).trim() : null,
      starting_average: null as number | null
    });
  }
  return { sheetName, rows: out };
}

export async function previewImport(formData: FormData) {
  const admin = await requireAdmin();
  const file = formData.get('workbook') as File | null;
  if (!file || !file.size) redirect('/admin/import?error=nofile');

  const buf = Buffer.from(await file.arrayBuffer());
  let parsed;
  try {
    parsed = readBowlerRows(buf);
  } catch (e: any) {
    redirect('/admin/import?error=' + encodeURIComponent('Could not read that file: ' + e.message));
  }
  if (!parsed.rows.length) redirect('/admin/import?error=' + encodeURIComponent('No bowler rows found in that file'));

  const db = dataClient();
  const nums = parsed.rows.map((r) => r.member_no);
  const existing: Record<number, any> = {};
  for (let i = 0; i < nums.length; i += 500) {
    const chunk = nums.slice(i, i + 500);
    const { data } = await db.from('members').select('*').in('member_no', chunk);
    (data || []).forEach((m: any) => (existing[m.member_no] = m));
  }

  const seen = new Set<number>();
  const detail = parsed.rows.map((r) => {
    const prev = existing[r.member_no];
    const dupInFile = seen.has(r.member_no);
    seen.add(r.member_no);
    let action: 'create' | 'update' | 'unchanged' | 'duplicate' = 'create';
    if (dupInFile) action = 'duplicate';
    else if (prev) {
      const changed = Object.keys(r).filter((k) => {
        const a = (prev as any)[k] ?? null;
        const b = (r as any)[k] ?? null;
        return String(a) !== String(b);
      });
      action = changed.length ? 'update' : 'unchanged';
    }
    return { ...r, action, previous: prev ? { first_name: prev.first_name, surname: prev.surname, status: prev.status, category: prev.category } : null };
  });

  const summary = {
    sheet: parsed.sheetName,
    rows: detail.length,
    create: detail.filter((d) => d.action === 'create').length,
    update: detail.filter((d) => d.action === 'update').length,
    unchanged: detail.filter((d) => d.action === 'unchanged').length,
    duplicate: detail.filter((d) => d.action === 'duplicate').length
  };

  const { data: run } = await db
    .from('import_runs')
    .insert({
      filename: file.name,
      file_size: file.size,
      status: 'preview',
      dry_run: true,
      summary,
      detail,
      actor_email: admin.email
    })
    .select()
    .single();

  await audit(admin.email, 'workbook previewed', 'import_runs', run?.id, null, summary);
  redirect('/admin/import?id=' + run!.id);
}

export async function commitImport(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get('id'));
  const db = dataClient();
  const { data: run } = await db.from('import_runs').select('*').eq('id', id).maybeSingle();
  if (!run) redirect('/admin/import?error=notfound');

  const rows = (run.detail as any[]).filter((r) => r.action === 'create' || r.action === 'update');
  const payload = rows.map((r) => ({
    member_no: r.member_no,
    status: r.status,
    member_type: r.member_type,
    category: r.category,
    gender: r.gender,
    first_name: r.first_name,
    surname: r.surname,
    preferred_name: r.preferred_name,
    date_of_birth: r.date_of_birth,
    mobile: r.mobile,
    email: r.email,
    updated_at: new Date().toISOString()
  }));

  let error: any = null;
  for (let i = 0; i < payload.length; i += 200) {
    const chunk = payload.slice(i, i + 200);
    const res = await db.from('members').upsert(chunk, { onConflict: 'member_no' });
    if (res.error) { error = res.error; break; }
  }

  await db
    .from('import_runs')
    .update({ status: error ? 'failed' : 'committed', dry_run: false, committed_at: new Date().toISOString() })
    .eq('id', id);

  await audit(admin.email, error ? 'workbook import failed' : 'workbook imported', 'import_runs', id, null, {
    rows: payload.length,
    error: error?.message ?? null
  });
  revalidatePath('/admin/members');
  redirect('/admin/import?' + (error ? 'error=' + encodeURIComponent(error.message) : 'ok=committed'));
}
