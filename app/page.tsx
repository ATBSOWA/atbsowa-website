import { dataClient } from '@/lib/supabase/data';
import TenPinChat from '@/components/TenPinChat';

export const dynamic = 'force-dynamic';

const ASSET = process.env.NEXT_PUBLIC_ASSET_BASE || '';
const LOGO = ASSET + '/atbsowa-logo.png';
const HERO = ASSET + '/team-2026.jpg';
const SECRETARY = 'wasecretary.atbso@gmail.com';

function monthShort(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-AU', { month: 'short' });
}
function dayNum(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-AU', { day: '2-digit' });
}
function longDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}
function feeLabel(t: any) {
  if (t.entry_fee_cents != null) return '$' + (t.entry_fee_cents / 100).toFixed(2) + ' per person';
  return t.fee_note || 'Fee to be confirmed';
}
function tagFor(t: any) {
  if (t.format === 'masters') return 'Masters fee TBC';
  if (t.fee_note && t.entry_fee_cents == null) return 'Fee TBC';
  if (t.format === 'national') return 'National';
  if (t.format === 'rolloff') return t.venue_note || null;
  if (t.venue_note) return t.venue_note;
  return null;
}

export default async function Home() {
  const db = dataClient();
  const [{ data: season }, { data: tournaments }, { data: centres }, { data: committee }, { data: teams }] =
    await Promise.all([
      db.from('seasons').select('*').eq('is_active', true).limit(1).maybeSingle(),
      db.from('tournaments').select('*, centres(name)').order('held_on'),
      db.from('centres').select('*').order('sort_order'),
      db.from('committee_members').select('*').order('sort_order'),
      db.from('state_team_members').select('*').order('sort_order')
    ]);

  const list = tournaments ?? [];
  const rounds = list.filter((t: any) => /^T\d+$/.test(t.code));
  const today = new Date().toISOString().slice(0, 10);
  const next = list.find((t: any) => t.held_on >= today && /^T\d+$/.test(t.code)) || rounds[0];
  const nationals = list.find((t: any) => t.format === 'national');

  const office = (committee ?? []).filter((c: any) => !c.is_committee);
  const general = (committee ?? []).filter((c: any) => c.is_committee);

  const teamNames = Array.from(new Set((teams ?? []).map((t: any) => t.team)));

  return (
    <>
      <header className="site">
        <div className="wrap nav">
          <img src={LOGO} alt="ATBSOWA" />
          <div className="links">
            <a href="#calendar">Calendar</a>
            <a href="#venues">Venues</a>
            <a href="#committee">Committee</a>
            <a href="#teams">State teams</a>
            <a href="#contact">Contact</a>
          </div>
          <a className="cta" href={`mailto:${SECRETARY}?subject=ATBSOWA%20membership`}>
            Join ATBSOWA
          </a>
        </div>
      </header>

      <section className="hero">
        <div className="left">
          <div className="wrap" style={{ paddingRight: 0 }}>
            <div className="eyebrow">{season?.label ?? '2027'} season &middot; calendar set</div>
            <h1>
              Twelve Sundays.
              <br />
              Five centres. <mark>One association.</mark>
            </h1>
            <p>
              The {season?.label ?? '2027'} calendar is set. Singles, doubles, trios, the Masters, state roll-offs
              and the National Challenge in Melbourne. Check-in is 8:30am at every round and entry is $70.00,
              booked round by round.
            </p>
            <div className="row">
              <a className="btn p" href="#calendar">
                See the {season?.label ?? '2027'} calendar
              </a>
              <a className="btn s" href={`mailto:${SECRETARY}?subject=ATBSOWA%20membership`}>
                Join ATBSOWA
              </a>
            </div>
          </div>
        </div>
        <div className="right">
          <img src={HERO} alt="ATBSOWA members at a tournament" />
          {next && (
            <div className="badge">
              <div className="n">{longDate(next.held_on).replace(/^\w+, /, '').replace(/ \d{4}$/, '')}</div>
              <div className="t">First round of {season?.label ?? '2027'}</div>
            </div>
          )}
        </div>
      </section>

      <section className="stats">
        <div className="wrap">
          <div className="stat">
            <div className="n">{rounds.length}</div>
            <div className="l">Rounds in {season?.label ?? '2027'}</div>
          </div>
          <div className="stat">
            <div className="n">{(centres ?? []).length}</div>
            <div className="l">Bowling centres</div>
          </div>
          <div className="stat">
            <div className="n">2</div>
            <div className="l">Day state roll-offs</div>
          </div>
          <div className="stat">
            <div className="n">
              {nationals ? dayNum(nationals.held_on) + ' ' + monthShort(nationals.held_on) : '21 Aug'}
            </div>
            <div className="l">Nationals, Melbourne</div>
          </div>
        </div>
      </section>

      {next && (
        <section className="next">
          <div className="wrap grid">
            <div className="card-e">
              <span className="chip">{next.code}</span>
              <h3>{next.name}</h3>
              <div className="sub">{longDate(next.held_on)}</div>
              <div className="meta">
                <div>
                  <b>Venue</b> {next.centres?.name ?? next.venue_note ?? 'To be confirmed'}
                </div>
                <div>
                  <b>Format</b> {next.format.charAt(0).toUpperCase() + next.format.slice(1)}
                </div>
                <div>
                  <b>Check-in</b> 8:30am
                </div>
                <div>
                  <b>Entry</b> {feeLabel(next)}
                </div>
                {next.code === 'T1' && (
                  <div>
                    <b>Also</b> Annual general meeting
                  </div>
                )}
              </div>
              <a className="btn p" href={`mailto:${SECRETARY}?subject=${encodeURIComponent('Entry: ' + next.code + ' ' + next.name)}`}>
                Register interest
              </a>
            </div>
            <div className="body">
              <h2>Every date, sorted before the season starts.</h2>
              <p>
                No more hunting through newsletters for the next tournament. The full {season?.label ?? '2027'}{' '}
                calendar lives on the site, with venue details and entry information as each round opens.
              </p>
              <ul className="list">
                <li>
                  <span>01</span> Check the calendar for your round
                </li>
                <li>
                  <span>02</span> Enter through the secretary or online when entries open
                </li>
                <li>
                  <span>03</span> Turn up, check in and bowl
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className="cal" id="calendar">
        <div className="wrap">
          <div className="head">
            <div>
              <div className="k">Season {season?.label ?? '2027'}</div>
              <h2>The full calendar</h2>
              <p className="cnote">
                Check-in 8:30am at every round &middot; $70.00 per person for monthly rounds &middot; Masters and
                Trios fees to be confirmed &middot; each round is entered separately
              </p>
            </div>
            <a href={`mailto:${SECRETARY}?subject=ATBSOWA%20calendar`}>Ask for the PDF &rarr;</a>
          </div>
          <div className="cgrid">
            {list.map((t: any) => {
              const tag = tagFor(t);
              const tbc = !t.centre_id || t.format === 'national';
              return (
                <div className={'crow' + (tbc ? ' tbc' : '')} key={t.id}>
                  <div className="dt">
                    <div className="m">{monthShort(t.held_on)}</div>
                    <div className="d">{dayNum(t.held_on)}</div>
                  </div>
                  <div>
                    <div className="nm">
                      {/^T\d+$/.test(t.code) || t.code === 'NC' ? t.code + ' · ' : ''}
                      {t.name}
                    </div>
                    <div className="vn">
                      {t.centres?.name ?? t.venue_note ?? 'Venue TBC'}
                      {t.format === 'national' ? ' · to 2 Sep' : ''}
                      {t.format === 'rolloff' && t.venue_note ? ' · ' + t.venue_note : ''}
                    </div>
                    {tag && t.format !== 'rolloff' && <span className="tag">{tag}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="feat">
        <div className="wrap fgrid">
          <div className="f">
            <div className="dot">M</div>
            <h4>Membership that does something</h4>
            <p>
              The members area is being built now: renew, update your details, and see your own tournament history
              and averages in one place.
            </p>
          </div>
          <div className="f">
            <div className="dot">T</div>
            <h4>Entries without the paperwork</h4>
            <p>
              Online entry for each round is coming with the members area. Until then, entries go through the
              secretary and results are published after each tournament.
            </p>
          </div>
          <div className="f">
            <div className="dot">R</div>
            <h4>The record book</h4>
            <p>
              Bowler of the Year, high game and series records, and rolling averages. The association&apos;s history
              is being moved across season by season.
            </p>
          </div>
        </div>
      </section>

      <section className="venues" id="venues">
        <div className="wrap">
          <div className="head">
            <div className="k">Five centres</div>
            <h2>Where we bowl</h2>
            <p className="sub">Every {season?.label ?? '2027'} round is played at one of these centres. Check-in is 8:30am.</p>
          </div>
          {(centres ?? []).map((c: any) => (
            <div className="vrow" key={c.id}>
              <div className="vn2">{c.name}</div>
              <div className="ad">
                {c.address_line}
                {c.suburb ? ', ' + c.suburb : ''} {c.postcode ? 'WA ' + c.postcode : ''}
              </div>
              <div className="ph">
                <small>Centre phone</small>
                {c.phone}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="commit" id="committee">
        <div className="wrap">
          <div className="head">
            <div className="k">Your committee</div>
            <h2>Who runs the association</h2>
            <p className="sub">
              ATBSOWA is run by its members. These are the people to contact about anything to do with the
              association.
            </p>
          </div>
          <div className="cgrid2">
            {office.map((m: any) => (
              <div className="ccard" key={m.id}>
                <div className="role">{m.role}</div>
                <div className="nm2">{m.name}</div>
                <div className="em">
                  <a href={`mailto:${m.email}`}>{m.email}</a>
                </div>
              </div>
            ))}
          </div>
          {general.length > 0 && (
            <div className="cstrip">
              <div className="k2">Committee</div>
              <div className="who">
                {general.map((m: any, i: number) => (
                  <span key={m.id}>
                    {m.name}
                    {i < general.length - 1 ? ' · ' : ''}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {teamNames.length > 0 && (
        <section className="teams" id="teams">
          <div className="wrap">
            <div className="head">
              <div className="k">National Challenge {(teams ?? [])[0]?.season_label ?? '2026'}</div>
              <h2>Our state teams</h2>
              <p className="sub">
                The WA bowlers who represented the association at the {(teams ?? [])[0]?.season_label ?? '2026'}{' '}
                National Challenge, across all five divisions.
              </p>
            </div>
            <div className="tgrid">
              {teamNames.map((team) => {
                const players = (teams ?? []).filter((t: any) => t.team === team);
                const wide = players.length > 6;
                const mrep = players[0]?.masters_rep;
                return (
                  <div className={'tcard' + (wide ? ' wide' : '')} key={team}>
                    <div className="tl">{team}</div>
                    <div className="plist">
                      {players.map((p: any) => (
                        <div className="pl" key={p.id}>
                          <b>{p.member_name}</b>
                          {p.is_captain && <span className="cap">C</span>}
                          {p.is_draft && <span className="dft">draft</span>}
                        </div>
                      ))}
                    </div>
                    {mrep && (
                      <div className="mrep">
                        <b>Masters rep{mrep.includes(' and ') ? 's' : ''}</b> {mrep}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="band" id="contact">
        <div className="wrap in">
          <div>
            <h2>Bowling with us starts with one email.</h2>
            <p>
              Membership is open to senior and junior bowlers, and every round is entered separately. Get in touch
              and the secretary will send you the current entry form and membership details.
            </p>
          </div>
          <a className="btn" href={`mailto:${SECRETARY}?subject=ATBSOWA%20membership%20enquiry`}>
            Email the secretary
          </a>
        </div>
      </section>

      <footer className="site">
        <div className="wrap">
          <div className="fg">
            <div>
              <img src={LOGO} alt="ATBSOWA" />
              <p>
                Australian Tenpin Bowling Seniors Organisation of Western Australia (Inc). Tournaments for senior
                and junior members across the Perth metropolitan area.
              </p>
            </div>
            <div>
              <h5>Season</h5>
              <ul>
                <li>
                  <a href="#calendar">2027 calendar</a>
                </li>
                <li>
                  <a href="#venues">Venues</a>
                </li>
                <li>
                  <a href="#teams">State teams</a>
                </li>
              </ul>
            </div>
            <div>
              <h5>Association</h5>
              <ul>
                <li>
                  <a href="#committee">Committee</a>
                </li>
                <li>
                  <a href={`mailto:${SECRETARY}`}>Secretary</a>
                </li>
                <li>
                  <a href="https://www.facebook.com/ATBSOWA/" target="_blank" rel="noreferrer">
                    Facebook
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h5>Contact</h5>
              <ul>
                <li>{SECRETARY}</li>
                <li>Perth, Western Australia</li>
              </ul>
            </div>
          </div>
          <div className="bot">
            <div>© {new Date().getFullYear()} ATBSOWA (Inc). All rights reserved.</div>
            <div>
              <a href="/admin/login">Committee login</a>
            </div>
          </div>
        </div>
      </footer>
      <TenPinChat />
    </>
  );
}
