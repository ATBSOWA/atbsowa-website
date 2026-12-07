import { NextResponse } from 'next/server';
import { dataClient } from '@/lib/supabase/data';

export const dynamic = 'force-dynamic';

const SECRETARY = 'wasecretary.atbso@gmail.com';
const SITE = 'https://atbsowa.com.au';

type Round = {
  code: string | null;
  name: string;
  held_on: string;
  venue_note: string | null;
  format: string;
  check_in_time: string | null;
  entry_fee_cents: number | null;
  fee_note: string | null;
  centres: { name: string; address_line: string; suburb: string; postcode: string; phone: string | null } | null;
};
type Centre = { name: string; address_line: string; suburb: string; postcode: string; phone: string | null };
type Person = { role: string; name: string; email: string | null; is_committee: boolean };

let cache: { at: number; rounds: Round[]; centres: Centre[]; people: Person[]; season: any } | null = null;

async function load() {
  if (cache && Date.now() - cache.at < 5 * 60 * 1000) return cache;
  const db = dataClient();
  const [rounds, centres, people, season] = await Promise.all([
    db.from('tournaments').select('code,name,held_on,venue_note,format,check_in_time,entry_fee_cents,fee_note,centres(name,address_line,suburb,postcode,phone)').order('held_on'),
    db.from('centres').select('name,address_line,suburb,postcode,phone').order('sort_order'),
    db.from('committee_members').select('role,name,email,is_committee').order('sort_order'),
    db.from('seasons').select('label,national_challenge_on').eq('is_active', true).maybeSingle()
  ]);
  cache = {
    at: Date.now(),
    rounds: (rounds.data || []) as any,
    centres: (centres.data || []) as any,
    people: (people.data || []) as any,
    season: season.data
  };
  return cache;
}

