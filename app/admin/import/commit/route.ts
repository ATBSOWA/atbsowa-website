import { NextResponse } from 'next/server';
import { currentUser, audit, getAdminRow } from '@/lib/admin';
import { commitRun } from '@/lib/import';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const base = new URL(request.url).origin;
  const user = await currentUser();
  const admin = user ? await getAdminRow(user.email!) : null;
  if (!user || !admin) return NextResponse.redirect(base + '/admin/login?error=session', 303);

  const form = await request.formData();
  const id = String(form.get('id') || '');
  try {
    const res = await commitRun(admin.email, id);
    await audit(admin.email, res.error ? 'workbook import failed' : 'workbook imported', 'import_runs', id, null, res);
    return NextResponse.redirect(
      base + '/admin/import' + (res.error ? '?error=' + encodeURIComponent(res.error) : '?ok=committed'),
      303
    );
  } catch (e: any) {
    return NextResponse.redirect(base + '/admin/import?error=' + encodeURIComponent(e.message || 'Import failed'), 303);
  }
}
