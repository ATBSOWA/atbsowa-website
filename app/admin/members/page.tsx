import AdminShell from '@/components/AdminShell';
import { requireAdmin } from '@/lib/admin';
import { dataClient } from '@/lib/supabase/data';
import { addMember, deleteMember, updateMember } from '@/app/admin/actions';

export const dynamic = 'force-dynamic';

export default async function MembersPage({
  searchParams
}: {
  searchParams: { q?: string; edit?: string; ok?: string; error?: string };
}) {
  const admin = await requireAdmin();
  const db = dataClient();
  const q = (searchParams?.q || '').trim();

  let query = db.from('members').select('*').order('surname').limit(200);
  if (q) query = query.or(`surname.ilike.%${q}%,first_name.ilike.%${q}%,email.ilike.%${q}%`);
  const { data: members } = await query;

  let editing: any = null;
  if (searchParams?.edit) {
    const { data } = await db.from('members').select('*').eq('id', searchParams.edit).maybeSingle();
    editing = data;
  }

  return (
    <AdminShell email={admin.email} role={admin.role}>
      <h1 className="adm-h1">Members</h1>
      <p className="adm-sub">
        {members?.length ?? 0} shown{q ? ` for “${q}”` : ''}. Member numbers are the six-digit IDs used in the workbook.
      </p>

      {searchParams?.ok && <div className="alert ok">Saved ({searchParams.ok}).</div>}
      {searchParams?.error && <div className="alert err">{decodeURIComponent(searchParams.error)}</div>}

      <div className="panel">
        <form method="get" className="row" style={{ gap: 12 }}>
          <input className="in" name="q" defaultValue={q} placeholder="Search surname, first name or email" style={{ maxWidth: 420 }} />
          <button className="btn-sm primary" type="submit">
            Search
          </button>
        </form>
      </div>

      {editing && (
        <div className="panel" style={{ borderColor: '#004080' }}>
          <h2>Edit {editing.first_name} {editing.surname}</h2>
          <form action={updateMember}>
            <input type="hidden" name="id" value={editing.id} />
            <div className="grid4">
              <div>
                <label className="fl">First name</label>
                <input className="in" name="first_name" defaultValue={editing.first_name} />
              </div>
              <div>
                <label className="fl">Surname</label>
                <input className="in" name="surname" defaultValue={editing.surname} />
              </div>
              <div>
                <label className="fl">Preferred name</label>
                <input className="in" name="preferred_name" defaultValue={editing.preferred_name ?? ''} />
              </div>
              <div>
                <label className="fl">Status</label>
                <select className="in" name="status" defaultValue={editing.status}>
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div>
                <label className="fl">Category</label>
                <select className="in" name="category" defaultValue={editing.category ?? ''}>
                  <option value="">-</option>
                  <option value="OPEN">Open</option>
                  <option value="RESTRICTED">Restricted</option>
                  <option value="JUNIOR">Junior</option>
                </select>
              </div>
              <div>
                <label className="fl">Member type</label>
                <input className="in" name="member_type" defaultValue={editing.member_type} />
              </div>
              <div>
                <label className="fl">Gender</label>
                <select className="in" name="gender" defaultValue={editing.gender ?? ''}>
                  <option value="">-</option>
                  <option value="M">M</option>
                  <option value="F">F</option>
                </select>
              </div>
              <div>
                <label className="fl">Date of birth</label>
                <input className="in" type="date" name="date_of_birth" defaultValue={editing.date_of_birth ?? ''} />
              </div>
              <div>
                <label className="fl">Mobile</label>
                <input className="in" name="mobile" defaultValue={editing.mobile ?? ''} />
              </div>
              <div>
                <label className="fl">Email</label>
                <input className="in" name="email" defaultValue={editing.email ?? ''} />
              </div>
              <div>
                <label className="fl">Starting average</label>
                <input className="in" name="starting_average" defaultValue={editing.starting_average ?? ''} />
              </div>
            </div>
            <div className="row" style={{ marginTop: 18 }}>
              <button className="btn-sm primary" type="submit">
                Save changes
              </button>
              <a className="btn-sm" href="/admin/members">
                Cancel
              </a>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <table className="t">
          <thead>
            <tr>
              <th>No.</th>
              <th>Name</th>
              <th>Category</th>
              <th>Status</th>
              <th>Contact</th>
              <th className="r">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(members ?? []).map((m: any) => (
              <tr key={m.id}>
                <td style={{ color: '#5C6B7A' }}>{m.member_no}</td>
                <td>
                  <b>{m.surname}</b>, {m.first_name}
                  {m.preferred_name ? ` (${m.preferred_name})` : ''}
                </td>
                <td>{m.category ? <span className="pill">{m.category}</span> : <span className="pill off">-</span>}</td>
                <td>
                  <span className={'pill ' + (m.status === 'Active' ? 'ok' : 'off')}>{m.status}</span>
                </td>
                <td style={{ color: '#5C6B7A' }}>{m.email || m.mobile || '-'}</td>
                <td className="r" style={{ whiteSpace: 'nowrap' }}>
                  <a className="btn-sm" href={`/admin/members?edit=${m.id}`}>
                    Edit
                  </a>{' '}
                  <form action={deleteMember} style={{ display: 'inline' }}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="btn-sm danger" type="submit">
                      Delete
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {(members ?? []).length === 0 && (
              <tr>
                <td colSpan={6} className="note">
                  No members yet. Import the committee workbook to load the register.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h2>Add a member</h2>
        <form action={addMember}>
          <div className="grid4">
            <div>
              <label className="fl">Member number</label>
              <input className="in" name="member_no" placeholder="Leave blank to generate" />
            </div>
            <div>
              <label className="fl">First name</label>
              <input className="in" name="first_name" required />
            </div>
            <div>
              <label className="fl">Surname</label>
              <input className="in" name="surname" required />
            </div>
            <div>
              <label className="fl">Preferred name</label>
              <input className="in" name="preferred_name" />
            </div>
            <div>
              <label className="fl">Category</label>
              <select className="in" name="category" defaultValue="OPEN">
                <option value="OPEN">Open</option>
                <option value="RESTRICTED">Restricted</option>
                <option value="JUNIOR">Junior</option>
              </select>
            </div>
            <div>
              <label className="fl">Gender</label>
              <select className="in" name="gender" defaultValue="M">
                <option value="M">M</option>
                <option value="F">F</option>
              </select>
            </div>
            <div>
              <label className="fl">Member type</label>
              <input className="in" name="member_type" defaultValue="Full" />
            </div>
            <div>
              <label className="fl">Status</label>
              <select className="in" name="status" defaultValue="Active">
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </div>
            <div>
              <label className="fl">Date of birth</label>
              <input className="in" type="date" name="date_of_birth" />
            </div>
            <div>
              <label className="fl">Mobile</label>
              <input className="in" name="mobile" />
            </div>
            <div>
              <label className="fl">Email</label>
              <input className="in" type="email" name="email" />
            </div>
            <div>
              <label className="fl">Starting average</label>
              <input className="in" name="starting_average" />
            </div>
          </div>
          <div className="row" style={{ marginTop: 18 }}>
            <button className="btn-sm primary" type="submit">
              Add member
            </button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
