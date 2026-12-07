# ATBSOWA workbook data model

Status: planning specification. Nothing here is built.
Source: `BowlingspreadsheetforATBSOMaster.xlsm` (2 MB, macro-enabled), supplied by Ryan Birkett 7 December 2026.
Purpose: define the database tables and calculation rules that reproduce the committee's current Excel process on the website.

The calculations below are the ones in use today and are to be ported as-is, including the differing handicap bases. Paul Bell is the custodian of the source workbook and of these calculations; only Paul may change them.

## 1. What the workbook contains

24 sheets, 42 VBA modules (roughly 600 KB of code). It is a desktop tournament application, not a spreadsheet of formulas.

| Sheet | Role | Target |
|---|---|---|
| Bowler details | Master member register, one row per bowler, six-digit ID in column A | `members` |
| Exclusions | Lane draw separation rules between two named bowlers | `lane_exclusions` |
| Rolling Average Calc | Per-event pinfall and games, rolling average per bowler | `event_summaries`, `rolling_averages` |
| National Average | Season totals, national average, 2027 roll-off event counts | `national_averages` |
| BOTY | Bowler of the Year roster, per-event points, leaderboards | `boty_points`, `boty_standings` |
| HS_HG | Personal bests and division records (high game, high series, scratch and handicap) | `high_scores` |
| Stats Dashboard | Lane pair and end-pair allocation fairness per bowler | `lane_stats` |
| Tournament All | Entries for the current tournament: participation, squad, division | `tournament_entries` |
| Lane Draw | Generated draw: lane pair per block, handicap, team ID | `lane_draws`, `lane_draw_entries` |
| Tournament Results | Current tournament score sheet and results grid | `scores`, `results` |
| T1 to T11 | One sheet per event of the season, six-game blocks by division | `scores` |
| Challenge Entries | National Challenge roll-off entries, status Y (competing) or P (pacer) | `challenge_entries` |
| Challenge Roll-Offs | Two-day, fourteen-game roll-off results by division | `challenge_rolloff_results` |
| National Average (hidden) | National comparison | `national_averages` |
| Lane_Stats_Data (very hidden) | Append-only log of every bowler's lane pairs per block | `lane_stats` |
| Locked_Draw_Backup (very hidden) | Snapshot of a locked draw | `lane_draw_locks` |

## 2. Reference data

Divisions appear in several vocabularies and the site must hold all of them:

- **Category** (entry class): `OPEN`, `RESTRICTED`, `JUNIOR`.
- **Tournament division** (as drawn on the score sheet): Open Division, Graded Men, Graded Ladies, Junior Division.
- **Masters division**: `OM`, `OF`, `CM`, `CF`, `RM`, `RF`, `UM`, `UF`.
- **BOTY division**: Senior Men, Senior Ladies, Junior.

## 3. Tables

Column lists are the ones observed in the workbook. Types are Postgres. Every table carries `id uuid primary key default gen_random_uuid()`, `created_at`, `updated_at`, and where relevant `season_id`.

### members (from Bowler details)

| Column | Type | Notes |
|---|---|---|
| member_no | integer unique | Six-digit unique identifier, generated on add, column A in Excel |
| status | text | Active / Inactive |
| member_type | text | Full, and any other types the committee uses |
| category | text | OPEN / RESTRICTED / JUNIOR. One classification per bowler, enforced |
| gender | char(1) | M / F |
| first_name, surname | text | |
| preferred_name | text | Short form used on score sheets ("Paul B", "George A") |
| birth_day, birth_month, birth_year | int | Stored as parts in Excel; store a `date_of_birth` in Postgres and derive these |
| mobile, email | text | |
| starting_average | int | Fallback average before a bowler has enough games |
| auth_user_id | uuid | Links to Supabase Auth when the member area exists |

Derived, not stored: age today, and the "turning 45" watchlist.

### seasons

`label` (e.g. 2027), `starts_on`, `ends_on`, `is_active`, `national_challenge_date` (the workbook holds 2027-08-21), plus `boty_hcp_base` (250) and `boty_hcp_rate` (0.9).

### tournaments