const norm = (s: string) => ' ' + s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const has = (q: string, ...words: string[]) => words.some((w) => q.includes(' ' + w + ' ') || q.includes(' ' + w));
const money = (c: number | null) => (c == null ? 'to be confirmed' : '$' + (c / 100).toFixed(2));
const dmy = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const clock = (t: string | null) => {
  const m = (t || '08:30').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return t || '8:30am';
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]}${h < 12 ? 'am' : 'pm'}`;
};

function roundLine(t: Round) {
  const venue = t.centres ? `${t.centres.name} (${t.centres.suburb})` : t.venue_note || 'venue to be confirmed';
  const code = t.code && /^T\d+$/.test(t.code) ? t.code + ': ' : '';
  return `${code}${t.name} on ${dmy(t.held_on)} at ${venue}`;
}

function roundDetail(t: Round) {
  const out = [`${t.code && /^T\d+$/.test(t.code) ? t.code + ' · ' : ''}${t.name}`, dmy(t.held_on)];
  if (t.centres) out.push(`Venue: ${t.centres.name}, ${t.centres.address_line}, ${t.centres.suburb} WA ${t.centres.postcode}${t.centres.phone ? ' · ' + t.centres.phone : ''}`);
  else out.push(`Venue: ${t.venue_note || 'to be confirmed'}`);
  out.push(`Check-in: ${clock(t.check_in_time)}`);
  out.push(`Entry: ${money(t.entry_fee_cents)} per person${t.fee_note ? ' · ' + t.fee_note : ''}`);
  if (t.format === 'national') out.push('This is the National Challenge, not a regular monthly round.');
  out.push('Each round is entered separately. Entry goes through the secretary until online entry opens.');
  return out.join('\n');
}

function findRound(q: string, rounds: Round[]): Round | null {
  const code = q.match(/\bt\s?(\d{1,2})\b/);
  if (code) {
    const want = 'T' + Number(code[1]);
    const hit = rounds.find((r) => r.code === want);
    if (hit) return hit;
  }
  if (q.includes('national') || q.includes(' challenge ')) {
    const hit = rounds.find((r) => r.format === 'national');
    if (hit) return hit;
  }
  const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const monthIdx = months.findIndex((m) => q.includes(m));
  if (monthIdx >= 0) {
    const hit = rounds.find((r) => new Date(r.held_on + 'T00:00:00').getMonth() === monthIdx);
    if (hit) return hit;
  }
  const names: [string, string][] = [
    ['masters', 'masters'], ['trios', 'trios'], ['doubles', 'doubles'], ['singles', 'singles'],
    ['champ', 'championship'], ['roll off', 'roll-off'], ['rolloff', 'roll-off'], ['state', 'roll-off']
  ];
  for (const [needle, target] of names) {
    if (q.includes(needle)) {
      const hit = rounds.find((r) => r.name.toLowerCase().includes(target));
      if (hit) return hit;
    }
  }
  return null;
}

function answer(raw: string, data: { rounds: Round[]; centres: Centre[]; people: Person[]; season: any }): string {
  const q = norm(raw);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = data.rounds.filter((r) => r.held_on >= today);
  const season = data.season?.label ?? '2027';

  const round = findRound(q, data.rounds);
  if (round) return roundDetail(round);

  if (has(q, 'venue', 'venues', 'where', 'address', 'centre', 'center', 'alley', 'phone', 'location')) {
    const centre = data.centres.find((c) => q.includes(c.name.toLowerCase()));
    if (centre) {
      const there = data.rounds.filter((r) => r.centres?.name === centre.name).map((r) => `${r.code || ''} ${r.name} ${new Date(r.held_on + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}`.trim());
      return `${centre.name}: ${centre.address_line}, ${centre.suburb} WA ${centre.postcode}${centre.phone ? '\nPhone ' + centre.phone : ''}${there.length ? '\nRounds there: ' + there.join('; ') : ''}`;
    }
    return ['We bowl at five centres:', ...data.centres.map((c) => `· ${c.name}: ${c.address_line}, ${c.suburb} WA ${c.postcode}${c.phone ? ' · ' + c.phone : ''}`), `Full venue list: ${SITE}/#venues`].join('\n');
  }

  if (has(q, 'fee', 'fees', 'cost', 'price', 'much', 'pay', 'payment', 'entry', 'entries', 'register', 'registration', 'enter', 'sign up')) {
    return [
      `Entry is $70.00 per person for every monthly round of the ${season} season, including the T6 Championships.`,
      'The Masters on 7 March is charged extra, and that amount is still to be confirmed. The Trios in September is also to be confirmed.',
      'Each tournament is entered separately, round by round, not as a season pass.',
      `To enter, email the secretary at ${SECRETARY}.`
    ].join('\n');
  }

  if (has(q, 'checkin', 'check', 'time', 'start', 'starts', 'when') && (q.includes('check') || q.includes('start'))) {
    return 'Check-in is 8:30am at every round. Arrive a little earlier if you are collecting a lane draw or paying on the day.';
  }

  if (has(q, 'membership', 'member', 'join', 'joining', 'renew', 'renewal', 'subscription', 'fees')) {
    return [
      'Membership is open to senior and junior bowlers, and every round is entered separately on top of membership.',
      'The annual membership fee is being set now and will be published with the members area, which is being built.',
      `To join or renew in the meantime, email the secretary at ${SECRETARY}.`
    ].join('\n');
  }

  if (has(q, 'committee', 'president', 'chair', 'chairperson', 'secretary', 'treasurer', 'director', 'contact', 'email', 'who', 'phone', 'run', 'runs')) {
    const wanted = data.people.filter((p) => q.includes(p.role.split('_')[0]) || q.includes(p.role.replace(/_/g, ' ')));
    const ordered = [...wanted, ...data.people.filter((p) => !wanted.includes(p))];
    const lines = ordered.map((p) => `· ${p.role.replace(/_/g, ' ')}: ${p.name}${p.email ? ' · ' + p.email : ''}`);
    const head = wanted.length === 1 ? `${wanted[0].name} is the ${wanted[0].role.replace(/_/g, ' ')}${wanted[0].email ? ', ' + wanted[0].email : ''}.` : 'The committee running the association:';
    return [head, ...(wanted.length === 1 ? ['The rest of the committee:'] : []), ...lines, `Full list: ${SITE}/#committee`].join('\n');
  }

  if (has(q, 'team', 'teams', 'state', 'national', 'challenge', 'represent', 'rep')) {
    return [
      `The state teams section shows the WA bowlers who represented the association at the ${season} National Challenge, across Open men, Open ladies, Classic, Restricted men and Restricted ladies.`,
      `See it here: ${SITE}/#teams`
    ].join('\n');
  }

  if (has(q, 'handicap', 'average', 'averages', 'hcp', 'boty', 'points', 'bowler of the year')) {
    return [
      'Handicap is worked out per game at 90% of a base: 230 for Open classified bowlers and 200 for everyone else in tournament play.',
      'High game and series records and Bowler of the Year use 90% of 250. Challenge roll-offs use 90% of 200. The Masters is scratch for Open and Classic, with 90% of 200 for Restricted and 90% of 230 for the under-45s.',
      'Averages are a rolling 12 month figure from your pinfall and games, and they update after each tournament.'
    ].join('\n');
  }

  if (has(q, 'result', 'results', 'score', 'scores', 'standings', 'draw', 'lane')) {
    return 'Results and lane draws are published after each round. Until results entry opens on the site, ask the tournament director for the latest standings.';
  }

  if (has(q, 'calendar', 'schedule', 'season', 'rounds', 'fixture', 'fixtures', 'next', 'coming', 'upcoming', 'dates', 'date')) {
    const next = upcoming.slice(0, 3).map(roundLine);
    return [`The ${season} season has ${data.rounds.length} dates.`, ...(next.length ? ['Next up:', ...next.map((l) => '· ' + l)] : []), `Full calendar: ${SITE}/#calendar`].join('\n');
  }

  if (has(q, 'junior', 'juniors', 'senior', 'age', 'eligible', 'eligibility', 'old', '45')) {
    return 'The association runs senior and junior tenpin bowling in WA, and membership is open to both. If you are unsure which division fits you, ask the secretary before entering.';
  }

  if (has(q, 'sponsor', 'sponsors', 'polyaire', 'raffle', 'ball')) {
    return 'Sponsorship and raffle support help keep entry costs down. Ask the secretary if you or your business would like to sponsor a round.';
  }

  return [
    'I can help with the season calendar, venues, entry fees, check-in times, membership, the committee and the state teams.',
    'Try asking "when is the next round", "how much is entry", "where is the Joondalup round" or "who is the secretary".',
    `If I cannot answer it, the secretary is at ${SECRETARY}.`
  ].join('\n');
}

const hits = new Map<string, number[]>();
function rateLimited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  if (list.length >= 80) return true;
  list.push(now);
  hits.set(ip, list);
  return false;
}

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (rateLimited(ip)) return NextResponse.json({ answer: 'Too many questions from this connection. Try again in a little while.' }, { status: 429 });
  let question = '';
  try {
    const body = await req.json();
    question = String(body?.question || '').slice(0, 400);
  } catch {
    return NextResponse.json({ answer: 'Ask me a question about the season.' }, { status: 400 });
  }
  if (!question.trim()) return NextResponse.json({ answer: 'Ask me a question about the season.' }, { status: 400 });
  try {
    const data = await load();
    return NextResponse.json({ answer: answer(question, data) });
  } catch {
    return NextResponse.json({ answer: `I could not reach the calendar just now. The secretary can help: ${SECRETARY}` }, { status: 200 });
  }
}
