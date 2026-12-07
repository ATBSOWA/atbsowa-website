import * as XLSX from 'xlsx';
import { dataClient } from '@/lib/supabase/data';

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

export function readBowlerRows(buf: Buffer) {
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: false });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('bowler details')) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const headerIdx = rows.findIndex((r) => String(r?.[0] || '').toLowerCase().includes('unique'));
  const start = headerIdx >= 0 ? headerIdx + 1 : 2;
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

export async function buildPreview(adminEmail: string, filename: string, size: number, buf: Buffer) {
  const parsed = readBowlerRows(buf);
  if (!parsed.rows.length) throw new Error('No bowler rows found in that sheet');

  const db = dataClient();
  const nums = parsed.rows.map((r) => r.member_no);
  const existing: Record<number, any> = {};
  for (let i = 0; i < nums.length; i += 500) {
    const { data } = await db.from('members').select('*').in('member_no', nums.slice(i, i + 500));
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
      const changed = Object.keys(r).filter((k) => String((prev as any)[k] ?? null) !== String((r as any)[k] ?? null));
      action = changed.length ? 'update' : 'unchanged';
    }
    return { ...r, action, previous: prev ? { first_name: prev.first_name, surname: prev.surname } : null };
  });

  const summary = {
    sheet: parsed.sheetName,
    rows: detail.length,
    create: detail.filter((d) => d.action === 'create').length,
    update: detail.filter((d) => d.action === 'update').length,
    unchanged: detail.filter((d) => d.action === 'unchanged').length,
    duplicate: detail.filter((d) => d.action === 'duplicate').length
  };

  const { data: run, error } = await db
    .from('import_runs')
    .insert({ filename, file_size: size, status: 'preview', dry_run: true, summary, detail, actor_email: adminEmail })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return run;
}

export async function commitRun(adminEmail: string, id: string) {
  const db = dataClient();
  const { data: run } = await db.from('import_runs').select('*').eq('id', id).maybeSingle();
  if (!run) throw new Error('That import run no longer exists');

  const rows = ((run.detail as any[]) || []).filter((r) => r.action === 'create' || r.action === 'update');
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
    const res = await db.from('members').upsert(payload.slice(i, i + 200), { onConflict: 'member_no' });
    if (res.error) { error = res.error; break; }
  }

  await db
    .from('import_runs')
    .update({ status: error ? 'failed' : 'committed', dry_run: false, committed_at: new Date().toISOString() })
    .eq('id', id);

  return { written: payload.length, error: error?.message ?? null };
}