`season_id`, `tournament_no` (1 to 12), `code` (T1 to T12), `name`, `held_on`, `centre_id`, `format` (singles, doubles, trios, quads, teams, masters), `oil_pattern`, `squads` (1 or 2), `check_in_time` (08:30), `entry_fee_cents` (7000), `status` (draft, drawn, locked, scored, finalised, archived).

### tournament_divisions

Per tournament, per division: `division` (Open Division, Graded Men, Graded Ladies, Junior Division), `hcp_base` (230 or 200 in tournament play), `hcp_rate` (0.9). This is the `M8`/`N8`/`O8` banner on the score sheet and it must be data, not a constant.

### tournament_entries (from Tournament All)

`tournament_id`, `member_no`, `participation` (`Y` entered, `R` reserve), `squad` (`A`, `B`, or blank), `division`, `singles_option`, `team_id`, `re_entry_of` (nullable, for re-entry clones). Unique on (`tournament_id`, `member_no`).

### scores

`tournament_id`, `member_no`, `division`, `squad`, `block` (1 or 2), `game_no` (1 to 6), `pinfall`. Null or absent means not bowled; the workbook distinguishes a vacancy from a zero.

### results (derived per tournament, per bowler)

`tournament_id`, `member_no`, `division`, `games_bowled`, `pinfall`, `day_average`, `scratch_rank`, `handicap_per_game`, `handicap_pinfall`, `hcp_scratch_rank`.

### rolling_averages (from Rolling Average Calc)

`member_no`, `event_id`, `pinfall`, `games`. The average itself is computed on read over a rolling window, not stored, so re-entering a score never leaves a stale figure behind.

### national_averages (from National Average)

`season_id`, `member_no`, `entering_average`, `rolloff_events`, `events_bowled`, `pinfall`, `games`, `national_average`.

### boty_points and boty_standings

`season_id`, `member_no`, `tournament_id`, `division`, `games`, `entering_average`, `scratch`, `handicap_total`, `points`. Standings are a view: total points per division, ranked.

### high_scores (from HS_HG)

`season_id`, `member_no`, `division`, `best_game_scratch`, `best_game_hcp`, `best_series_scratch`, `best_series_hcp`, plus the division record holders shown on the records panel.

### lane_exclusions (from Exclusions)

`bowler_a_no`, `bowler_b_no`, `rule` (`Same Pair Only`, `Same Pair & Adjacent Pairs`), `notes`.

### lane_draws and lane_draw_entries

`lane_draws`: `tournament_id`, `block`, `squad`, `generated_at`, `generated_by`, `locked`, `locked_at`.
`lane_draw_entries`: `draw_id`, `member_no`, `lane_pair`, `lane`, `team_id`, `position`.
`lane_draw_locks`: a JSON snapshot of a locked draw so it can be restored.

### lane_stats (from Lane_Stats_Data)

Append-only: `event_date`, `centre`, `member_no`, `squad`, `ld1_pair`, `ld2_pair`, `end_pair_count`, `total_blocks`. Drives the fairness dashboard and supports rollback by date.

### side_pots

`tournament_id`, `division`, `pot_type` (scratch side pot per division), `member_no`, `games`, `scratch_total`, `rank`, `amount_cents`.

### challenge_entries and challenge_rolloff_results

`challenge_entries`: `season_id`, `member_no`, `entering_average`, `status` (`Y` competing, `P` pacer), `rolloff_division` (`OM`, `OF`, `CM`, `CF`, `RM`, `RF`), `pacer_days`.
`challenge_rolloff_results`: `season_id`, `division`, `member_no`, `day`, `game_no` (1 to 14), `pinfall`, plus derived pinfall and day average.

### admin_users and audit_log

`admin_users`: `auth_user_id`, `role` (`super_admin`, `tournament_director`, `treasurer`, `read_only`), `granted_by`, `granted_at`.
`audit_log`: `actor`, `action`, `table_name`, `record_id`, `before`, `after`, `at`.

## 4. Calculation rules (port exactly)

The formulas below are copied from the workbook. `TRUNC` is truncation toward zero, which for positive values equals `FLOOR`.

**Handicap per game.** Only applied when the entering average is below the base; otherwise zero.

