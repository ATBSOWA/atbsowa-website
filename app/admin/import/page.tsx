import AdminShell from '@/components/AdminShell';
import { requireAdmin } from '@/lib/admin';
import { dataClient } from '@/lib/supabase/data';
import { commitImport, previewImport } from '@/app/admin/actions';

export const dynamic = 'force-dynamic';

export default async function ImportPage({
  searchParams
}: {
  searchParams: { id?: string; ok?: string; error?: string };
}) {
  const admin = await requireAdmin();
  const db = dataClient();

  let run: any = null;
  if (searchParams?.id) {
    const { data } = await db.from('import_runs').select('*').eq('id', searchParams.id).maybeSingle();
    run = data;
  }
  const { data: history } = await db
    .from('import_runs')
    .select('id,filename,status,summary,created_at,actor_email')
    .order('created_at', { ascending: false })
    .limit(8);

  const detail: any[] = run?.detail ?? [];
  const shown = detail.slice(0, 60);

  return (
    <AdminShell email={admin.email} role={admin.role}>
      <h1 className="adm-h1">Workbook import</h1>
      <p className="adm-sub">
        Upload the committee workbook and the register is read from the “Bowler details” sheet. Nothing is written
        until you confirm the preview. Matching is on the six-digit member number, so re-uploading is safe.
      </p>

      {searchParams?.ok === 'committed' && <div className="alert ok">Import committed.</div>}
      {searchParams?.error && <div className="alert err">{decodeURIComponent(searchParams.error)}</div>}

      <div className="panel">
        <h2>Upload</h2>
        <form action={previewImport} encType="multipart/form-data" className="row" style={{ gap: 14 }}>
          <input className="in" type="file" name="workbook" accept=".xlsm,.xlsx,.csv" required style={{ maxWidth: 460 }} />
          <button className="btn-sm primary" type="submit">
            Preview import
          </button>
        </form>
        <p className="note" style={{ marginTop: 12 }}>
          Accepts .xlsm, .xlsx or .csv. The preview shows creates, updates, unchanged rows and duplicates inside the
          file before anything is saved.
        </p>
      </div>

      {run && (
        <div className="panel" style={{ borderColor: '#004080' }}>
          <h2>
            Preview · {run.filename}
          </h2>
          <div className="adm-cards" style={{ marginBottom: 20 }}>
            <div className="adm-card">
              <div className="n">{run.summary?.rows ?? 0}</div>
              <div className="l">Rows read</div>
            </div>
            <div className="adm-card">
              <div className="n">{run.summary?.create ?? 0}</div>
              <div className="l">New members</div>
            </div>
            <div className="adm-card">
              <div className="n">{run.summary?.update ?? 0}</div>
              <div className="l">Updates</div>
            </div>
            <div className="adm-card">
              <div className="n">{(run.summary?.unchanged ?? 0) + (run.summary?.duplicate ?? 0)}</div>
              <div className="l">Skipped</div>
            </div>
          </div>

          <table className="t">
            <thead>
              <tr>
                <th>No.</th>
                <th>Name</th>
                <th>Category</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={i}>
                  <td style={{ color: '#5C6B7A' }}>{r.member_no}</td>
                  <td>
                    {r.surname}, {r.first_name}
                  </td>
                  <td>{r.category ?? '-'}</td>
                  <td>{r.status}</td>
                  <td>
                    <span
                      className={
                        'pill ' +
                        (r.action === 'create' ? 'ok' : r.action === 'update' ? 'warn' : 'off')
                      }
                    >
                      {r.action}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {detail.length > shown.length && (
            <p className="note" style={{ marginTop: 12 }}>
              Showing the first {shown.length} of {detail.length} rows.
            </p>
          )}

          {run.status === 'preview' && (
            <form action={commitImport} style={{ marginTop: 18 }}>
              <input type="hidden" name="id" value={run.id} />
              <button className="btn-sm primary" type="submit">
                Commit this import
              </button>
            </form>
          )}
          {run.status !== 'preview' && (
            <p className="note" style={{ marginTop: 14 }}>
              This run is <b>{run.status}</b>.
            </p>
          )}
        </div>
      )}

      <div className="panel">
        <h2>Previous imports</h2>
        {(history ?? []).length === 0 ? (
          <p className="note">No imports yet.</p>
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th>When</th>
                <th>File</th>
                <th>Status</th>
                <th>Rows</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {(history ?? []).map((h: any) => (
                <tr key={h.id}>
                  <td>{new Date(h.created_at).toLocaleString('en-AU')}</td>
                  <td>
                    <a href={`/admin/import?id=${h.id}`}>{h.filename}</a>
                  </td>
                  <td>
                    <span className={'pill ' + (h.status === 'committed' ? 'ok' : h.status === 'failed' ? 'warn' : 'off')}>
                      {h.status}
                    </span>
                  </td>
                  <td>{h.summary?.rows ?? 0}</td>
                  <td style={{ color: '#5C6B7A' }}>{h.actor_email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AdminShell>
  );
}
