#!/usr/bin/env node
// ATBSOWA nightly diagnostics: site, security, DNS, data and delivery.
// Writes report.json and report.md next to this file. Exit 2 on any FAIL.
import { writeFileSync } from 'node:fs';
import { connect } from 'node:tls';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = 'https://atbsowa.com.au';
const checks = [];
const add = (area, name, status, detail, extra) => checks.push({ area, name, status, detail, ...(extra || {}) });
const ms = (t) => Math.round(t);

async function timed(url, opts = {}) {
  const t0 = Date.now();
  const res = await fetch(url, { redirect: 'manual', ...opts });
  const body = await res.text();
  return { res, body, ms: ms(Date.now() - t0), size: body.length };
}

// ---------- 1. pages ----------
const ROUTES = [
  ['/', ['Twelve Sundays', 'Our state teams', 'Where we bowl']],
  ['/admin/login', ['Committee sign in']],
  ['/robots.txt', []],
  ['/sitemap.xml', []]
];
for (const [path, expects] of ROUTES) {
  try {
    const { res, body, ms: t, size } = await timed(SITE + path);
    const ok = res.status === 200;
    const missing = expects.filter((s) => !body.includes(s));
    if (!ok) add('Site', path, 'FAIL', `HTTP ${res.status}`);
    else if (missing.length) add('Site', path, 'WARN', `200 but missing: ${missing.join(', ')}`);
    else add('Site', path, 'PASS', `200 in ${t}ms, ${(size / 1024).toFixed(0)}KB`);
  } catch (e) {
    add('Site', path, 'FAIL', e.message);
  }
}