```
hcp = IF(OR(ave = ".", ave = 0), 0, IF(ave < base, TRUNC((base - ave) * rate, 0), 0))
```

**Pinfall, day average, scratch rank.**

```
pinfall   = SUM(games)
day_avg   = TRUNC(AVERAGE(games), 0)
scratch_rank = RANK(pinfall) within the division block
```

**Handicap pinfall.**

```
hcp_pinfall = pinfall + hcp * COUNT(games)
```

**Handicap bases by context (as in use today, confirmed to be kept).**

| Context | Base | Rate |
|---|---|---|
| Tournament play, category OPEN | 230 | 90% |
| Tournament play, everyone else (Restricted, Graded, Junior) | 200 | 90% |
| High game and high series records | 250 | 90% |
| BOTY handicap total | 250 | 90% |
| National Challenge roll-offs | 200 | 90% |
| Masters: Open and Classic | scratch | none |
| Masters: Restricted | 200 | 90% |
| Masters: Under 45s | 230 | 90% |

**BOTY handicap total and points.** Handicap total for squad selection is `scratch + TRUNC((250 - ave) * 0.9, 0) * games`. Points by rank: 1st 100, 2nd 95, 3rd 90, 4th 85, 5th 80, 6th 75, 7th 70, then `70 - (rank - 7)`. Ties split the combined points of the positions they cover.

**Rolling average** over a twelve-month window ending at the latest event date:

```
rolling = INT(SUM(pinfall in window) / SUM(games in window))   -- falls back to starting_average
```

**National average.** Takes effect only once a bowler has more than five games:

```
nat_ave = IF(games > 5, INT(pinfall / games), entering_average)
```

**High scores.** Per bowler and season, the maximum over all events: `MAXIFS` of high game scratch, high game handicap, high series scratch, high series handicap.

**Masters.** Divisions resolve by gender, category and average: Open men and ladies scratch; Classic men at or below 199, Classic ladies at or below 189; Restricted men at 90% of 200 up to 179, Restricted ladies up to 169; Under 45s men and ladies at 90% of 230. Finals are top four.

**Lane draw.** Randomised, working centre-outward on even and odd lanes, with a second block shifted to the next lanes. Must respect `lane_exclusions` (same pair only, or same pair and adjacent pairs). A draw can be locked, which snapshots it to `lane_draw_locks`, and restored. Replacement of a no-show keeps the lane and swaps the bowler.

**Lane fairness.** End-pair share and lane-pair share per bowler against the association average, computed from `lane_stats`.

## 5. Import mapping

The committee uploads the workbook they hold at cutover. The importer reads the workbook directly and matches on `member_no`.

| Workbook sheet | Table | Match key |
|---|---|---|
| Bowler details | members | member_no (column A) |
| Exclusions | lane_exclusions | bowler pair |
| Tournament All | tournament_entries | tournament plus member_no |
| T1 to T11 | scores | tournament plus member_no plus game |
| Rolling Average Calc | event_summaries | member_no plus event |
| National Average | national_averages | season plus member_no |
| BOTY | boty_points | season plus member_no plus event |
| HS_HG | high_scores | season plus member_no |
| Lane_Stats_Data | lane_stats | append only |

Rules: dry-run preview before commit showing created, changed and skipped rows; every import is versioned and reversible; CSV accepted as a fallback per table; nothing is deleted by an import.

## 6. Access control

- Member login and admin login are separate. The admin login is its own page with email and password fields, not a link from the member area.
- Committee roles: `super_admin`, `tournament_director` (draw, scores, finalise), `treasurer` (payments and read-only), `read_only`.
- The source workbook and the calculation rules are editable by Paul Bell only. In practice: the workbook upload and any change to handicap bases, rates, BOTY points or division definitions are restricted to his account, and every change is written to `audit_log`.
- Password resets are handled by Supabase Auth.

## 7. Still to confirm

- Exact member types beyond Full.
- Whether the Under 45s and Junior divisions are published publicly.
- Squad capacity rules and the two-squad split threshold.
- Side pot entry fee and payout structure.
- Which columns of Challenge Roll-Offs beyond day results need to persist.
