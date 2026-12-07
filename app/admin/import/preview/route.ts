import { NextResponse } from 'next/server';
import { currentUser, audit, getAdminRow } from '@/lib/admin';
import { buildPreview } from '@/lib/import';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const base = new URL(request.url).origin;
  const user = await currentUser();
  const admin = user ? await getAdminRow(user.email!) : null;
  if (!user || !admin) return NextResponse.redirect(base + '/admin/login?error=session', 303);

  const form = await request.formData();
  const file = form.get('workbook');
  if (!(file instanceof File) || !file.size) {
    return NextResponse.redirect(base + '/admin/import?error=nofile', 303);
  }

  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const run = await buildPreview(admin.email, file.name, file.size, buf);
    await audit(admin.email, 'workbook previewed', 'import_runs', run.id, null, run.summary);
    return NextResponse.redirect(base + '/admin/import?id=' + run.id, 303);
  } catch (e: any) {
    return NextResponse.redirect(base + '/admin/import?error=' + encodeURIComponent(e.message || 'Import failed'), 303);
  }
}