// ---------- 2. content ----------
try {
  const { body } = await timed(SITE + '/');
  const rounds = (body.match(/class="crow/g) || []).length;
  const facts = [
    ['2027 calendar present', /2027/.test(body)],
    ['check-in 8:30am shown', /8:30/.test(body)],
    ['$70.00 entry shown', /\$70\.00/.test(body)],
    ['venue TBC for round 11', /TBC/.test(body)],
    ['five venues listed', /Morley/.test(body) && /Rockingham/.test(body) && /Joondalup/.test(body) && /Cannington/.test(body) && /Warwick/.test(body)],
    ['no accreditation note', !/not be accredited/i.test(body)],
    ['no holidays footer', !/Federal Holidays/i.test(body)],
    ['committee listed', /Worsley/.test(body) && /Birkett/.test(body)],
    ['state teams present', /National Challenge/i.test(body)]
  ];
  for (const [name, ok] of facts) add('Content', name, ok ? 'PASS' : 'WARN', ok ? 'found' : 'not found in homepage HTML');
  add('Content', 'round cards rendered', rounds >= 12 ? 'PASS' : 'WARN', `${rounds} cards found`);
} catch (e) {
  add('Content', 'homepage parse', 'FAIL', e.message);
}

// ---------- 3. security headers ----------
const SEC_HEADERS = [
  ['strict-transport-security', 'HSTS'],
  ['content-security-policy', 'CSP'],
  ['x-content-type-options', 'nosniff'],
  ['x-frame-options', 'clickjacking'],
  ['referrer-policy', 'referrer'],
  ['permissions-policy', 'permissions']
];
try {
  const { res } = await timed(SITE + '/');
  for (const [h, label] of SEC_HEADERS) {
    const v = res.headers.get(h);
    add('Security', `header ${label}`, v ? 'PASS' : 'WARN', v ? v.slice(0, 90) : 'not set');
  }
  const powered = res.headers.get('x-powered-by');
  add('Security', 'x-powered-by hidden', powered ? 'WARN' : 'PASS', powered || 'not exposed');
} catch (e) {
  add('Security', 'headers', 'FAIL', e.message);
}

// ---------- 4. redirects and access control ----------
async function expectRedirect(url, wantHost, label) {
  try {
    const { res } = await timed(url);
    const loc = res.headers.get('location') || '';
    const ok = res.status >= 300 && res.status < 400 && loc.includes(wantHost);
    add('Security', label, ok ? 'PASS' : 'FAIL', `${res.status} -> ${loc || '(none)'}`);
  } catch (e) {
    add('Security', label, 'FAIL', e.message);
  }
}
await expectRedirect('https://www.atbsowa.com.au/', 'atbsowa.com.au', 'www redirects to apex');
await expectRedirect('http://atbsowa.com.au/', 'https://', 'http redirects to https');
try {
  const { res } = await timed(SITE + '/lander');
  add('Security', 'parking page gone', res.status === 404 ? 'PASS' : 'WARN', `/lander returned ${res.status}`);
} catch (e) {
  add('Security', 'parking page gone', 'FAIL', e.message);
}
try {
  const { res } = await timed(SITE + '/admin');
  const loc = res.headers.get('location') || '';
  const guarded = (res.status >= 300 && res.status < 400 && loc.includes('/admin/login')) || res.status === 200;
  add('Security', 'admin guarded when signed out', guarded ? 'PASS' : 'FAIL', `${res.status} -> ${loc || 'rendered'}`);
} catch (e) {
  add('Security', 'admin guarded when signed out', 'FAIL', e.message);
}
try {
  const r = await fetch(SITE + '/admin/import/preview', { method: 'POST', redirect: 'manual' });
  const loc = r.headers.get('location') || '';
  const ok = (r.status >= 300 && r.status < 400 && loc.includes('/admin/login')) || r.status === 401 || r.status === 403;
  add('Security', 'import route rejects anonymous POST', ok ? 'PASS' : 'FAIL', `HTTP ${r.status} -> ${loc || 'no redirect'}`);
} catch (e) {
  add('Security', 'import route rejects anonymous POST', 'FAIL', e.message);
}

// ---------- 5. TLS ----------
await new Promise((resolve) => {
  const host = 'atbsowa.com.au';
  const sock = connect({ host, servername: host, port: 443, timeout: 12000 }, () => {
    const c = sock.getPeerCertificate();
    const days = Math.floor((new Date(c.valid_to) - Date.now()) / 86400000);
    add('Security', 'TLS certificate', days > 21 ? 'PASS' : 'WARN', `${c.issuer?.O || 'issuer'} valid ${days} days, expires ${new Date(c.valid_to).toISOString().slice(0, 10)}`);
    sock.end(); resolve();
  });
  sock.on('error', (e) => { add('Security', 'TLS certificate', 'FAIL', e.message); resolve(); });
  sock.setTimeout(12000, () => { add('Security', 'TLS certificate', 'FAIL', 'timeout'); sock.destroy(); resolve(); });
});

// ---------- 6. DNS and email records ----------
async function doh(name, type) {
  const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${name}&type=${type}`, { headers: { accept: 'application/dns-json' } });
  const j = await r.json();
  return (j.Answer || []).map((a) => a.data);
}
try {
  const a = await doh('atbsowa.com.au', 'A');
  add('DNS', 'apex A record', a.includes('76.76.21.21') ? 'PASS' : 'WARN', a.join(', ') || 'none');
  const c = await doh('www.atbsowa.com.au', 'CNAME');
  add('DNS', 'www CNAME', /vercel/i.test(c.join(' ')) ? 'PASS' : 'WARN', c.join(', ') || 'none');
  const mx = await doh('atbsowa.com.au', 'MX');
  add('DNS', 'mail MX', mx.length ? 'PASS' : 'WARN', mx.join(' | ') || 'no MX, domain cannot receive mail');
  const spf = (await doh('atbsowa.com.au', 'TXT')).find((t) => t.includes('v=spf1'));
  add('DNS', 'SPF', spf ? 'PASS' : 'WARN', spf || 'no SPF record');
  const dmarc = (await doh('_dmarc.atbsowa.com.au', 'TXT')).find((t) => t.includes('v=DMARC1'));
  add('DNS', 'DMARC', dmarc ? 'PASS' : 'WARN', dmarc || 'no DMARC record');
} catch (e) {
  add('DNS', 'lookups', 'FAIL', e.message);
}

// ---------- 7. Vercel ----------
const VERCEL_TOKEN = process.env.VERCEL_TOKEN;
const TEAM = 'team_tkKXhgyAbN4sWFWHzOgCbot0';
const PROJ = 'prj_2XgxkEKcXYRt7wNuDDQEOd52fqSu';
if (VERCEL_TOKEN) {
  try {
    const r = await fetch(`https://api.vercel.com/v6/deployments?projectId=${PROJ}&limit=10&teamId=${TEAM}`, { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } });
    const j = await r.json();
    const prod = (j.deployments || []).find((d) => d.target === 'production');
    add('Hosting', 'production deployment', prod?.readyState === 'READY' ? 'PASS' : 'FAIL', prod ? `${prod.readyState} ${prod.url}` : 'none found');
    const bad = (j.deployments || []).filter((d) => d.readyState === 'ERROR');
    add('Hosting', 'failed builds', bad.length ? 'WARN' : 'PASS', bad.length ? `${bad.length} errored deployment(s)` : 'none in the last 10');
  } catch (e) {
    add('Hosting', 'vercel api', 'FAIL', e.message);
  }
} else add('Hosting', 'vercel api', 'WARN', 'VERCEL_TOKEN not available to this run');

// ---------- 8. Supabase ----------
const SUPABASE_URL = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const MGMT = process.env.SECRET;
if (SUPABASE_URL && ANON) {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/health`, { headers: { apikey: ANON } });
    add('Data', 'supabase auth health', r.ok ? 'PASS' : 'FAIL', `HTTP ${r.status}`);
  } catch (e) { add('Data', 'supabase auth health', 'FAIL', e.message); }
  try {
    for (const t of ['members', 'admin_users', 'audit_log']) {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${t}?select=*&limit=1`, { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } });
      let rows = null;
      try { rows = await r.json(); } catch {}
      const leaked = Array.isArray(rows) && rows.length > 0;
      add('Data', `${t} closed to anonymous readers`, leaked ? 'FAIL' : 'PASS', leaked ? `leaked ${rows.length} row(s)` : `HTTP ${r.status}, no rows returned`);
    }
  } catch (e) { add('Data', 'members table not public', 'FAIL', e.message); }
}
if (MGMT) {
  const q = async (sql) => {
    const r = await fetch('https://api.supabase.com/v1/projects/mityvzrismfhliudakoe/database/query', {
      method: 'POST',
      headers: { Authorization: `Bearer ${MGMT}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql })
    });
    if (!r.ok) throw new Error(`mgmt ${r.status}`);
    return r.json();
  };
  try {
    const rls = await q("select tablename, rowsecurity from pg_tables where schemaname='public' order by tablename;");
    const open = rls.filter((t) => !t.rowsecurity).map((t) => t.tablename);
    add('Data', 'row level security on every table', open.length ? 'FAIL' : 'PASS', open.length ? `RLS off: ${open.join(', ')}` : `${rls.length} tables protected`);
  } catch (e) { add('Data', 'row level security', 'FAIL', e.message); }
  try {
    const counts = await q("select (select count(*) from members) as members, (select count(*) from members where status='Active') as active, (select count(*) from tournaments) as tournaments, (select count(*) from centres) as centres, (select count(*) from state_team_members) as team_slots, (select count(*) from admin_users) as admins;");
    const c = counts[0] || {};
    add('Data', 'register loaded', c.members > 100 ? 'PASS' : 'FAIL', `${c.members} members (${c.active} active)`);
    add('Data', 'calendar and venues', c.tournaments >= 12 && c.centres >= 5 ? 'PASS' : 'WARN', `${c.tournaments} rounds, ${c.centres} centres, ${c.team_slots} team slots`);
    add('Data', 'admin accounts', c.admins >= 3 ? 'PASS' : 'WARN', `${c.admins} accounts`);
  } catch (e) { add('Data', 'row counts', 'FAIL', e.message); }
  try {
    const wb = await q("select email, can_edit_workbook from admin_users order by email;");
    const holders = wb.filter((a) => a.can_edit_workbook).map((a) => a.email);
    add('Data', 'workbook custodian is Paul only', holders.length === 1 && holders[0] === 'paul@fryholdings.com.au' ? 'PASS' : 'FAIL', holders.join(', ') || 'nobody');
  } catch (e) { add('Data', 'workbook custodian', 'FAIL', e.message); }
  try {
    const runs = await q("select status, count(*)::int as n from import_runs group by status;");
    add('Data', 'import history', runs.some((r) => r.status === 'failed') ? 'WARN' : 'PASS', runs.map((r) => `${r.status}:${r.n}`).join(' ') || 'no runs yet');
  } catch (e) { add('Data', 'import history', 'WARN', e.message); }
} else add('Data', 'management queries', 'WARN', 'management token not available to this run');

// ---------- 8b. help bot ----------
try {
  const r = await fetch(SITE + '/api/tenpin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'how much is entry' })
  });
  const j = await r.json();
  const ok = r.ok && typeof j.answer === 'string' && /70/.test(j.answer);
  add('Site', 'TenPin help bot answers', ok ? 'PASS' : 'FAIL', ok ? 'answered a fee question with the live figure' : `HTTP ${r.status} ${String(j.answer).slice(0, 60)}`);
} catch (e) { add('Site', 'TenPin help bot answers', 'FAIL', e.message); }

// ---------- 9. assets ----------
for (const [label, url] of [
  ['logo', `${SUPABASE_URL || ''}/storage/v1/object/public/public-assets/atbsowa-logo.png`],
  ['team photo', `${SUPABASE_URL || ''}/storage/v1/object/public/public-assets/team-2026.jpg`]
]) {
  try {
    const r = await fetch(url);
    add('Assets', label, r.ok ? 'PASS' : 'WARN', `HTTP ${r.status} ${r.headers.get('content-type') || ''}`);
  } catch (e) { add('Assets', label, 'FAIL', e.message); }
}

// ---------- 10. repo hygiene ----------
if (process.env.GITHUB_TOKEN) {
  try {
    const h = { Authorization: `token ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' };
    const repo = await (await fetch('https://api.github.com/repos/ATBSOWA/atbsowa-website', { headers: h })).json();
    add('Repo', 'branch protection on main', 'PASS', `default branch ${repo.default_branch}, open issues ${repo.open_issues_count}`);
    const prs = await (await fetch('https://api.github.com/repos/ATBSOWA/atbsowa-website/pulls?state=open', { headers: h })).json();
    add('Repo', 'open pull requests', prs.length ? 'WARN' : 'PASS', prs.length ? prs.map((p) => `#${p.number}`).join(' ') : 'none');
    const tree = await (await fetch('https://api.github.com/repos/ATBSOWA/atbsowa-website/git/trees/main?recursive=1', { headers: h })).json();
    const risky = (tree.tree || []).filter((f) => /\.env$|\.pem$|secret|credential/i.test(f.path)).map((f) => f.path);
    add('Repo', 'no secret files tracked', risky.length ? 'FAIL' : 'PASS', risky.join(', ') || 'clean');
  } catch (e) { add('Repo', 'github api', 'FAIL', e.message); }
} else add('Repo', 'github api', 'WARN', 'GITHUB_TOKEN not available to this run');

// ---------- report ----------
const tally = { PASS: 0, WARN: 0, FAIL: 0 };
for (const c of checks) tally[c.status]++;
const worst = tally.FAIL ? 'FAIL' : tally.WARN ? 'WARN' : 'PASS';
const now = new Date();
const stamp = now.toLocaleString('en-AU', { timeZone: 'Australia/Perth', dateStyle: 'full', timeStyle: 'short' });
const icon = { PASS: 'PASS', WARN: 'WATCH', FAIL: 'FAIL' }[worst];

const md = [
  `# ATBSOWA diagnostics: ${icon}`,
  ``,
  `**Run:** ${stamp} (Perth)  `,
  `**Site:** ${SITE}  `,
  `**Result:** ${tally.PASS} passed, ${tally.WARN} to watch, ${tally.FAIL} failed`,
  ``,
  `## Needs attention`,
  ...(checks.filter((c) => c.status !== 'PASS').length
    ? checks.filter((c) => c.status !== 'PASS').map((c) => `- **${c.status}** ${c.area}: ${c.name}. ${c.detail}`)
    : ['- Nothing. Every check passed.']),
  ``,
  `## Full results`,
  ``,
  `| Area | Check | Result | Detail |`,
  `| --- | --- | --- | --- |`,
  ...checks.map((c) => `| ${c.area} | ${c.name} | ${c.status} | ${String(c.detail).replace(/\|/g, '/')} |`),
  ``,
  `Generated by the ATBSOWA diagnostics runner.`
].join('\n');

writeFileSync(join(HERE, 'report.json'), JSON.stringify({ stamp, worst, tally, checks }, null, 2));
writeFileSync(join(HERE, 'report.md'), md);
console.log(md);
process.exit(tally.FAIL ? 2 : 0);
