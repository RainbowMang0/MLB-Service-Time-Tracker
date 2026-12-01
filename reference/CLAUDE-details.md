# CLAUDE.md — full reference detail (moved here 2026-10-30)

This is the complete text of `CLAUDE.md` as it stood on 2026-10-30, before it
was trimmed to a short working guide. Nothing was deleted: every finding,
measurement, history entry and rationale is below, unchanged.

**You do not need to read this file for every job.** Open it (and search it by
section title) only when the short `CLAUDE.md` points you here — for example
when changing the service-time rules, the Super Two math, the duty-day tool,
the contract clock, the sitemaps/indexing, or when a code comment says
"see CLAUDE.md, '<section name>'": those section names are in this file.

It lives outside `docs/` on purpose: `docs/` is the published website (with
`.nojekyll`), so a file there would be served publicly.

---

# Big League Service Time Tracker — project context

Handoff notes for Claude Code. This file captures decisions, hard-won
empirical findings, and open work so a fresh session doesn't have to
rediscover any of it.

- **Name:** "Big League Service Time Tracker" (renamed 2026-08-23). The repo
  and the Pages URL still say `MLB-Service-Time-Tracker` -- renaming a repo
  changes the live URL and breaks every existing link, so that was left
  alone deliberately. The rename is about the *product name*: "MLB Service
  Time Tracker" reads like an official MLB product, and MLB is a trademark.
  Descriptive uses of "MLB" stay everywhere they are accurate -- "MLB Stats
  API", "estimated MLB service time", "not an official MLB/MLBPA figure" --
  because that is honest attribution, and stripping it would make the site
  less clear rather than safer. The footer now also states plainly that the
  project is not affiliated with or endorsed by MLB or the MLBPA.
- **Repo:** `RainbowMang0/MLB-Service-Time-Tracker`
- **Live site:** https://bigleagueservicetime.com (custom domain, live
  2026-08-26). The `github.io` URL redirects to it. `docs/CNAME` holds the
  hostname and *derives* every published URL — see "Moving to a domain".
- **Hosting:** GitHub Pages, `main` branch, `/docs` folder
- **Owner is not a full-time developer.** Explain the *why*, not just the
  command. Prior web experience, ~5 years stale.

---

## Where the project stands — read this first (updated 2026-10-30)

Four tools, all live, all free, all client-side. Nothing is paywalled and
nothing is stored on a server.

| | what it is | state |
|---|---|---|
| `/` | the service-time tracker | mature; 5,600+ players, daily refresh, gates green |
| `/t/`, `/alumni/` | club hubs and the previous-players directory | live; ~1,350 rostered pages, ~2,500 alumni pages published as a measured batch (see "Publication widened to 2,466 alumni") |
| `/taxes.html` | duty-day / jock-tax allocation | shipped 2026-09-02, **not yet reviewed by a CPA** |
| `/contract.html` | contract clock | **rebuilt 2026-10-25** — opens on a short answer (arbitration/free-agency year, age, pay until then) with the original 5-panel tool behind a toggle; still no arbitration projection, comp set or decline branch (no salary data) |
| `/neutrality.html` | the neutrality statement | shipped 2026-09-02 |

Site navigation (`NAV_SECTIONS` in `scripts/write_player_pages.py`, on every
generated page) and a statistics tab on every player profile
(season-by-season hitting/pitching from data already fetched; no WAR, no
salary) shipped with the same 2026-10-25 merge. See "The contract clock
rebuilt" below.

**`handoff/` holds three long-form notes, all dated 2026-10-28, written for
whoever picks this up next:** `site-expansion.md` (duty days, the contract
clock, schedules, alumni, the split sitemap — status table and known bugs),
`contract-and-profiles.md` (the contract rebuild and statistics tab in
detail, with a numbered list of open issues), and
`baseball-reference-validation.md` (why B-R is still not scraped, and the
measured cause of Justin Verlander's residual). Read the relevant one before
re-deriving something it already covers — this file still has the full
history, those have the sharper "what's open" lists.

**PR #13 and PR #17 are MERGED as of 2026-10-30.** PR #13
(`servicetime/fix-service-time-accuracy`) fixed four accrual bugs —
overseas-opener season windows applied to every club, a 2023 end-date off by
a day, the 20-day optional-assignment rule (in the config but never wired
up), and a Rookie-of-the-Year full-year service credit — and bumped
`SERVICE_TIME_RULES_VERSION` 5 → 6. **The engine is merged but the database
is NOT yet recomputed — `main` still serves rules-version-5 figures until
the owner runs the `--recompute-all` backfill** (see "Recomputing after a
rules change"); rostered players will converge the next time the daily job
runs after that. PR #17 fixed the Super Two class/rounding rule on top of
that — see the next paragraph and "The Super Two class was built from the
wrong rule" below.

**Two PRs are still open and unmerged as of 2026-10-30 — nothing in them is
live until merged:**

- **PR #14** (`servicetime/player-page-indexing`) adds a plain-English
  eligibility sentence and internal links (teammates, club rosters, a few
  homepage links) to player and club pages, aimed at Search Console's
  "discovered — currently not indexed" pages. No service-time math changes.
  Needs a rebase onto current `main` (both #13 and #17 regenerated `docs/p/`
  and `docs/t/`).
- **PR #15** (`servicetime/pre-arb-salary-estimate`) adds a labelled
  league-minimum salary estimate on a player's page, shown only when he
  reads clearly pre-arbitration and carries no known extension — checked
  against a hand-maintained `data/known_extensions.json` plus a scan of the
  cached transaction text for extension wording. Also needs a rebase onto
  current `main` and #14.

**The two things blocking promotion of the paid-section tools to anyone** are
item 0a and 0b under "Immediate next steps": no tax professional has reviewed
the duty-day methodology, and the MLBPA/club question has not been asked.
Both are conversations, not code.

**A known open accuracy question, partially resolved by PR #17:** the Super
Two reference file (`data/reference_super_two.json`) holds five published
cutoffs, 2021-2025. PR #17 fixed the class-membership rule (the 86-day floor
was being checked after ranking instead of as part of the class) and switched
the top-22% share from floored to rounded, which moved 2021 and 2022 inside
`validate_super_two.py`'s 2-day tolerance. **2023-2025 still fail** — 2023
+12d, 2024 +3d, 2025 −3d — and the leading theory is that the remaining error
is downstream of PR #13's per-player accrual fixes rather than the class rule
itself, so it needs re-checking once the `--recompute-all` backfill above has
run. See "The Super Two class was built from the wrong rule" below.

**The three biggest architectural facts a new session needs:**

1. **Every CBA threshold lives in `config/cba/`.** Nothing declares 172
   anywhere. Python reads it via `scripts/cba.py`; the browser reads it from
   the `rules` block in `index.json`. The 2022 agreement expires
   **2026-12-01** — filling in `config/cba/2027.json` makes the whole site
   current the same day.

   ⚠️ **This was only half true until 2026-09-08, and the false half was the
   half a reader sees.** The *arithmetic* came from the ruleset; the *prose*
   did not. Roughly twenty literals — the footer on every generated page, the
   explainer's whole threshold table and its day counts (516 / 1,032 / 1,376 /
   1,720), its meta description, and its FAQ structured data — were typed. A
   2027 ruleset would have recomputed every figure while every sentence
   explaining them still said 172. All of it is derived now, and
   `test_the_explainer_prose_follows_the_ruleset_not_a_literal()` is the
   positive control: it renders the explainer under a hypothetical 165-day
   agreement and fails if the string "172" survives anywhere in the page.
2. **A number nobody verified never ships wearing the site's authority.**
   Tax rates carry a tier (`verified` / `estimate_unverified` /
   `conflicting_sources`), CBA values carry a `sources` status, and both are
   enforced by tests rather than promised in a comment.
3. **There is no salary data and none may be scraped.** That is why the
   contract tool has no arbitration projection, no breakeven and no comp set.
   Licensing salary data is the single unlock for those.

**Recent history, newest first:**

* 2026-10-30 — **merged PR #13 and PR #17** (service-time accuracy, the Super
  Two class/rounding fix) into `main`. See the next two entries for what each
  contains; both landed as code, with the whole-database recompute still the
  owner's to run — see "Rules version 6" below.
* 2026-10-30 — **the Super Two class was being built from the wrong rule**:
  the 86-day floor was checked after ranking instead of as part of class
  membership, and the top-22% share was floored instead of rounded. Fixing
  both moved 2021 and 2022 inside the validator's tolerance; 2023-2025 did not
  move, which is consistent with their remaining error living in PR #13's
  per-player fixes rather than in this rule. See "The Super Two class was
  built from the wrong rule" below.
* 2026-10-28 — **rules version 6: four accuracy fixes, the first that correct
  the season WINDOW rather than the interval walk.** A Baseball Reference
  audit of 20 players found veterans matched but partial-season players read
  ~8 days high. Cause: the season window. (1) Windows now come from the
  `/schedule` feed, so each season starts on the player's own club's first
  game — the Seoul/Tokyo openers a week early, the rest on their real domestic
  Opening Day — instead of the single overseas opener `/seasons` reports
  applied to all 30 clubs. (2) A season ends on the last game actually played,
  not `/seasons`' end (2023 said 10-02 for a makeup later cancelled; real last
  day 10-01). (3) The 20-day optional-assignment rule credits a short option
  back as service. (4) The Prospect Promotion Incentive credits a top-two ROY
  finish a full year. **The engine is at v6 but the database is NOT yet
  recomputed — the owner runs the full recompute.** See "Rules version 6"
  below.
* 2026-10-28 — three handoff notes written to `handoff/` covering everything
  since 09-08 (see above); nothing in the codebase changed.
* 2026-10-26 — the Super Two reference file filled for 2021-2025; the tile
  tooltip stopped quoting the project's own estimates as if they were
  published, and stopped stating an unpublished 2026 cutoff in the past
  tense. See "The Super Two check finally has something to check against".
* 2026-10-25 — merged six weeks of branch work: the contract clock rebuilt
  around a short answer, site navigation on every page, and a statistics
  tab on player profiles. See "The contract clock rebuilt" below.
* 2026-09-11 — the contract page audit fixes shipped, plus the player
  profile vision writeup and the cartoon-likeness decision.
* 2026-09-08 — **maintenance pass.** Six real defects, none in the accrual
  rules: the CBA prose was hardcoded (above); the daily job made 7,179 API
  calls to fetch 22 season windows; both documented data fallbacks rendered
  `Infinity.NaN`; table sorting was mouse-only; the published disclaimer still
  asserted the 2009 coverage cutoff that finding #1 disproved; and the
  explainer's structured data said a season is 186 days while its own visible
  prose said 187. See "The 2026-09-08 maintenance pass" below.
* 2026-09-08 — first live schedule run reviewed; 22 non-MLB spring opponents
  were leaking into the club list, now filtered.
* 2026-09-02 — the contract clock (Phase 2), and rough tax estimates in a
  labelled tier after the owner pushed back on the initial refusal.
* 2026-09-02 — the duty-day tool, CBA rulesets as versioned config, and the
  neutrality page.
* 2026-09-01 — the dark instrument look, analytics, table defaults to current
  players.

Everything below is the accumulated detail. **The "measured, not assumed"
findings are hard-won and several plausible-looking fixes have already been
tried and reverted — do not re-litigate them without new evidence.**

---

## What this is

A static site that estimates MLB service time for every player on a 40-man
roster, refreshes daily at 8am US/Eastern via GitHub Actions, and keeps
players in the database after they drop off a roster so it doubles as a
historical log.

Service time drives arbitration and free agency eligibility: 172 days = one
credited year, 3.000 years = arbitration eligible, 6.000 years = free agency
eligible. MLB and the MLBPA maintain the official ledger and **do not publish
it**. Everything here is reconstructed from public transaction descriptions
and is an estimate. The site says so prominently; keep it that way.

Research done in Aug 2026 found no public source that does this: Baseball
Reference publishes an Opening Day snapshot only, MLB Trade Rumors covers
arbitration-eligible players during the offseason, TJStats tracks active
roster days for rookie eligibility (a different statistic — it excludes IL
time, which *does* count toward service time). The niche is real.

---

## Layout

```
scripts/fetch_mlb_data.py      thin statsapi.mlb.com client, polite rate limiting
scripts/service_time.py        the service-time math + all domain rules
scripts/cba.py                 loads config/cba/*.json; every threshold comes from here
scripts/accrual_model.py       measures next-season accrual from the DB; feeds the projections
scripts/fetch_schedules.py     club schedules + the STATE each game is played in
scripts/update_service_time.py daily job: 40-man rosters -> compute -> merge -> JSON
scripts/backfill_history.py    resumable backfill of non-rostered players (2009+)
scripts/super_two.py           the real Super Two cutoff, from the whole population
scripts/write_player_pages.py  static crawlable page per rostered player + sitemap
scripts/commit_data.sh         commits generated data, surviving a concurrent push

scripts/validate_service_time.py   --as-of, against hand-entered Baseball Reference figures
scripts/validate_against_rosters.py  day-by-day against MLB's own historical rosters
scripts/validate_super_two.py      against published cutoffs (offline)
scripts/validate_published.py      published files agree + every URL/link resolves (offline)
scripts/probe_player.py            everything the model knows about one player
scripts/make_reference_worksheet.py  which players are worth hand-checking vs B-R
scripts/probe_coverage.py          live API probe for finding #1 (run via Actions)
config/cba/2022.json           the agreement in force; every value carries a source
config/cba/2027.json           valid placeholder that REFUSES to compute
config/cba/roy_full_year_awards.json  hand-maintained ROY full-year credits; NOT a ruleset (cba._ruleset_paths skips it)
config/tax/duty-day-rules.json day types and whether each counts as a duty day
config/tax/2026-states.json    52 jurisdictions: 9 verified, 14 estimate-tier, 1 conflicting, 28 no rate
tests/test_service_time.py     402 tests, no pytest needed: `python tests/test_service_time.py`
tests/duty_days.test.cjs       27 tests, no npm needed: `node --test tests/duty_days.test.cjs`
tests/contract.test.cjs        41 tests, incl. the advice-vocabulary lint
docs/                          the static site (index.html, styles.css, app.js)
docs/taxes.html/.js/.css       the Duty Day Tracker (hand-written, client-side only)
docs/duty-days.js              the duty-day allocation engine; pure, runs in node too
docs/contract.html/.js         the Contract Clock (contract.js is the engine, contract-page.js the UI)
docs/data/accrual_model.json   p20/p50/p80 next-season days, by service band
docs/neutrality.html           the neutrality statement (hand-written)
docs/data/service_time.json    the database: every field, one object per player
docs/data/index.json           what the browser downloads for the table (0.22 MB)
docs/data/config/              published copy of config/, so the browser can read it
docs/data/schedules/<yr>/      one file per club: every game and the state it is in
docs/data/profiles/NN.json     per-player season detail, sharded by id % 64
docs/data/page_lastmod.json    per-page content hash, so sitemap lastmod is honest
docs/p/<id>-<slug>.html        one static page per rostered player (generated)
docs/t/<club-slug>.html        one hub page per club, its 40-man by service time
docs/t/index.html              the club directory; the homepage's one link in
docs/page.css                  shared by every static page (generated)
docs/404.html                  generated; site-absolute URLs, see below
docs/sitemap.xml, robots.txt   generated alongside the pages
docs/CNAME                     if present, sets the site's domain AND its URLs
data/cache/transactions/       per-player transaction cache (rostered players only)
data/backfill_state.json       resumable backfill progress
.github/workflows/update-service-time.yml   daily 8am ET
.github/workflows/backfill-history.yml      manual, batched
.github/workflows/validate.yml              manual: rosters | reference | super-two
                                            | player | published | tests
.github/workflows/probe-coverage.yml        manual, read-only diagnostic
```

**Run the tests after touching `service_time.py`.** They encode real findings,
not toy cases — several were written directly from live API output.

---

## Domain findings — measured, not assumed

These cost real debugging. Don't re-litigate them without new evidence.

### 1. Transaction coverage is SPARSE before 2009, not absent

⚠️ **Corrected 2026-08-21.** The original claim below — that the feed returns
nothing before 2009 — is wrong. `scripts/probe_coverage.py` run against the
live API returned 10 major-league transactions from 2005-2008 across five
players:

```
2005-01-13 | Pittsburgh Pirates purchased Jack Wilson.
2006-08-11 | Minnesota Twins activated LF Lew Ford from the 15-day disabled list.
2007-09-04 | Minnesota Twins activated LF Lew Ford.
2008-05-27 | Pittsburgh Pirates activated SS Jack Wilson from the 15-day disabled list.
```

The volume is thin — Lew Ford has one row in 2006 and one in 2007 — so
pre-2009 history is **partial**, not complete, and not absent either. The
honest model is "sparse and thinning as you go back", not a hard cutoff.

The original zeros were a sampling artifact: the six-players-per-season
sample, and the 3-of-64,643 cache measurement, both drew on players who
simply had no professional existence before 2009, so zero rows was the
expected result either way and proved nothing.

**What this invalidated** (all built on the hard-cutoff premise):
- `report_impossible_totals()` — its bound assumes no pre-2009 accrual, so
  its hits are false positives. Lew Ford's 1,085 days are real Minnesota
  seasons, not a defect.
- `history_complete: false` for every pre-2009 debut — too pessimistic. The
  UI flags genuinely-good figures as "partial".
- The "no data" display treatment for 0.000 records — same premise.
- Finding #6's gap-bridging concern — probably never existed.

Still true: a pre-2009 career reads **low**, because coverage thins rather
than stops.

**Addressed 2026-08-21.** `history_complete` is no longer a boolean keyed to
a cutoff year. `_missing_seasons()` measures it per player: if the earliest
major-league transaction we can see lands in his debut season, the front of
his career is visible and the figure is a real estimate; if it lands later,
everything before that is unrecoverable and we now report *how many* seasons
are missing. Records carry `missing_seasons` and `first_transaction`, and the
UI shows "−N seasons" instead of a bare "partial".

The cutoff rule flagged good figures as partial simply for debuting before
2009 — a 2003 debut whose 2003 transactions are in the feed is complete, and
now reads that way.

### 1b. The original (superseded) measurement

The `/transactions` endpoint returns nothing usable before 2009. Measured by
sampling six players per season and counting transactions involving a major
league club:

```
2005: 0   2006: 0   2007: 0   2008: 0   2009: 17   2010: 17   2011: 20   2012: 33   2013: 43
```

Jim Abbott was traded during 1995; his feed is empty. This is not a rate-limit
or query-shape problem — the data does not exist.

(Kept for the record. The zeros are real but mean "these players had no
pre-2009 history", not "the feed has no pre-2009 history".)

**Consequence:** a player who debuted before 2009 can never have his full
history reconstructed and will always read low. Those records carry
`history_complete: false` and the UI flags them "partial". `Justin Verlander`
(2005) and `Clayton Kershaw` (2008) are the obvious live examples.

### 2. The transaction feed is not limited to MLB

`/transactions` returns a player's *entire tracked history*: high school
showcases, college programs, minor league affiliates, All-Star and Futures
Game rosters. These use the same verbs as major league moves:

```
2023-02-08 | Grand Canyon Antelopes activated SS Jacob Wilson.
2025-07-14 | American League All-Stars activated SS Jacob Wilson.
2024-06-16 | College Workout activated LHP Gage Jump.
```

Matching on wording alone started Jacob Wilson's clock 17 months before his
debut and reported him at 3.000 years instead of 2.048. Two defenses now:

- **`accrual_floor`** (primary): intervals are clipped to the player's
  `mlbDebutDate`. This is authoritative and does most of the work.
- **MLB-club filter** (secondary): transactions are dropped unless a team ID
  matches one of the 30 clubs. Catches post-debut minor league events that the
  floor can't, e.g. a Triple-A club "activating" an optioned player.

### 3. 2020 must be prorated

The 2020 season ran ~66 days instead of ~186. MLB and the MLBPA agreed service
time would be scaled by `186/B` rather than credited as raw days, so a player
rostered all season earned a full year. Crediting raw days leaves every 2020
participant ~0.6 years short — Aaron Judge read 9.095 instead of 10.027.

Handled by `_prorate_shortened_season()` in `service_time.py`, applied before
the 172-day cap. `SHORTENED_SEASONS = {2020}`.

The length in that scale is the opening club's season. Twenty-six clubs opened
on 24 July 2020. The Yankees, Nationals, Dodgers, and Giants played on 23 July,
and their players keep that length. The rulebook uses the same split
(`scripts/season_openers.py`). Using 23 July for every club made the rulebook
a day or two short of the published count and held those seasons.

The `186/B` formula comes from contemporaneous reporting of the agreement, not
from MLB's ledger. It reproduces Judge's known figure, which is decent
evidence — but if a 2020-era player looks wrong, check here first.

A thin season is not filled from a presumption. Ten games or fewer do not
open a full season when the year has no major-league roster move. A gap of
30 days between games does the same only in that ten-game season. It does
not clear a longer season. A minor-league signing, a college or draft
signing, a minor-league activation, and a minor leaguer included in a trade
are not roster moves. A roster-status row by one of the 30, when he was not
already up, is a call-up. An injured-list or disabled-list label carried
from another year is not a placement. The correction runs only when the site
already has a figure to agree with. An empty season list is the same as
none, so a backfill does not zero a short season or a long one. A 2026 season for a player on a 40-man roster stays for
review. A season the site already counts is left at that total.
(`scripts/rulebook_thin.py`).

### 4. A retired player's clock has to be stopped explicitly

Found the hard way: the first live backfill batch credited **246 of 500**
retired players with 15+ years of service. Angel Guzman, who last pitched in
2010, read 20.030. Joe Mauer read 17.137.

Careers do not reliably end with a transaction this parser recognizes. The
overwhelmingly common final move is `"elected free agency"` (799 rows across
the 1,356 cached histories), which is *not* a stop keyword — so the interval
it leaves open runs all the way to `horizon_end`, i.e. today.

**The obvious fix is wrong.** Adding `"elected free agency"` to
`ACTIVE_STOP_KEYWORDS` breaks 272 *currently rostered* players, because
there is no matching start keyword for the re-signing that follows — the feed
says "Team signed free agent RHP X", and `"signed"` can't be a start keyword
since minor league deals use the same verb. Measured over the cached
histories: Max Scherzer −628 days (3.6 years), Nick Martinez −1,249, Kenley
Jansen −473. Don't do it.

Instead `accrual_ceiling` caps accrual at the **end of the last season the
player appeared in** (`lastPlayedDate` from the bio endpoint, falling back to
his final transaction date if the API omits it). It is the exact mirror of
`accrual_floor` and applies only when `currently_rostered=False`, so the
daily job is provably unaffected — the ceiling is `None` there.

End of *season*, not last game, because service time is roster time: a player
keeps accruing while on the active roster or IL after his final appearance.

`backfill_history.py` now also warns loudly about any record ≥20.000 years.
The original bug was caught only by eyeballing the last five lines of a
500-line log.

**Verified live on 2026-08-21.** Re-running batch 1 with the fix:

| | before | after |
|---|---|---|
| retired players ≥20.000 yrs | 3 | 0 |
| retired players ≥15.000 yrs | 246 | 0 |
| rostered players changed | — | 0 of 1,356 |

Guzman 20.030 → 3.052, Mauer 17.137 → 9.159, Hoffman 17.142 → 1.164 (a
partial-history floor — only his 2009-10 seasons are visible). The batch also
ran in 14.6 min vs 31, because capping the season range cuts API calls.

### 5. A minor league club "activating" a player is NOT proof he left the majors

The tempting fix for finding #6 below is to stop treating non-MLB
transactions as noise to discard and start treating them as evidence: if
Durham activates you, you are not on an MLB active roster. Measured over the
1,356 cached histories, this removes 55,749 days from 343 players (25% of
them) — because **rehab assignments** look identical. A player on the MLB
injured list sent to Triple-A on rehab is still accruing service time, and
the affiliate still "activates" him. Vladimir Guerrero Jr. loses 3.84 years,
Goldschmidt 3.84, Lindor 3.50, Bobby Witt Jr. 3.74. Don't do this either.

(Exhibition entities — All-Star, Futures, Fall Stars, "X Prospects", college
and high school workouts — are separately identifiable by name, 2,401 rows.
They are not clubs at all and must never be read as roster assignments.)

### 6. LIKELY NOT REAL: the clock "bridging gaps" spent outside MLB

`accrual_ceiling` (finding #4) stops a retired player's clock at the end of
his career. It does **not** close a gap in the *middle* of one. A player who
leaves MLB for independent ball, Japan, or a long minor league stretch, and
whose departure is phrased in a way no stop keyword matches, keeps accruing
across the years he was gone.

⚠️ **Superseded 2026-08-21.** This whole finding rested on the hard-2009
cutoff, which finding #1 disproves. The evidence for it evaporated; keep it
only so the reasoning is not repeated from scratch.

Lew Ford was the presumed case: credited 1,085 days (6.053) against a
window that, assuming coverage starts in 2009, caps at 688. **On closer
inspection he is probably correct** — 1,085 days is 6.31 years, close to
his real career total, reachable only by crediting his 2003-2007 Minnesota
seasons. See finding #9. The gap-bridging concern below may therefore be
smaller than it first appeared, or may not be real at all.

Both obvious fixes are measured and harmful — the free-agency stop keyword
(finding #4) and the minor-league-activation stop (finding #5). No safe fix
is known yet. What exists instead is detection:
`report_impossible_totals()` in `backfill_history.py` checks
`credited_days <= 172 × (ceiling_year − max(debut_year, 2009) + 1)`.

**That check is currently unreliable — see finding #9.** It assumes no
pre-2009 accrual, and its hits on the backfill look like false positives.
Treat a hit as "worth a look", not as proof.

Records now carry `last_played` and `accrual_ceiling` so a suspect number can
be checked directly. Diagnosing Ford stalled precisely because they weren't
stored.

**Prevalence is unknown** — it can only be measured by re-running a batch
with the instrumented code and reading the warning block.

### 7. Keyword matching must tolerate the player's name

The feed writes `<Team> <verb> <POS> <Player Name> <rest>`:

```
Cleveland Guardians designated RHP Some Name for assignment.
Boston Red Sox sent LHP Some Name outright to Worcester Red Sox.
Seattle Mariners claimed C Some Name off waivers from Miami Marlins.
```

So every multi-word keyword ("designated for assignment", "sent outright",
"claimed off waivers", "placed on the", "reinstated from the") matched
nothing. Measured over 64,635 cached descriptions: **11 of 16 keywords never
fired once, and 61% of transactions were ignored.**

The damage was one-sided — DFA and outright are STOPS, so players removed
from a roster kept accruing. Fixing it (regex with a bounded wildcard for the
name) removes 22,974 phantom days from 231 of 1,321 cached players (17%).
Tyler Austin 9.99 → 3.05 (his real figure is about three years; he bounced
between orgs and Japan). Players never DFA'd do not move at all: Scherzer,
Judge, Lindor, Goldschmidt, Jansen and Verlander are byte-identical.

`ACTIVE_START_KEYWORDS` / `ACTIVE_STOP_KEYWORDS` are now **documentation
only**. Editing them changes nothing — `_START_RE` / `_STOP_RE` do the work.

Two traps the patterns must keep avoiding:
- `sent ... outright` vs `sent ... on a rehab assignment` share a verb. A
  rehab stint keeps accruing (the player is on his MLB club's IL).
- `disabled list` is the pre-2019 name for the injured list (1,419 cached
  rows). Both must be treated as accruing.

### 8. The clock stops at today, not at season end

`horizon_end` defaults to the last season's end date. Left alone, every
currently-rostered player is credited for the remaining weeks of a season that
hasn't been played. The daily job passes `horizon_end=TODAY`.

---

## Bug history worth knowing

- **Cache stored team names, not IDs.** The MLB-club filter checked for team
  objects with IDs, but the cache wrote a name string, so the filter silently
  passed everything. The debut floor masked it. Fixed; cached entries written
  before the fix lack IDs and are treated as unjudgeable (kept). A
  `--full-refresh` run was needed to fully realize the filter, and for a long
  time it had never been done: measured 2026-08-21, **0 of 64,643 cached rows
  carried a team ID**, so the filter was a complete no-op for every rostered
  player and only the debut floor protected them.
  **RESOLVED 2026-08-21** — a `full_refresh` run rebuilt the cache and
  **64,703 of 64,775 rows (99%) now carry an id**. The filter is live. (The
  backfill was never affected: it fetches fresh with `use_cache=False`.)
- **The validator and the probe did not apply finding #15.** Found
  2026-08-26. `update_service_time.py` moves `accrual_floor` back to a
  pre-debut roster move; `validate_against_rosters.py` and
  `probe_player.py` both passed a bare `mlbDebutDate`. So from the moment
  rules v3 shipped, **the gate scored a model the site does not publish** —
  and #15 moves the floor for 56% of players, so this was not a rounding
  matter. It surfaced when the probe reported Braxton Fulford MODEL UNDER on
  two days his published record already credits.
  This is the same shape as "Fix 2" in the validation notes, where the
  validator built intervals without the MLB-club filter and consequently
  blamed José Ramírez and Austin Romine for defects they never had. **Any
  check must construct the floor the same way the pipeline does.**
  Both now do. Re-measured, the gate moved *up* — 2014 98.8% → 99.1%, Tampa
  Bay 98.6% → 98.7%, the other two identical, over-crediting unchanged in all
  four. The old numbers were pessimistic rather than flattering, which is the
  safe direction, but a gate that is wrong in either direction is not a gate.
- **Demo players persisted forever.** The merge logic never deletes players,
  so seven bundled sample records ("Sample City Marlins") survived into live
  data. `MIN_REAL_PLAYER_ID = 100000` filters them; real MLB person IDs are
  six digits.
- **Workflow committed a path that might not exist.** `git add data/cache`
  exits 128 when the directory is absent, failing the job after 30 minutes of
  work. Now guarded.

---

## Player profiles

Clicking a name in the table opens a profile: debut date, every season, the
club(s) he was with, days credited, and a running total.

**The data was already there.** `compute_service_time()` has always returned a
`by_season` breakdown and the pipeline always threw it away. Persisting it
costs no extra API call.

### The three things that took thought

**1. Which club, in a season with no transactions.** Measured: **15% of
accruing seasons have no transaction naming a club** — a player who simply
plays all year generates none (Aaron Judge 2017 and 2024 are blank). Three
sources, in descending authority:

1. Year-by-year stat splits, **hydrated onto the `/people` call the pipeline
   already makes** (`BIO_SEASON_TEAMS_HYDRATE`), so it is free rather than a
   second request per player. Filtered against the 30 club ids, because
   splits can carry minor league lines.
2. Transactions dated inside the season, destination club first.
3. The last known club, carried forward. A club change produces a
   transaction, so a silent season almost always means he stayed put.

(1) is silent for a season in which a player never appeared — injured all
year — which is exactly where (3) earns its place.

**2. Say how each season is known.** After carry-in the seasons behind a
total differ a lot in confidence, and a profile that presented them as equal
would overstate what this project can see. Each row carries `src`:

| | meaning |
|---|---|
| `read` | transactions in this season drove it directly |
| `carry` | no transactions this season; status carried forward |
| `presumed` | earlier than his first transaction of any kind — pure debut presumption, and what `missing_seasons` counts |

Verlander's profile is the argument for this existing: 2005-2014 all read
"Presumed from debut" with no club, then 2015 onward switch to real clubs and
real transactions. The page shows you *why* his figure is what it is instead
of asking you to trust it.

**3. Do not undo the payload work.** The full breakdown for 5,568 players is
~0.9 MB, four times the compact index that was deliberately cut to 0.21 MB.
So profiles are **sharded by `player_id % 64`** into ~12 KB files: opening one
fetches a single shard, and the table load is untouched for the visitors who
never open a profile. Modulo rather than a name or team prefix because it
spreads evenly and never changes — a traded player stays in his shard.

### `missing_seasons` means something different now

Carry-in changed what the flag describes, and the first regenerated batch
made it obvious. Miguel Cabrera debuted 2003-06-20, his first recorded
roster move is 2011-08-26, so `missing_seasons` is 8 — but **six of those
eight seasons are now credited**, presumed from his debut. Only 2003 and
2004 are absent, because `MIN_TRANSACTION_YEAR = 2005` is where the pipeline
starts computing at all. He reads 19.000 against a real 21.000: short by the
two absent seasons, not by eight.

So the flag now conflates two different things, and the UI separates them
rather than the pipeline, because both are derivable in the browser:

* **presumed** — seasons with `src: "presumed"`. Credited, but from the
  debut date rather than from transactions. Less certain, not missing.
* **absent** — `first season row year − debut year`. Not counted at all.
  This is the part that makes a total a genuine floor.

Do not "fix" this by making the flag smaller. The eight seasons really are
the ones the feed cannot speak to; what changed is that six of them are now
estimated instead of dropped, and the profile says which.

### The invariant

`write_profiles()` checks that each player's season rows sum to his published
total, and warns loudly per player if not. If they disagreed, the profile
would contradict the table it was opened from and a reader would rightly stop
trusting both. It fired immediately in the sandbox (estimated season windows
against real stored totals), which is how it earned its place.

### Bug found on the way

**The workflows never staged `index.json`.** Both jobs ran
`git add -A docs/data/service_time.json`, so the file the browser actually
downloads was frozen at whatever was last committed by hand while the
database updated daily underneath it. Both now stage `docs/data` whole,
which also covers `profiles/`.

## Eligibility is a statement about current players only

Spotted by the owner from the numbers alone: **1,475 "free agency eligible"
and 1,279 "arbitration eligible" against 1,359 players on a 40-man roster.**
Not an arithmetic bug — a category error, twice over.

| | all 5,568 | on a 40-man | no longer rostered |
|---|---|---|---|
| free agency eligible | 1,475 | **301** | 1,174 |
| arbitration eligible | 1,279 | **371** | 908 |

1. **The tiles counted the whole database.** 1,174 of those "free agency
   eligible" are retired men who crossed 6.000 years years ago. The flag is
   really "accrued 6.000+ years"; for an active player that is the same
   statement, for a retired one it is not.
2. **The tiles ignored the filters.** `renderStatTiles(allPlayers)` ran once
   at load, so filtering the table to current players left the header
   describing a different population than the rows beneath it. That is what
   made it look like arithmetic.

Now: census tiles (tracked / on a 40-man / previous) stay whole-database,
because that is what they are for. Every eligibility figure — free agency,
arbitration, Super Two — counts rostered players only, and the status column
reads "Not on a roster" rather than an eligibility badge for everyone else.
The status filters follow the same rule.

### And no club is published for a player who is not rostered

The stored `team` for a non-rostered player is the last club we saw him
with, which is **stale by construction**. Printing it next to his name
asserts a roster spot he does not hold.

The table's payload no longer carries it — `write_index()` blanks it for
anyone off a 40-man, so the browser cannot show it even by accident, and the
team filter offers only clubs someone is actually on. The database keeps the
field, and **the profile's per-season club column is untouched**: those are
dated facts about which club he was with in a given year, which is exactly
the right place for that information.

## Current state

As of 2026-09-01, **the whole database is recomputed under rules version 5**
(findings #19 and its trade extension), with every rostered player published
as a crawlable static page.

The v5 recompute finished in four batches over 2026-08-27/28. **Every one of
the 5,578 records is stamped `rules_version: 5`** — no record is left on an
older ruleset, which is the condition `--recompute-all` exists to reach.

- **5,578 players, every one with a season-by-season profile.** Zero
  invariant violations — each player's season rows sum exactly to his
  published total.
- **1,364 on a 40-man.** Each has a static page at
  `docs/p/<id>-<slug>.html`, listed in `docs/sitemap.xml`. (The count moves
  by a player or two most days; that is roster churn, not drift.)
- **402 Python tests, 27 duty-day JS tests, 41 contract JS tests** — all passing.
- **Super Two cutoff currently 2.137**, computed from the whole population.
- 1 player at or above 20.000 years (Verlander, 21.075), which is correct.
- **26 players read exactly 0.000** and are hidden from the table by
  default, reachable through the "Yet to accrue a day" filter. 25 have never
  played a major league game (prospects added to a 40-man to protect them
  from the Rule 5 draft). **The 26th is Elih Villanueva, who did debut** —
  see finding #20, which also corrects the claim this section used to make
  that finding #15 had fixed him. Daniel Fields, the other pre-v3 zero,
  reads 0.002.

What the data is made of, across all 29,000 accruing seasons:

| | share |
|---|---|
| `read` — driven by transactions in that season | **79.4%** |
| `presumed` — from the debut, before any transaction | 12.3% |
| `carry` — status carried forward from an earlier season | 8.4% |

Only **0.0% of accruing seasons have no club identified**.

Payload: table index 0.22 MB; database 9.1 MB (not downloaded by the
browser); 64 profile shards, 3.4 MB in total, one fetched per profile
opened; 1,364 player pages, 6.8 MB, and 30 club pages plus their directory
at 0.3 MB, one fetched per crawl or direct link. Plus
`docs/service-time.html`, the explainer.

**Sequencing note, learned the hard way during this recompute** — a batch
that spans 12:00 UTC silently costs a day of rostered figures. See "A long
backfill can starve the daily job".

**All four gate club-seasons plus the Baseball Reference check re-run
against the fully recomputed v3 database, 2026-08-25.**

| | agree | over-credit | under-credit | vs. v2 |
|---|---|---|---|---|
| Cleveland 2011 | **99.9%** | 0.1% | 0.0% | unchanged |
| Yankees 2014 | **99.1%** | 0.2% | 0.8% | 96.8% → 99.1% |
| Yankees 2018 | **99.8%** | 0.1% | 0.1% | 99.1% → 99.8% |
| Tampa Bay 2022 | **98.7%** | 0.4% | 0.9% | 98.6% → 98.7% |

*(Re-measured 2026-08-26 after the validator was fixed to apply finding #15 —
see the bug history. The first v3 numbers were slightly pessimistic: 2014 read
98.8% and Tampa Bay 98.6%.)*

Baseball Reference: **17 passed, 0 failed, 2 known gaps** (Scherzer and
Verlander, both bounded by the seasons their own records declare
presumed). **Twelve figures exact to the day**, up from nine, and the other
five are all within a day or two. Total absolute residual across the seventeen
complete-history players: **11 days → 4 days.** Soto's residual is unchanged,
matching his accepted delta exactly.

**Over-crediting did not move in any of the four club-seasons**, which was
the condition #15 and #16 were held to before shipping — 2% was the agreed
revert line, and it stayed at 0.1–0.4%. The two seasons that improved are
the two that contained the defects (David Huff in 2014, A.J. Cole in 2018);
the two that were already clean came back identical.

### Still open

- **Juan Soto, a small residual** — diagnosed (see above), accepted, not worth
  the regressions the fix caused.
- **Scherzer and Verlander** — both GAP rows, bounded by the
  seasons their own records declare presumed. Not defects; the known limit
  of what the feed can see.
- What remains in the roster gate is thin and scattered rather than
  concentrated: Yankees 2014's worst is now Slade Heathcott at `under=4`,
  Yankees 2018's is Ben Heller at `under=1`. There is no longer a single
  player worth naming as the next bug.
- **Braxton Fulford, +1 day against MLB's rosters, and a further gap against
  Baseball Reference** — finding #17. The +1 is one recall the roster never
  reflects; the B-R gap is on the far side of MLB's own roster data and
  cannot be reached from public sources. Neither is worth a rules change.
- **Elih Villanueva, 0.000 for a one-game career** — finding #20. Same shape
  as Fulford: we match MLB's own rosters exactly (they never list him), and
  the day he certainly earned is not reachable from either public source.
  The only fix would be a new rule flooring credited days at one on the
  strength of the debut date. Not shipped, and worth one day per player.
- Any future rules change needs `SERVICE_TIME_RULES_VERSION` bumped and a
  `--recompute-all` pass; the normal queue only looks for players it does
  not already have. **Schedule the batches clear of 12:00 UTC** — see "A
  long backfill can starve the daily job".

## Validation — the process, and the current number

Every bug in this project was found by a human noticing a number looked
silly. That works at 20 players and fails at 4,000. As of 2026-08-21 there
is a real gate.

### Ground truth exists

`/teams/{id}/roster?rosterType=40Man&date=YYYY-MM-DD` **honours the date**
and returns the roster as it stood, with a per-player status. Verified: the
2012-06-15 Yankees come back as Alex Rodriguez, Andruw Jones and Andy
Pettitte, with zero overlap against today's roster. Service time is days on
an active roster or major league IL, so the thing this project estimates is
directly observable one date at a time.

Rebuilding careers this way is far too expensive (30 clubs × ~186 days × N
seasons). Sampling is cheap: one club-season at a 7-day interval is ~27
calls and yields ~1,100 player-date judgements.

### The numbers (2026-08-21, Yankees, weekly sampling)

| | 2018 | 2014 |
|---|---|---|
| agree | 95.3% | **88.6%** |
| model OVER-credits | 1.3% | **2.6%** |
| model UNDER-credits | 3.4% | **8.7%** |

**2014 fails the gate on both counts, so the mass backfill is blocked.**

Over-crediting — the failure mode behind every earlier embarrassment — is
small in both. The problem is UNDER-crediting, and it is concentrated:

- 2018: 27 of 38 under-credits are Ben Heller alone, on the 60-day IL all
  season, where the roster says accruing and the model credits nothing.
- 2014: 55 of 103 are two players. **Ichiro Suzuki (under=28, agree=0)** was
  on the active roster all year and gets zero days — he arrived by trade in
  2012 and stayed, and "traded" is not a start keyword. **Masahiro Tanaka
  (under=27)** signed as a free agent in January 2014 and went straight onto
  the active roster; "signed free agent" is not a start keyword either.

### The carry-in problem (the main remaining defect)

`build_global_active_intervals()` only ever opens an interval on an explicit
start keyword. A player who is *already* on a roster when the window opens,
or who joins by trade or by signing a major league contract, never gets one —
so he accrues nothing until some future recall or activation happens to fire.

This is worse in the backfill population than in the daily one: veterans and
older eras are exactly where players sit on rosters for years without a
transaction the parser recognises.

`compute_service_time()` still carries a `carry_in_active_first_season`
parameter, currently a documented no-op. This is what it was for.

**Fix 1 (shipped): a major league free agent signing starts the clock.**
Measured on Yankees 2014, before → after:

| | before | after |
|---|---|---|
| agree | 88.6% | 93.7% |
| over-credit | 2.6% | 2.6% |
| under-credit | 8.7% | 3.7% |

Under-crediting more than halved (103 → 43) and over-crediting did not move
at all (31 → 31), which is what you want from a change that only adds
intervals. Tanaka went under=27 → under=2, and Ichiro dropped off the list
entirely — he had re-signed with the Yankees as a free agent, so the same
fix caught him. Minor league deals stay excluded by the explicit
"...to a minor league contract" wording (828 cached rows vs 534 major).

**Fix 2 (shipped): the validator must apply the MLB-club filter.** It was
building intervals straight from the raw feed, so it scored a *different
model than production* — affiliate "activated" rows opened intervals the
real pipeline discards. 2014 again, before → after:

| | before | after |
|---|---|---|
| agree | 93.7% | **96.2%** |
| over-credit | 2.6% | **0.2%** |
| under-credit | 3.7% | 3.7% |

29 of the 31 over-credits were the validator's own artefact. José Ramírez
and Austin Romine disappeared entirely — they were never pipeline defects.

**2014 now passes the gate.** Over-crediting, the failure mode behind every
earlier revert, is down to 0.2%.

The lesson generalises: a measurement that does not run the same code as
production measures the wrong thing, and tuning against it would have meant
"fixing" two players who were never broken.

What remains is under-crediting, still concentrated: David Huff (16),
Shawn Kelley (12), Dean Anna (5), Slade Heathcott (4) — 37 of 43. And in
2018, Ben Heller (27), on the 60-day IL all season where the roster says
accruing and the model credits nothing. That IL case is the strongest
remaining candidate: a player on a major league injured list is accruing by
definition, but an IL placement currently only avoids stopping the clock —
it never starts one, so a player optioned and then moved to the 60-day IL
stays stopped.

**Fix 3 (shipped 2026-08-22): carry-in.**

The original sketch — "if the first transaction seen is a STOP, open the
interval at the window start" — turned out to be too narrow. It does not
catch Verlander at all, because his first transaction is an IL placement,
which is a *start*. The general statement is stronger and simpler:

> **A player is presumed to be on a roster from his major league debut until
> the feed says otherwise.**

That is the exact mirror of `accrual_ceiling`, which already presumes a
player stayed rostered to the end of his last season rather than demanding a
transaction to prove it. The default was asymmetric: presumed-off at the
front, presumed-on at the back.

Implemented as `presume_active_from` in `build_global_active_intervals()`,
surfaced as `presume_active_from_debut` on `compute_service_time()`. The
vestigial `carry_in_active_first_season` parameter is now a deprecated alias
for it rather than a no-op.

**It is ON**, behind one switch — the `PRESUME_ACTIVE_FROM_DEBUT` env var,
honoured by the daily job, the backfill and the roster validator together, so
what the validator scores is what production produces. Set it to `0` to score
the old behaviour; the switch stays precisely because it is what makes the
A/B possible.

*What bounds the over-crediting risk* (the failure mode behind every revert
here): `accrual_floor` blocks the presumption before the debut,
`accrual_ceiling` blocks it after the last season played, and in between any
option, DFA, release or outright closes the interval normally. What is left
exposed is a player who left an MLB roster in a way the feed never recorded —
overwhelmingly a pre-2009 coverage problem, since 2009+ demotions are
reliably present.

**Offline evidence, before the live run.** All eighteen Baseball Reference
figures, as of 2026-01-26, scored both ways. Only three players move at all:

| player | carry-in off | carry-in on |
|---|---|---|
| Justin Verlander | 11.000, far under | 20.090, much closer |
| Max Scherzer | 17.000, under | 17.156, closer |
| Juan Soto | 7.135, close | 7.140, slightly farther |
| *the other 15* | | **byte-identical** |

Total absolute error across the eighteen fell substantially.

The fifteen unchanged players are the property that matters most: where the
feed is complete, carry-in is inert. It only fires where the feed is silent,
which is exactly where the old default was guessing wrong.

Scherzer is the predicted cost, and worth understanding rather than tuning
away. He was optioned down and recalled during 2008; neither move is in the
feed, so carry-in credits his whole 2008 (155 days) instead of the 79 he
earned. An under-credit became a slightly smaller over-credit.

Soto is the one modern player it touches, and the move is small — the
only movement in the well-covered era in either direction. Watch him if
a later measurement suggests carry-in over-credits generally; on this
evidence he is noise.

A tempting refinement, **rejected**: start the presumption at the later of
the debut and the 2009 season, to avoid the sparse era entirely. Measured, it
gives Verlander 17.000 — three years short — and leaves Scherzer unchanged.
It trades a fixed 9-year error for a fixed 3-year one to avoid an 88-day one.

**Whole-population dry run** over all 1,324 cached 40-man players: 27 changed
(2%), 4,336 days added, **0 days removed** — carry-in can only add, and the
run confirms it does. The movers are the right shape: Shea Langeliers
1.547 → 4.134 (Oakland's everyday catcher since 2022), Mitch Spence
0.198 → 1.802. Both read absurdly low before.

**Measured live, 2026-08-22, and it cleared the gate in both eras:**

| | agreement | over-credit | under-credit |
|---|---|---|---|
| Yankees 2014 | 96.5% → **96.8%** | 0.2% → **0.2%** | 3.3% → 3.1% |
| Yankees 2018 | 99.0% → **99.0%** | 0.2% → **0.2%** | 0.8% → 0.8% |

**Over-crediting did not move at all in either season.** That is the number
that decided it — a change that merely inflated figures would have pushed it
up. 2018 is untouched end to end, which is the same result as the reference
players: carry-in fires only where the feed is silent.

The gain looks small here and is enormous on career totals (Verlander,
far under to much closer) for the reason described below: a single-season
roster sample cannot see a defect that lives in the *years before* the
sampled season.

Note why the roster check nearly missed this and the Baseball Reference check
caught it immediately: sampling one club-season makes a carry-in player look
like a handful of missing days, while a career total makes nine years
unmissable. Breadth and independence are different virtues.

Run it: Actions → "Validate Service Time" → rosters.

### Why Baseball Reference is not scraped, and what is done instead

**Asked 2026-08-26: "check Baseball Reference's numbers against all the
players you can." Declined, and worth recording why, because it is a
reasonable-sounding request that will come up again.**

Three separate reasons, and each is sufficient on its own:

1. **B-R's terms prohibit automated extraction.** This is the same line the
   project already drew over player photographs — the service-time figures
   are this project's own reconstruction and defensible as such; someone
   else's data or images republished are not.
2. **It is the project's own recorded decision.** The reference figures are
   hand-entered "both to respect B-R's terms and because a handful of
   hand-checked figures is enough to catch a systemic error."
3. **B-R is not the best oracle available anyway.** Finding #17 measured it
   sitting **above MLB's own roster endpoint** on Braxton Fulford. The
   likeliest reading is that B-R has the official MLBPA ledger — the
   unpublished thing this project exists to approximate. Tuning toward B-R
   past the point where MLB's own rosters agree would be tuning toward a
   source we cannot see and cannot check.

**What is used instead: MLB's historical 40-man rosters, swept wide.** They
are free, unlimited, sanctioned, and give day-level truth rather than a career
total. `validate_against_rosters.py` now takes comma-separated `--team` and
`--season` lists and crosses them, caching each player's transactions across
the whole sweep, so dozens of club-seasons cost one fetch per player.

**And it classifies the errors rather than only counting them.** A summary
saying "0.4% over-credited" names no rule to change, which is where every
previous round stalled. Each disagreeing player-date is labelled by the roster
move on either side of it — Fulford's disputed day reads
`recalled+0d / optioned-1d` — and the labels are counted. A shape that
dominates is a candidate rule. **A long tail of singletons is not**: it is the
residue of a feed that does not record everything, and chasing it is precisely
how findings #4, #5 and #10 shipped plausible rules that measurement then
refused.

**For widening the independent check, effort is the constraint, so spend it
well.** `make_reference_worksheet.py` picks the players whose figures would
actually discriminate: on a 40-man, complete history (a player with missing
seasons scores GAP and so cannot fail), ranked by *churn* — the number of
roster moves the parser had to classify — and spread across service-time bands
and debut eras. Aaron Judge matching exercises almost none of
`service_time.py`; Rob Zastryzny with 81 moves exercises option boundaries,
DFA, outright, waiver claims, trades and IL transitions at once. `--json`
emits rows prefilled with everything except the figure itself.

### Never hardcode what the data can tell you

The first version of the roster validator hardcoded status codes and got
`RM` wrong — guessed "restricted list, accruing"; it is what an **optioned**
player gets, and there is no `OPT` code in the feed at all. A fifth of the
sample was inverted and it reported 23.3% under-crediting that did not
exist. Agreement went 76.7% → 95.3% once fixed.

That is the same failure as DFA-as-a-stop, free-agency-as-a-stop, and the
2009 cutoff: **a plausible belief about MLB's vocabulary, encoded, wrong.**

So codes are now calibrated per run from evidence. The lever needs no
external data: *a player cannot earn major league service time before his
major league debut*, so any code seen before a player's `mlbDebutDate`
cannot mean accruing. Only `A` and the injured-list shape (`D7`/`D10`/`D15`/
`D60`) are assumed a priori. Anything unclassified is excluded from the
comparison and its share is reported, so a partial mapping cannot quietly
skew the result.

Apply the same instinct to any new rule: prefer a check the data can settle
over a belief about what MLB means.

### Gate status (2026-08-27, rules version 5 — CURRENT)

Same twelve club-seasons, same 13,678 judgements across 562 players:

```
AGREE        13,516  (98.8%)   was 13,511
MODEL OVER       37  ( 0.3%)   was 42
MODEL UNDER     125  ( 0.9%)   unchanged
```

**Strictly better and nothing regressed**: five over-credits became
agreements, under-crediting did not move a single judgement, and no
club-season got worse. That is the only shape a rule which can only *close*
an interval is allowed to have.

**Baseball Reference under v5: 17 passed, 0 failed, 2 known gaps** — identical
to v3 and v4. Scherzer and Verlander remain the two GAP rows; no
complete-history player moved.

What v5 did NOT fix, and why that is correct: Nick Maronde still reads
`over=12, agree=0` on the same `traded / recalled` shape. The rule only trims
the interval the arrival itself *opened*, and his was already open when the
trade happened — so `start == arrival` is false and nothing is touched. That
conservatism is what protects Caleb Ferguson's Tommy John year, and the price
is that trades into an already-open interval stay uncorrected. Widening it is
the same broad-rule trap; do not, without roster truth on the specific
players.

### Gate status (2026-08-26, rules version 4 — superseded by v5 above)

Twelve club-seasons in one sweep (Cleveland, Yankees, Tampa Bay x 2011, 2014,
2018, 2022), 13,678 player-date judgements across 562 players:

```
AGREE        13,511  (98.8%)
MODEL OVER       42  ( 0.3%)
MODEL UNDER     125  ( 0.9%)
```

The four gate club-seasons, v3 → v4:

| | v3 | v4 |
|---|---|---|
| Cleveland 2011 | 99.9% / 0.1% / 0.0% | **100.0% / 0.0% / 0.0%** |
| Yankees 2014 | 99.1% / 0.2% / 0.8% | 99.1% / 0.2% / 0.8% |
| Yankees 2018 | 99.8% / 0.1% / 0.1% | 99.8% / 0.1% / 0.1% |
| Tampa Bay 2022 | 98.7% / 0.4% / 0.9% | **98.9% / 0.2% / 0.9%** |

**Over-crediting did not rise anywhere, and fell where finding #19 fired.**
Cleveland 2011 is now perfect — 1,083 judgements, not one wrong. Tampa Bay's
over-crediting halved. The two that contained no claim-then-recall came back
byte-identical, which is what a narrow rule should do.

**Baseball Reference under v4: 17 passed, 0 failed, 2 known gaps** — identical
to v3; Scherzer and Verlander remain the two GAP rows, both bounded by their
own declared presumed seasons. No complete-history player moved, which is the
regression detector reporting no regression.

The other eight club-seasons in the sweep, for context: Yankees 2011 and Rays
2014 also came back perfect; the worst is Cleveland 2022 at 94.7% (0.9% over,
4.4% under), driven by Carlos Vargas and Cody Morris alone.

### Gate status (2026-08-26, rules version 3 — superseded by v4 above)

| | agree | over-credit | under-credit |
|---|---|---|---|
| Cleveland 2011 | **99.9%** | 0.1% | 0.0% |
| Yankees 2014 | **99.1%** | 0.2% | 0.8% |
| Yankees 2018 | **99.8%** | 0.1% | 0.1% |
| Tampa Bay 2022 | **98.7%** | 0.4% | 0.9% |

These supersede the 2026-08-25 figures below, which were measured before the
validator applied finding #15 and so scored a model the site does not publish.
The correction moves agreement **up** in the two seasons it touches and leaves
over-crediting identical in all four — the old numbers were pessimistic, which
is the safe direction for a gate to be wrong in, but they were still wrong.

Findings #15 and #16 shipped together. Over-crediting is flat across all
four; under-crediting fell by two thirds in the two seasons that had any,
and the two that were already clean came back byte-identical. Worst
remaining players are Slade Heathcott (`under=4`, 2014) and Ben Heller
(`under=1`, 2018) — nothing concentrated enough to name as the next bug.

### Gate status (2026-08-25, first v3 run — superseded, see above)

| | agree | over-credit | under-credit |
|---|---|---|---|
| Cleveland 2011 | 99.9% | 0.1% | 0.0% |
| Yankees 2014 | 98.8% | 0.2% | 1.0% |
| Yankees 2018 | 99.8% | 0.1% | 0.1% |
| Tampa Bay 2022 | 98.6% | 0.4% | 1.0% |

### Gate status (2026-08-23, after the rules-version-2 recompute)

| | agree | over-credit | under-credit |
|---|---|---|---|
| Cleveland 2011 | **99.9%** | 0.1% | 0.0% |
| Yankees 2014 | **96.8%** | 0.2% | 3.1% |
| Yankees 2018 | **99.1%** | 0.1% | 0.8% |
| Tampa Bay 2022 | **98.6%** | 0.4% | 1.0% |

What remains is under-crediting, still concentrated in a handful of players
rather than spread thin: David Huff (16 of Yankees 2014's 36, `agree=0`),
Shawn Kelley (8), A.J. Cole (8 of Yankees 2018's 9), Josh Lowe (6) and Luke
Raley (5) on the 2022 Rays. Over-crediting — the failure mode behind every
revert in this project — is 0.1-0.4% across all four.

### Gate status (2026-08-21, before findings #13 and #14)

| | agree | over-credit | under-credit |
|---|---|---|---|
| Cleveland 2011 | **99.9%** | 0.1% | 0.0% |
| Yankees 2014 | **96.8%** | 0.2% | 3.1% |
| Yankees 2018 | **99.0%** | 0.2% | 0.8% |
| Tampa Bay 2022 | **98.6%** | 0.4% | 1.0% |

Tampa Bay was 97.8% / 1.1% before the same-date fix (finding #10); Yankees
2014 came back byte-identical, which is what a fix for a defect that season
did not have should do.

All with carry-in on, 2026-08-22. Four club-seasons, three organizations,
three decades. Cleveland 2011 is the best result the project has produced:
one wrong judgement in 1,083.

**The Yankees-only sample was optimistic about over-crediting.** Tampa Bay
2022 comes in at 1.1%, five times the 0.2% both Yankees seasons showed —
still inside the gate, but the honest figure for over-crediting is nearer
1% than 0.2%. The Rays option players relentlessly, which is exactly the
traffic that exposes it (Ben Bowden over=4/agree=0, Luke Bard over=3).
Sampling one club had been flattering the number; this is why the gate asks
for more than one.

**Both pass comfortably** (≥95% agreement, ≤2% over-crediting), in two
different eras — 2014 for "disabled list" wording, 2018 for "injured list".
Tests green at 52.

2018 is 11 wrong judgements out of 1,116. The IL fix took it from 96.5% to
99.0% and Ben Heller from under=27 to under=1. Notably it touched 20% of
players and added 15,029 days while over-crediting stayed flat at 0.2% —
a change that was merely inflating numbers would have pushed that up.

Over-crediting, which caused every revert on 2026-08-21 (20-year phantom
careers, 246 of 500 retired players over 15 years), is down to 0.2%.

**The remaining error is under-crediting and it is one known case.** Ben
Heller is 27 of the 37 under-credits in 2018: on the 60-day IL all season,
where the roster says accruing and the model credits nothing. A player on a
major league injured list accrues by definition, but an IL placement
currently only *avoids stopping* the clock — it never *starts* one. So a
player who is optioned and then moved to the 60-day IL stays stopped.

That fix is now shipped and measured (see above): 2018 went 96.5% → 99.0%,
2014 went 96.2% → 96.5%.

What is left is small and concentrated in 2014: David Huff (16 of 39
under-credits, agree=0), Shawn Kelley (8), Dean Anna (5), Slade Heathcott
(4). Huff is the only one worth a look — he was claimed off waivers and
bounced between clubs mid-season, so he is probably a waiver-claim
carry-in case rather than a new class of bug.

### The first independent check (2026-08-22)

Eighteen Baseball Reference figures are in — the first numbers in this
project checked against a source that is not MLB's own transaction feed.
All are the 01/26 snapshot, compared against what the model computes as of
2026-01-26.

*(The per-player table was removed: listing our figure next to a "match" verdict would reveal Baseball Reference's own numbers. The original comparison is kept only in git history.)*

**Eight are exact and all sixteen non-gap figures land within two days**,
across careers of six to fifteen years. Verdict: 16 passed, 0 failed, 2 known
gaps. That is the first evidence for this project's math that does not come
from MLB.

Both gaps are the model's own `missing_seasons` flag doing its job — each
reads low by roughly the seasons it already declares it cannot see. The
validator scores three ways for this reason: `ok`, `GAP` (low, with
`missing_seasons > 0`) and `FAIL`. Reading *high* is always a FAIL, since
missing history cannot inflate a figure.

**Do not tune against offline numbers.** These were first computed in the
sandbox from the transaction cache with *estimated* season windows
(Mar 28 – Oct 1), because the sandbox cannot reach the API. That put José
Ramírez at +8 and made him look like the one modern outlier worth chasing.
With real season windows he is −1, and the residuals collapse to ≤2 days
across the board. The estimate was the error, not the model.

Also note a matching total is weaker evidence than it looks — errors in
opposite directions cancel. The roster check compares day by day and catches
that; the two checks are complementary and neither replaces the other.

**How to read the B-R page.** There is no per-season `s.YYYY` column — that
was a wrong assumption baked into the first version of this file and the
validator. B-R shows a single dated snapshot in the bio block, e.g.
"x.yyy (01/26)". `as_of` on every row is therefore one offseason date
(2026-01-26), which works because **service time does not accrue between the
World Series and Opening Day** — the exact day need not match B-R's label.

All 19 rows now carry a figure.

#### Verlander is not a pre-2009 problem — he is the carry-in problem

The tempting read is "pre-2009 debut, thin coverage, expected." It is wrong,
and the size of the gap is what gives it away: his 2005-2008 seasons are
worth about 3.5 years, but he is short by 9.

His first major-league transaction of any kind is **2015-04-08** — a disabled
list placement. There is nothing before it. He was on Detroit's roster
continuously from 2006, never optioned, never DFA'd, never released, and not
injured until 2015, so the feed has no reason to say anything about him. Six
of his ten invisible seasons (2009-2014) sit squarely inside the era where
coverage is known to be good.

`build_global_active_intervals()` only ever opens an interval on an explicit
start, so he accrues nothing until that 2015 IL placement fires. 2015-2025 is
eleven seasons at the 172-day cap = 11.000 exactly, which is what we print.

This is the carry-in defect described above, now measured on a single player:
**9 years.** It is worst exactly where it is least visible — durable veterans
who sit on a roster for a decade without a transaction the parser recognises.
The roster validator only sampled Yankees 2014 and 2018, single seasons where
a carry-in player looks like a handful of missing days; a career total makes
it unmissable. That is the argument for this check existing.

The fix and its risk are unchanged from the carry-in note above: opening the
interval at the window start when the first transaction seen is a stop (or,
for Verlander, when a player has a debut but no transactions for years after
it) would credit him correctly — but `accrual_floor` is the only thing
stopping the same rule from crediting a career minor leaguer for every year
between his cup of coffee and his next recall. Over-crediting caused every
revert in this project. Measure it on Yankees 2014 + 2018 before believing it.

### Reading the reference check after carry-in

Turning carry-in on flipped the sign of the two known gaps, and the
validator's verdict rule had to catch up. Live, 2026-08-22:

| player | before carry-in | after |
|---|---|---|
| Justin Verlander | 11.000, far under | 20.091, now over |
| Max Scherzer | 16.169, under | 17.152, now over |

The old rule said reading HIGH is always a failure, on the reasoning that
missing history cannot inflate a figure. **Carry-in makes that premise
false**: those seasons are now credited, so a presumption can over-credit as
easily as the old default under-credited. Same limitation, opposite sign.

The rule now judges a `missing_seasons > 0` player in either direction, but
bounded — the presumption cannot be wrong by more than the seasons it
presumes, so beyond `missing_seasons × 172` it is a real failure. A player
with complete history is held to the tolerance both ways, and those sixteen
are what actually guards against regressions.

#### Juan Soto: a small residual, diagnosed and accepted

He is the only complete-history player outside tolerance, and the cause is
exact: **MLB's `mlbDebutDate` for him is 2018-05-15, but the feed says his
contract was selected on 2018-05-20.** The 05-15 row is a plain "assigned
to", with no start wording. B-R counts from the 20th; we accrue from the
debut date.

**The obvious fix was tried and measured, and is harmful.** Scoping carry-in
so it never overrides a start the feed can see:

| | before | after |
|---|---|---|
| Juan Soto | small residual | **unchanged** — his 05-15 row is not a start |
| Jacob deGrom | close | **much farther under** |
| Shohei Ohtani | exact | **much farther under** |

deGrom and Ohtani were already on a roster before their first debut-season
*start* transaction fired, so deferring to it threw away the front of their
first year. Reverted. This is the same shape as the free-agency stop keyword
and the minor-league-activation stop: a plausible rule, measured, wrong.

Recorded instead as `accepted_delta: 6` on his reference row, with the
diagnosis in a `note`. It is compared **exactly**, not as a widened
tolerance — if the residual drifts, the row fails again.

### Super Two, computed rather than guessed (2026-08-22)

This was a documented limitation for a good reason. The rule is not a fixed
threshold:

> at least two but less than three years of service, **86+ days in the
> immediately preceding season**, and **ranked in the top 22%** by total
> service of the class of players with two-to-three years.

"Top 22% of the class" needs the whole class, which MLB does not publish, so
the code flagged candidates on a flat 86-day proxy and said it was not
authoritative.

**Completing the database ended that.** 5,568 players each carrying a season
breakdown *is* the league-wide population. `scripts/super_two.py` computes
the class and the boundary directly, for any past season, with no extra API
calls:

| season | cutoff | class | top 22% |
|---|---|---|---|
| 2025 | **2.136** | 206 | 45 |
| 2024 | 2.128 | 201 | 44 |
| 2023 | 2.126 | 177 | 38 |
| 2022 | 2.130 | 187 | 41 |
| 2021 | 2.112 | 226 | 49 |

These land in the band where reported cutoffs have historically fallen, with
no tuning of any kind. **That is encouraging and it is not evidence** — every
serious bug here has been a plausible belief that landed where someone
expected. `data/reference_super_two.json` takes published cutoffs by hand,
same as the Baseball Reference file, and is the only thing that can settle
it. Actions → "Validate Service Time" → super-two.

**Two different questions, and the code answers the second.** The 2025 cutoff
is a historical fact about a class that has since moved on — those players
are mostly past 3.000 now, and flagging them today would report a decision
already made. What a reader wants is "is this player on track?", which is a
projection: current service time compared against the most recent measured
boundary. The threshold has moved 2.112–2.136 over five years, so a player
within a few days of it could land either side. Still far better than a flat
86-day proxy.

The 86-day condition is now checked *exactly* from the season rows, in its
correct role — a second test on top of the ranking, not the whole rule.

**Which season the 86 days are counted in matters**, and the first version
got it wrong. The rule says "the immediately preceding season" — preceding
the offseason where eligibility is decided. For a projection about the NEXT
offseason that is the season being played now, not the one the cutoff came
from.

Anthony Kay is the case that exposed it (spotted by the owner): 2.155 and on
a 40-man, above the 2.136 line, but not flagged. His breakdown says why — he
sat at 2.004 after 2023, accrued **nothing** in 2024 or 2025, then came back
for 151 days in 2026. Tested against 2025 he has zero days and fails; tested
against 2026 he clears 86 comfortably, which is the right answer to "is he
on track".

`qualifying_season()` now picks the season being played, falling back to the
reference season early on — in April nobody has 86 days yet, and switching
then would empty the list rather than project it. Which season is far enough
along is *measured* (has anyone reached 86 days in it?) rather than assumed
from the calendar. Six players moved, all correctly:

| | 2025 | 2026 | |
|---|---|---|---|
| Anthony Kay | 0 | 151 | added |
| Ron Marinaccio | 31 | 137 | added |
| José Herrera | 157 | 0 | dropped |
| Josh Winckowski | 130 | 0 | dropped |
| Bo Naylor | 172 | 45 | dropped |
| Logan Allen (671106) | 172 | 60 | dropped |

**A mid-season consequence to accept:** Logan Allen at 60 days could still
cross 86 before the season ends, so the flag is not his final answer — it
flips on the day he crosses. That is the honest behaviour for a live
projection, and it resolves exactly once the season is over.

`latest_complete_season()` was fixed alongside for the same reason: it
returned `today_year - 1` unconditionally, which goes stale every offseason
and would quietly publish a cutoff a full season out of date. It now checks
whether anyone has reached the 172-day cap in the current year.

*Two Logan Allens, both Cleveland pitchers.* The first pass at this diff
keyed on name and printed the wrong one's figures (1.079, not even in the
band). Same collision as the two Luis Perdomos — **never key this dataset by
name.**

**`--recompute-derived`** was added alongside: reload the stored database,
redo the derived post-passes (Super Two, index, profiles) and rewrite the
published files, with no API calls. A change to how something is *derived*
from records that are already correct does not need half an hour of
re-fetching.

### 10. Same-date transactions: the stop wins

**Found 2026-08-22 by probing Ben Bowden**, who scored `over=4 agree=0` on
Tampa Bay 2022 while his stored record credited him 0 days that season. Both
numbers came from the same code. What differed was the order two rows
arrived in:

```
2022-03-31  STOP   Colorado Rockies optioned LHP Ben Bowden
2022-04-29  START  Tampa Bay Rays claimed LHP Ben Bowden off waivers
2022-04-29  STOP   Tampa Bay Rays optioned LHP Ben Bowden to Durham Bulls
```

Walked start-first: the start opens an interval, the stop closes it at
04-28, zero days. Walked stop-first: the stop is a no-op (he was already
optioned in March), the start opens an interval, and **nothing ever closes
it** — 160 phantom days to the end of the season.

`sorted(..., key=lambda t: t.date)` is stable, so which happened was decided
by the order the API listed two rows in. Measured directly: **0 days vs 160,
same player, same code.**

Intervals are now built from transactions **grouped by date**, and when a
date carries both a start and a stop, **the stop wins** — the player ends
that day off the active roster.

**A rejected rule, recorded so it is not retried.** The first fix treated a
same-date pair as a *wash*, leaving the player in whatever state he was
already in. It reads well — claimed-then-optioned never reaches the roster,
optioned-then-recalled never leaves it — and it is wrong where it matters
most. Of 223 same-date pairs in the cached histories, 212 end in an option,
a DFA or an outright:

| count | start | stop |
|---|---|---|
| 127 | activated from the IL | optioned |
| 61 | claimed off waivers | optioned |
| 32 | recalled | optioned |
| 24 | contract selected | optioned |

A player activated off the IL is *already accruing*, so "unchanged" keeps
him accruing straight through an option — and that is the commonest pair of
the four. Measured across the cache the wash rule **added 5,623 days**.
Stop-wins only ever removes them.

*Measured, old walk → stop-wins, over all 1,324 cached players:*

| | |
|---|---|
| players changed | 48 (3.6%) |
| days removed | **1,512** |
| days added | **0** |
| reference players moved | **none** (total residual 203 → 200) |

The cost is a genuine paper move — optioned and recalled the same day,
never actually leaving — which now reads as a stop. Rare, and in the safe
direction.

**This is what the Rays' 1.1% over-crediting was.** They churn players, so
same-day claim-and-option happens constantly; the Yankees seasons barely saw
it. The gate asking for more than one club is what surfaced it.

*Measured live after the fix:* Tampa Bay 2022 **97.8% → 98.6%** agreement,
over-crediting **1.1% → 0.4%**, with Bowden, Luke Bard and Angel Perdomo all
gone from the worst-players list. Yankees 2014 came back **byte-identical**.

### 11. Carry-in must anchor on the debut, not on the floor

**Found 2026-08-22 while auditing the database before a full recompute.**
34 players had no `mlbDebutDate` at all — they have never appeared in a
major league game — and were credited service time anyway. Robinson Ortiz
read **8.124 years**. Leandro Lopez, signed 2021-01-15 and still without a
debut, read 5.000. Across the 34: **29,112 days, 169 player-years, all of it
phantom.**

The cause is two reasonable decisions colliding. `accrual_floor` falls back
to a player's earliest major-league-club transaction when he has no debut
date — sensible on its own, and there to stop crediting anyone from his
college days. Carry-in then presumed he was on a roster from the floor. For
a prospect that floor is the day the club signed or drafted him, so the
presumption ran from his signing to today.

Carry-in now anchors on the **debut date specifically**, never on the
floor's fallback. The two are the same date for anyone who has played; for
anyone who has not, there is no major league service time to presume.

All 34 are on 40-man rosters, so the daily job clears them; no backfill
needed for this one.

*The general lesson, again:* the guard that made the fallback safe
(`accrual_floor` blocks pre-debut accrual) stopped being a guard the moment
carry-in started treating the floor as a starting gun rather than a wall.

### 12. An inferred season needs something to corroborate it

**Found in the same pre-backfill audit.** Carry-in presumes a player is on a
roster from his debut until the feed says otherwise. For a player whose feed
is silent for years, that presumption had nothing bounding it at all.

Erick Almonte debuted in 2001, played about thirty major league games, and
has no transaction of any kind until 2011. He was credited **2005 through
2010 at the full 172-day cap** — six consecutive seasons with no stat line
and no transaction in any of them — for **6.064 years**.

Measured across the database: **57 players, 112 seasons, 19,264 days — 112
player-years.** By year:

| 2005 | 2006 | 2007 | 2008 | 2009 | 2010 |
|---|---|---|---|---|---|
| 57 | 27 | 16 | 7 | 4 | 1 |

A season is now credited nothing when **all three** hold: no transaction is
dated inside it, MLB's own year-by-year splits show no appearance in it, and
the only reason he looked active was an interval carried or presumed in from
elsewhere.

**This is evidence-based, not era-based**, and the distinction matters given
finding #1. Nothing in the rule mentions a cutoff year; 96% of what it
removes falls in 2005-2008 because that is where evidence is thinnest, which
is a *result* rather than an assumption. Verlander and Scherzer keep every
presumed season — their splits place them on a club in all of them —
and **no reference player moves at all** (total residual unchanged at 200
days).

The accepted cost is a player who spent a whole season on the injured list
without one dated transaction. Rare enough that it does not appear in the
modern era at all: one season in 2010, four in 2009, none after.

### 13. Finding #6 was real: the clock does bridge a gap spent in the minors

**Confirmed 2026-08-22 by probing Aaron Sanchez.** Finding #6 above — a
player's clock running through years he spent outside MLB — was marked
"LIKELY NOT REAL" and superseded. It is real. It was being looked for in the
wrong place.

His accrual interval, live:

```
2022-10-03 .. 2026-09-27      <- four years, one open interval
```

He last pitched in the majors in 2022. What the feed shows since:

```
2024-08-06   Buffalo Bisons released RHP Aaron Sanchez
2026-01-27   Kansas City Royals signed him to a MINOR LEAGUE contract
2026-06-23   Omaha Storm Chasers released RHP Aaron Sanchez
```

**Both releases are by minor league clubs**, so the MLB-club filter drops
them and nothing ever closes his interval. The Kansas City row survives the
filter — it names a major league club — so `career_end`, which fell back to
"his last transaction of any kind", landed in 2026 and the ceiling never
bit.

The ceiling was doing exactly what it was written to do. The fallback under
it was wrong: **a minor league signing is not evidence of a major league
roster spot.** It now asks when the feed last put him on one, from two
sources already fetched:

* the last season his year-by-year splits show an appearance
* the last transaction that is actually a roster event — a start or a stop —
  which still covers a man who was rostered without appearing

`lastPlayedDate` remains authoritative when the API supplies it; this only
replaces the fallback for the 1,058 non-rostered players who lack it.

**Scope is not measurable from the stored data**, because the stored data
has the same blind spot: Sanchez's 2026 season reads `src: "read"` on the
strength of that minor league signing. At most 218 players are affected (the
non-rostered players still accruing in the current season); the recompute
will produce the real figure. No reference player can move — all nineteen
are on a 40-man, and the ceiling only applies off it.

### 14. A Rule 5 return does not close the clock

**Found 2026-08-23 by probing Christian Cairo**, who read 172 days — a full
credited year — for a 2025 season he spent entirely in the minors.

```
2024-12-11  mlb  START  Atlanta Braves activated SS Christian Cairo.
2024-12-11  mlb    .    Atlanta Braves purchased contract of SS Christian Cairo
                        from Cleveland Guardians in the Rule 5 Draft
2025-03-20  mlb    .    SS Christian Cairo returned to Cleveland Guardians
                        from Atlanta Braves.
```

The Rule 5 selection opens an interval with "activated". Being **returned**
to his original organization is phrased with a verb the parser did not know,
so nothing closed it and the interval ran to the horizon. The roster probe
confirms it independently: he was on nobody's 40-man on any of 28 sampled
dates in 2025.

**The direction was measured, not assumed** — the lesson of findings #4, #5
and #10, where a plausible reading of MLB's vocabulary was encoded and was
wrong. Of the 53 `returned to` rows in the 65,109-row cache:

| count | shape | meaning |
|---|---|---|
| 18 | returned to an MLB club **from an MLB club** | Rule 5 return |
| 34 | returned to a minor league club **from MLB** | assignment ends |
| **0** | returned to an MLB club **from a minor club** | would be a START |

In every one the player *leaves* the club named after "from". There is no
case in the corpus where this wording puts a player **on** a major league
roster, so it is unambiguously a stop. A negative lookahead keeps it off
`returned to the active roster`, which is a start — no such row exists today,
but the two readings are one word apart.

**Measured live, rostered population, before → after:**

| | |
|---|---|
| players changed | 34 of 1,360 (2.5%) |
| credited days removed | **1,823** |
| credited days added | **0** |

Brewer Hicklen 2.060 → 0.035, Jacob Latz 4.167 → 2.145, Brendon Little
3.049 → 2.011, Cairo 1.000 → 0.002. Only-removes is the expected shape for a
rule that can only *close* an interval, and the opposite of the reverted
fixes in #4 and #5, which both added days.

⚠️ **Two measurement traps hit while confirming this**, both worth avoiding
again:

1. The first sandbox pass reported **zero** players changed. The script
   filtered transactions with a regex for nested `"id"` keys, but the cache
   stores `team_id` / `from_team_id` / `to_team_id` **flat**, so every row was
   dropped and every player fell through as having no transactions. Use
   `_involves_mlb_club` from the pipeline, never a hand-rolled filter.
2. The sandbox predicted 3,337 days removed; the pipeline removed 1,823. Both
   are right. The sandbox summed **raw interval days**; the pipeline credits
   only days inside a season window, capped at 172. Interval days and
   credited days are not the same unit — compare like with like, or compare
   only the *direction*.

### 15. RESOLVED: roster time before a player's first game is discarded

**Shipped 2026-08-25 as rules version 3.** The finding as originally written
follows; the rule that fixed it, and its measurement, are at the end.


**Found 2026-08-23 by probing Daniel Fields**, surfaced by
`report_debuted_but_empty()` after the rules-version-2 recompute. He debuted
2015-06-04 and reads **0.000**. His 2015:

```
2015-06-02  mlb  START  Detroit Tigers recalled Daniel Fields from Toledo Mud Hens.
2015-06-04  mlb  STOP   Detroit Tigers optioned CF Daniel Fields to Toledo Mud Hens.
```

He was on the roster from 06-02 and earned two or three days. He is credited
none, and `build_global_active_intervals` returns no intervals at all.

**The cause is not `accrual_floor`.** Relaxing the floor changes nothing,
because carry-in drops the transaction before the builder ever sees it:

```python
if t.date <= horizon_end
and (presume_active_from is None or t.date >= presume_active_from)
```

Every row dated before the debut is filtered out. That guard is right for a
pre-debut **stop** — the reason it exists — but it also discards the
**start** that actually put him on the roster.

**Prevalence is high and the cost per player is small.** Of the 1,331 cached
rostered players with a debut date, **744 (56%) have an MLB roster start
before their debut**, almost always one day before:

```
A.J. Puk            debut 2019-08-21   selected 2019-08-20   (+1d)
Andrew Vaughn       debut 2021-04-02   selected 2021-04-01   (+1d)
Alec Burleson       debut 2022-09-08   recalled 2022-09-07   (+1d)
```

Service time is roster time, not playing time, so each of those days is
genuinely owed. It only becomes visible as a **zero** when the whole stint
falls before the first game, as Fields's did.

⚠️ **The obvious fix is dangerous and must not be shipped without
measurement.** Moving the floor back to the earliest pre-debut start would
have used this row for Andrew Vaughn:

```
2019-06-28   Chicago White Sox signed 1B Andrew Vaughn.
```

His draft signing, two years before his debut, named an MLB club and reads
as a start. That is finding #2 all over again, and the debut floor is
precisely what stops it.

A safe fix has to distinguish a roster move (selected / recalled /
activated) from a signing, and probably bound how far before the debut it
will reach. Both are heuristics with magic numbers, which is the shape of
every rule this project has had to revert. **Measure on the cached
population before believing any of it**, and note that the Baseball
Reference residuals are currently mixed (±1-2 days, 8 exact), *not* a clean
systematic under-credit — so whatever is happening is not simply "everyone
is short by a day".

Two players currently read 0.000 because of this, both reported by
`report_debuted_but_empty()`: Elih Villanueva and Daniel Fields.

#### The rule, and why it is narrower than the mechanism

`roster_start_before_debut()` in `service_time.py` moves `accrual_floor`
back to the earliest transaction before the debut that is **both** a roster
move and inside a bounded window:

```python
PRE_DEBUT_ROSTER_WINDOW_DAYS = 45
_ROSTER_MOVE_RE = (selected/purchased the contract | recalled | activated
                   | reinstated | added to the active roster
                   | returned to the active roster | claimed off waivers)
```

Two guards, and both are load-bearing:

* **A signing is not a roster move.** This is what stops Andrew Vaughn's
  2019 draft signing — the trap recorded above — from reaching back two
  years. `signed`, `assigned to`, `drafted` and `traded` are all absent from
  the pattern on purpose.
* **45 days.** A club selects a contract a day or two before the debut, not
  a season before. The window is deliberately far wider than the +1d that
  744 of 1,331 players actually show, so it is a backstop rather than a
  tuning knob: nothing in the cached population sits between 45 days and a
  year, so the exact number is not a magic constant the result depends on.

`compute_service_time()` derives `presume_active_from` from `accrual_floor`,
so carry-in and the floor move together — the guard that was discarding the
start now no longer sees it as pre-debut.

**Measured, rostered population, before → after:** the rules-v3 recompute
credited about 2,900 days across the two rules together, and every one of
them is on the *front* of a career. Daniel Fields reads 0.002.

⚠️ **This paragraph used to claim Elih Villanueva was fixed to 0.001 too.
That was never true of the published data** — see finding #20. He has read
0.000 at every commit from 2026-08-22 onward, through rules v2, v3, v4 and
v5. Finding #15 cannot reach him: his contract was selected *on* his debut
date, not before it, so there is no pre-debut roster move for
`roster_start_before_debut()` to move the floor back to. The claim was
recorded without checking it against the file.

⚠️ **A measurement trap hit while confirming this, worth recording.** The
first check compared yesterday's published file to today's, saw all nine
exact Baseball Reference players at +1, and concluded the rule was
over-crediting by a day league-wide. **It was not.** The two files were
generated a day apart and *every accruing player gains a day* in between.
The proof is in the split: accruing players had median +1 (764 of them
exactly +1), non-accruing players median 0 (3 at +1, i.e. the real movers).
Never diff two data files generated on different days and read the
difference as a rules change — recompute both under the same `horizon_end`,
or diff only the non-accruing population.

**The independent check is what settled it.** Under v3 the Baseball
Reference comparison went from 9 exact to **12 exact of 17**, with the
remaining five all landing within a day. Total absolute residual across the
seventeen complete-history players: **11 days → 4 days.** That is the shape a
correct front-of-career fix should have — it moves players toward B-R rather
than uniformly up.

### 16. RESOLVED: a trade is invisible to the parser

**Shipped 2026-08-25 as rules version 3, alongside #15.** The finding as
originally written follows; the rule and its measurement are at the end.


**Found 2026-08-24 by probing David Huff**, the largest single error left in
the roster gate — 16 of Yankees 2014's 36 wrong judgements, with `agree=0`:
the model never once agreed with the roster about him.

```
2014-06-06  mlb  STOP   San Francisco Giants designated LHP David Huff for assignment.
2014-06-11  mlb    .    San Francisco Giants traded LHP David Huff to New York Yankees for cash.
```

The DFA closes his interval on 06-05. The trade that put him on the Yankees
is not a start keyword, so nothing reopens it, and he is credited nothing for
a season MLB's own roster shows him **active** (`A`) on every sampled date
from 06-14 to 09-27.

CLAUDE.md already noted this shape for Ichiro in 2012 — "he arrived by trade
and stayed, and *traded* is not a start keyword" — where it was masked
because he later re-signed as a free agent and that *is* a start. Huff has no
such second event, so it is fully exposed.

**Measured over the 65,160-row cache:**

| | |
|---|---|
| `traded` rows | **1,258**, across 751 players (over half the rostered population) |
| surviving the MLB-club filter | 1,239 |
| currently read as a start | **0** |
| currently read as a stop | **0** |

So 1,239 roster-relevant rows are invisible to the parser entirely.

⚠️ **"traded = START" is NOT a safe rule**, and the measurement says why.
Of those rows, grouped by what happened in the ten days before:

| | |
|---|---|
| after a DFA — a start is correct (Huff's shape) | 166 |
| after an option — a start is **wrong**, he goes to the new club's minors | 60 |
| neither | 1,013 |

A blanket start keyword fixes the 166 and breaks at least the 60. The 1,013
depend on what state the player was in, which this measurement does not
resolve — a trade of an already-active player is a harmless no-op, a trade of
an outrighted one is not. So the damage is *at least* 60 and not bounded by
it.

The distinction that matters is **why the clock was stopped**: a DFA'd player
who is traded joins the new club's 40-man, an optioned player who is traded
reports to the new club's affiliate. `build_global_active_intervals` tracks
only active/not-active, not the reason, so a correct rule needs the state
machine to carry the last stop's *kind*. That is a real change, and it needs
`SERVICE_TIME_RULES_VERSION` → 3, a full recompute and a re-run of both
gates.

**Direction is under-crediting**, which is the safe side, and the gates pass
without it — so this is the best-understood remaining defect rather than an
urgent one. It is worth batching with finding #15, since both need the same
recompute.

#### The rule: a trade restarts the clock only after a DFA

The measurement above says a blanket start keyword is wrong, and it names
the distinguishing fact — **why the clock was stopped**. So the interval
walk now carries that:

```python
last_stop_kind = None          # "dfa" | "other" | None
...
if has_stop:
    last_stop_kind = "dfa" if any(_DFA_RE.search(r.description) for r in rows) else "other"
    ...close the interval...
elif has_start:
    if active_since is None: active_since = day
elif has_trade and active_since is None and last_stop_kind == "dfa":
    active_since = day         # Huff's shape: DFA'd, then traded onto a 40-man
    last_stop_kind = None
```

Note the `elif` chain: a trade is consulted **only** when the date carries
neither a start nor a stop, so it can never override an explicit roster
move on the same day, and stop-wins (finding #10) is untouched. And it fires
only when the player is *currently stopped* — a trade of an already-active
player stays the no-op it should be, which is what makes the 1,013
"neither" rows safe.

The 60 option-then-trade rows the naive rule would have broken are excluded
by construction: their `last_stop_kind` is `"other"`, so the branch never
runs.

**Measured live on the roster gate**, which is the check this was diagnosed
from:

| club-season | before (v2) | after (v3) |
|---|---|---|
| Yankees 2014 | 96.8% / 0.2% over / 3.1% under | **98.8% / 0.2% / 1.0%** |
| Yankees 2018 | 99.1% / 0.1% / 0.8% | **99.8% / 0.1% / 0.1%** |
| Tampa Bay 2022 | 98.6% / 0.4% / 1.0% | **98.6% / 0.4% / 1.0%** |
| Cleveland 2011 | 99.9% / 0.1% / 0.0% | **99.9% / 0.1% / 0.0%** |

**David Huff is gone from the worst-players list entirely** — he was
`under=16, agree=0`, the single largest error in the gate, and the model now
agrees with the roster about him. A.J. Cole, 8 of Yankees 2018's 9
under-credits, likewise: he was traded to the Yankees mid-2018.

**Over-crediting did not move in any of the four.** That was the condition
this change was held to before shipping — a rule that merely inflated
figures would have pushed it up, and 2% was the agreed revert line. It
stayed at 0.1–0.4%, exactly where v2 left it, while under-crediting fell by
two thirds in the two seasons that had any.

The two unchanged club-seasons are as much the result as the two that moved:
Cleveland 2011 and Tampa Bay 2022 came back **identical**, which is what a
rule that fires only on a specific DFA-then-trade shape should do to seasons
that do not contain one.

### 17. A one-day recall the roster never reflects, and a gap B-R can see that we cannot

**Raised 2026-08-26 by the owner**, comparing Braxton Fulford against Baseball
Reference: B-R reads higher than we publish for his 2025.

Probed day by day against MLB's own historical rosters (`probe_player.py`,
interval 1, the whole 2025 season). MLB's roster endpoint says he was accruing
on exactly three stretches:

```
2025-04-14 .. 2025-04-24   11 days   (contract selected 04-14; debut 04-16)
2025-06-06 .. 2025-06-30   25 days
2025-08-03 .. 2025-09-28   57 days
                          ---------
                           93 days
```

So there are **three different numbers**, and it is worth being clear which is
which:

| source | 2025 | |
|---|---|---|
| MLB's own historical 40-man rosters | **93** | day-by-day ground truth |
| what we publish | **94** | +1 |
| Baseball Reference | — | higher than MLB's rosters |

**Our +1 is a single day: 2025-04-26.** He was recalled 04-26 and optioned
again 04-27, and the roster snapshot for 04-26 shows him *not* on the active
roster. The feed says he was recalled; the roster says he never arrived.

⚠️ **Do not "fix" this by treating short recalls as paper moves.** Measured
over the 1,368 cached rostered players, a start followed by a stop with
nothing between happens **793 times at one day**, 313 at two, 270 at three.
The overwhelming majority are real — the 26th man, a spot starter, a bullpen
shuttle — and each is a day genuinely earned. Transaction *shape* cannot tell
a phantom recall from a real one-day call-up; only roster truth can, and
over-crediting across the four gate club-seasons is 0.1–0.4%, so whatever
this is, it is not systemic. This is the same trap as findings #4, #5 and #10:
a plausible reading of MLB's vocabulary that measurement refuses.

**The B-R gap is the more interesting number and we cannot close it.** B-R is
above MLB's *own* roster endpoint, not just above us. Nothing in the
public data reaches those days. The likeliest explanation is that B-R has the
official MLBPA ledger, which is exactly the thing this project exists to
approximate because it is not published. Recorded, not chased.

**A methodology note for the next time this comes up:** the first probe run
reported two *under*-credits on 04-14 and 04-15 that did not exist. That was
the validator bug in the bug history above, not a defect in the data. Check
that a probe applies the same floor as the pipeline before believing what it
says about a player.

#### Zach Agnos: the same shape, and this time we are exactly right

**Raised 2026-08-26 by the owner**, a second B-R discrepancy found the same
way. Probed day by day against MLB's rosters at interval 1, both his seasons,
with the bereavement fix (finding #18) already in place:

| season | compared days | agree | over | under |
|---|---|---|---|---|
| 2025 | 162 | **162** | 0 | 0 |
| 2026 | 187 | **187** | 0 | 0 |

**349 compared days, not one disagreement.** Our 293 days (1.121) is exactly
what MLB's own historical rosters say, including the three bereavement days
in June 2025 that the checker used to score against us.

So the pattern from Fulford repeats and is now two for two: **where B-R
differs from us, we match MLB's own roster endpoint.** That does not make B-R
wrong — the likeliest reading is still that B-R has the official MLBPA ledger,
which records things the public feed does not — but it does mean the gap is
not reachable from public data, and that tuning toward it would be tuning
toward a source that cannot be checked.

The practical rule this gives future sessions: **when a B-R discrepancy comes
in, probe the player against MLB's rosters first.** If we match the rosters,
the disagreement is B-R's extra information and there is nothing to fix. Only
a disagreement with the rosters is a defect in this project.

### 18. The truth source was wrong about bereavement and paternity days

**Found 2026-08-26 by the owner, chasing Zach Agnos.** His 2025 contains a
placement most players' histories do not:

```
2025-06-03  mlb    .    Colorado Rockies placed RHP Zach Agnos on the bereavement list.
2025-06-06  mlb  START  Colorado Rockies activated RHP Zach Agnos from the bereavement list.
```

The CBA is explicit, and this is sourced rather than inferred: a player on the
**Bereavement / Family Medical Emergency list** or the **Paternity Leave
list** counts against the 40-man, does **not** count against the active
roster, and **continues to accrue service time**.

**Our model already had this right, and it is worth saying how**: neither
placement is a start or a stop, so an open interval simply runs across them.
Nothing had to be added.

**The checker had it wrong.** `validate_against_rosters.py` treated anything
off the active roster and not IL-shaped as not accruing, so those days scored
as MODEL OVER — the gate marking us wrong for days we credit correctly. The
codes had been visible in its own output all along: `BRV` in Cleveland 2011,
`FME` and `PL` in Tampa Bay 2022, each sitting in the "treated as NOT
accruing" line.

`ACCRUING_INACTIVE_CODES = {"BRV", "FME", "PL"}` now joins the IL shapes, and
`probe_player.py` shares the same predicate so the two cannot drift apart the
way the floor rule did (see the bug history).

⚠️ **This is an a-priori addition to a script that refuses them on purpose.**
"Never hardcode what the data can tell you" is right there in this file, and a
guessed meaning for `RM` once inverted a fifth of a sample. The difference is
the source: the CBA states this, the feed does not have to be interrogated for
it. The **restricted list and suspended list are deliberately excluded** —
they look identical from the roster endpoint's point of view and do *not*
accrue — and every unclassified code still reports in `off_roster_codes`, so a
common one cannot hide.

Effect on the gate is small, one or two judgements per club-season, but in the
direction of scoring a right answer as right.

### 19. Swept wide, and there is no systematic rule error left to find

**Measured 2026-08-26**, after the owner asked for the figures to be made as
accurate as the available information allows. Nine club-seasons — Rockies, Red
Sox and Dodgers across 2021, 2024 and 2025, chosen because an earlier
32-club-season sweep put their over-crediting highest — sampled weekly against
MLB's own historical rosters:

```
11,078 player-date judgements across 408 players and 9 club-seasons
AGREE        10,916  (98.5%)
MODEL OVER       73  ( 0.7%)
MODEL UNDER      89  ( 0.8%)
```

Inside the gate on both counts. **The interesting part is the shape breakdown,
and its answer is that there is no shape to fix**:

| | judgements | distinct shapes |
|---|---|---|
| MODEL OVER | 73 | **69** |
| MODEL UNDER | 89 | **89** |

Exactly one shape occurs more than once: `recalled+0d / optioned-1d`, five
times — Braxton Fulford's case from finding #17, a recall reversed the next
day that MLB's roster never reflects. Five judgements in 11,078 is 0.05%, and
finding #17 already measured why transaction shape cannot separate those from
the 793 genuine one-day call-ups in the cache. Still not a rule.

Everything else is **per-player**, not per-pattern. The worst are Bernardo
Flores Jr. (over=13, agree=0), Kyle Hurt (under=14), Adael Amador (under=13),
Ryan Feltner (under=12), Sam Hilliard (under=11) — each one player whose state
is wrong for a stretch of weeks, and no two sharing a signature.

**So the aggregate conclusion: there is no systematic error visible at the
aggregate level.** But the sweep's *worst individual player* was worth
following, and that is where the rule came from — see below.

#### The rule it did produce: a claim straight to a recall is a minor league stint

Bernardo Flores Jr. came back `over=13, agree=0` — never once agreeing, which
is the exact signature that found David Huff and became finding #16. Following
that thread through the cache turned up the shape:

```
2025-08-21  Baltimore Orioles claimed LHP Josh Walker off waivers.
2025-09-29  Baltimore Orioles recalled LHP Josh Walker from Norfolk Tides.
```

**He cannot be recalled FROM Norfolk unless he was AT Norfolk.** So when a
waiver claim's very next major league move is a recall, the claim put him on
the 40-man and sent him down, and every day in between is phantom. This is the
feed's own words rather than a belief about MLB's vocabulary — the distinction
that separates it from the rules findings #4 and #5 had to revert.

**Confirmed against MLB's own rosters at one-day resolution, before shipping:**

| player | season | agree | over | under |
|---|---|---|---|---|
| Josh Walker | 2025 | **0** | **39** | 0 |
| Cole Sulser | 2023 | **0** | **59** | 0 |

Ninety-eight phantom days across two players, zero agreement on any of them,
exactly the windows the rule predicts.

Measured over the 1,368 cached rostered players: **16 changed (1.2%), 301
credited days removed, 0 added.** Only-removes is the expected shape for a
rule that can only close an interval, and it means over-crediting can only
fall.

⚠️ **The BROAD version is catastrophically wrong and is pinned as a test.**
Closing any interval that straddles any recall removes 2,848 days from 53
players — but Caleb Ferguson's interval runs 2019 to 2022 across his Tommy
John year, which he spent on the 60-day IL and therefore **accruing**, so it
deletes about three legitimate years. Patrick Corbin loses a whole real season
the same way. The shipped rule fires only when nothing at all sits between the
claim and the recall, and only trims the interval the claim itself opened.

Shipped as `SERVICE_TIME_RULES_VERSION = 4`.

#### Extended to trades, and the same-day trap avoided (rules version 5)

The v4 gate's own shape breakdown named the next one immediately:
`traded+... / recalled-...` was **24 of the 42 remaining over-credits (57%)**,
across Nick Maronde (`over=12, agree=0` — the never-agrees signature again),
Austin Meadows and Yohan Ramírez.

It is the same situation: a trade, like a waiver claim, puts a player on the
new club's 40-man without saying which roster he reported to. A recall
answers it.

**Confirmed against MLB's rosters before wiring**, as #19 was:

```
Yohan Ramírez, Cleveland 2022:  agree 11 | over 38 | under 0
```

Traded 2022-05-16, recalled from Columbus 2022-06-23 — 38 days, and the
offline measurement had predicted exactly −38 for him. Combined with the
claim case: **31 of 1,370 cached players (2.3%), 687 credited days removed, 0
added.**

⚠️ **A same-day trap, caught while shipping.** Ramírez was `activated` AND
`recalled from Indianapolis` on the same date. A row-by-row walk fired or did
not depending on which the API listed first — precisely the sort-order
dependence of finding #10, which was worth 160 days there. Detection is now
grouped **by date**: a recall anywhere in the next date's rows proves where he
was, whatever shares that date. Both orderings are pinned as a test.

**The general lesson, which is the opposite of what the aggregate suggested:**
the sweep's own summary says there is no shape worth chasing, and it is right
about shapes — but the *worst single player* is still a lead, because a
player who never agrees has a mechanism behind him. Aggregates rule out
systematic error; individual outliers are where the remaining rules live.

#### A flaw the run exposed in the diagnostic itself

The "69 distinct shapes" is inflated, and the reason is worth keeping. The
first classifier printed the **exact** day offset to the neighbouring move, so
Rio Ruiz — wrong for two months, sampled weekly — produced nine separate rows
(`waiver-claim+3d`, `+10d`, `+17d` ...) that were one defect. Sam Hilliard
produced eleven.

Offsets are now bucketed (`0d`, `1d`, `2-7d`, `8-30d`, `31-90d`, `90d+`) and
each shape reports how many distinct **players** it covers, not just how many
player-dates. A continuous error collapses to one row, which is what lets a
genuinely repeated shape stand out from it.

**The unit matters here the same way it did in finding #14**: player-dates are
not defects. One player wrong for a month at weekly sampling is one defect
worth four judgements, and counting the judgements makes a handful of players
look like a pattern.

### 20. A one-day career, and the two rules that each correctly delete it

**Found 2026-08-28** by `report_debuted_but_empty()` naming Elih Villanueva
after the v5 recompute — a report CLAUDE.md claimed named nobody. Probed
against MLB's own rosters at interval 1 across his whole 2011.

His entire major league transaction history is three rows, and the two that
matter share a date:

```
2011-01-13  mlb    .    Florida Marlins invited non-roster RHP Elih Villanueva to spring training.
2011-06-15  mlb  START  Florida Marlins selected the contract of RHP Elih Villanueva from New Orleans Zephyrs.
2011-06-15  mlb  STOP   Florida Marlins optioned RHP Elih Villanueva to New Orleans Zephyrs.
```

He debuted, pitched, and was optioned, all on 2011-06-15. **Stop-wins
(finding #10) is what zeroes him**: a date carrying both a start and a stop
ends with the player off the roster, so the interval never opens. The probe
confirms it directly — `ACCRUAL INTERVALS: (none)`, under carry-in both off
and on.

**Finding #15 cannot reach him**, which is the part the old note got wrong.
`roster_start_before_debut()` moves the floor back to a roster move *before*
the debut; his selection is *on* his debut, so there is nothing to move the
floor to. He has read 0.000 at every commit since 2026-08-22, through rules
v2, v3, v4 and v5 — the claim that #15 fixed him to 0.001 was recorded
without being checked against the published file, and the "names nobody"
line inherited the error.

**And MLB's own rosters do not contradict us.** All 182 sampled dates in
2011 come back "not on this club's 40-man" — including 2011-06-15 itself:

```
agree 0 | over 0 | under 0 | 182 date(s) he was not on this club's 40-man
```

So by the rule finding #17 established — *probe against MLB's rosters
first, and only a disagreement with the rosters is a defect here* — this is
not a defect. The roster endpoint simply never reflects his one day.

**What is nonetheless true is that he earned a day.** He appeared in a major
league game, and a player who appears is on the active roster that day. So
this is a genuine limit rather than a clean result: the transaction feed and
the roster endpoint both fail to show a stint that certainly happened.

⚠️ **Do not fix this by weakening stop-wins.** That rule exists because the
alternative was measured: treating a same-date pair as a wash **added 5,623
days** across the cache, and Ben Bowden alone went from 0 to 160 phantom
days. 212 of 223 same-date pairs end in an option, a DFA or an outright.
Stop-wins is right; it is simply also right to zero here.

**The narrow fix, if one is ever wanted**, is not a change to interval
logic at all: *a player's debut date is proof he was rostered that day*, so
it could floor his credited days at one. That is a new rule, it needs the
usual measurement (how many players carry a same-date start-and-stop on
their debut, and what does it do to the gates), and it is worth one day per
player. **Not shipped, and not obviously worth shipping** — recorded so the
next session does not re-derive the diagnosis from scratch.

### 21. Seth Lonsway is finding #20 again — and the class is now measured

**Diagnosed 2026-09-08** after `report_debuted_but_empty()` named a second
player. He is **not a new class of bug**: he is the identical shape to Elih
Villanueva, and the engine is behaving correctly.

His entire major league history, after the club filter, is five rows, and the
two that matter share his debut date:

```
2026-08-29  mlb  START  San Francisco Giants selected the contract of LHP Seth Lonsway
                        from Sacramento River Cats.
2026-08-29  mlb  STOP   San Francisco Giants optioned LHP Seth Lonsway to Sacramento
                        River Cats.
```

Reproduced directly with the pipeline's own walk, both ways:

```
roster_start_before_debut()  -> None
accrual_floor                -> 2026-08-29
carry-in OFF: ACCRUAL INTERVALS -> (none)
carry-in ON : ACCRUAL INTERVALS -> (none)
```

**Stop-wins (finding #10) zeroes him** — a date carrying both a start and a
stop ends with the player off the roster, so the interval never opens. **Finding
#15 cannot reach him**, exactly as with Villanueva: the selection is *on* his
debut, not before it, so there is no pre-debut roster move to move the floor
back to. Both rules are right, and the zero is what they correctly produce.

#### The measurement finding #20 asked for, now done

Finding #20 recorded the narrow fix — floor a debuted player's credited days
at one — as "not shipped, and not obviously worth shipping", pending a
measurement nobody had taken. Taken now, over all 1,380 cached rostered
players with a debut date, using `_involves_mlb_club` from the pipeline (never
a hand-rolled filter — finding #14's trap):

| | |
|---|---|
| carry a START **and** a STOP on the debut date itself | **2** |
| ...of whom currently read 0.000 | **1** (Lonsway) |
| the other | JoJo Romero, 5.103 — same shape, day invisible in the total |
| **total days the proposed rule would add** | **2** |

⚠️ **Scope limit, stated honestly:** the transaction cache holds rostered
players only, so Villanueva — who is not on a 40-man — is *not* in that
1,380. The true class is at least three. It is still tiny.

**So the rule is now measurably not worth shipping**, which is a stronger
statement than #20 could make. Two days, against a `rules_version` bump, a
multi-hour recompute of all 5,592 records, and a re-run of both gates. The
cost is enormous relative to the correction.

#### What WAS wrong, and it was the prose

The engine is defensible. The page was not. It said:

> "He is on a 40-man roster but **has not been on a major league active roster
> or injured list**."

**Flatly false.** He debuted on 2026-08-29 — appearing in a game requires being
on the active roster — so the page contradicted the `mlb_debut` field in its own
record. It asserted more than the arithmetic knows, which is the one thing a
site publishing an estimate must never do.

`_debuted_but_empty()` now separates the two cases, and they read differently:

* **debuted, credited nothing** — names the debut date, says the day is owed,
  says plainly that the figure is a floor rather than a measurement.
* **never came up** (no debut date — a prospect protected from the Rule 5
  draft) — keeps the old wording, softened to "has not *yet* been".

Pinned by `test_a_debuted_player_is_never_described_as_never_having_been_up()`,
which checks both branches and that neither can borrow the other's sentence.

**Still open, and it needs the network:** by the rule finding #17 established,
the last step is to probe him against MLB's own historical rosters — Actions →
Validate Service Time → `player`, id 675920, season 2026, interval 1. If the
rosters never list him as active on 08-29, we match them and there is nothing
to fix, exactly as with Villanueva. Only a disagreement with the rosters would
be a defect here. **This session could not run it: the sandbox has no route to
statsapi.mlb.com**, so the diagnosis above was done entirely from the committed
transaction cache.

### A scheduled run does not start when it is scheduled

**Found 2026-09-01 by the owner**, who noticed Mason Adams reading 3 days of
service time when he had plainly been up longer. He was not wrong and neither
was the arithmetic: his record said `last_updated: 2026-08-27`, he debuted
2026-08-25, and 3 days is exactly right *as of the 27th*. **All 1,366 rostered
players carried that same date.** Nothing had refreshed them for five days.

The daily job gated on the Eastern hour reading exactly `08`. That assumes a
scheduled workflow starts when it is scheduled, and **GitHub does not promise
this** — scheduled runs queue under load and start late. Every scheduled run
since 2026-08-28:

| started (UTC) | Eastern hour | late by | outcome |
|---|---|---|---|
| 08-28 21:47 | 17 | 8h47m | skipped |
| 08-28 22:54 | 18 | 9h54m | skipped |
| 08-29 16:19 | 12 | 3h19m | skipped |
| 08-29 17:00 | 13 | 4h00m | skipped |
| 08-30 16:12 | 12 | 3h12m | skipped |
| 08-30 17:13 | 13 | 4h13m | skipped |
| 08-31 18:53 | 14 | 5h53m | skipped |
| 08-31 19:24 | 15 | 6h24m | skipped |

**Eight for eight, and every one reported SUCCESS in under ten seconds**,
because a gated-out job marks its remaining steps `skipped` and a skip is not
a failure. The Actions tab showed a green run every day while the site served
five-day-old figures.

⚠️ **This is NOT the concurrency finding above.** That one is a backfill
holding the group across the window. This one needs no backfill at all and
would have recurred indefinitely. Both produce the same symptom — an ~80
second "successful" run that does nothing — which is exactly why the symptom
is not diagnostic on its own. Check `last_updated` on the rostered players,
not the workflow's conclusion.

⚠️ **A `--recompute-derived` run masks it in the commit log.** Those runs
commit as `chore: daily service time update (DATE)` like any other, but they
rewrite derived files without touching records — so `last_updated` stays put
while the log looks healthy. Two such runs on 08-28 and 09-01 sat on top of
this outage. **The commit log is not evidence the data refreshed.**

#### The fix: ask whether the work is done, not what time it is

```
run  <=>  it is 8am Eastern or later  AND  the records were not already
          refreshed today
```

"8am Eastern **or later**" keeps the original intent — give the previous day's
transactions time to settle — while tolerating any delay. The second half
makes the job **idempotent** (the two cron entries cannot both do the work)
and **self-correcting** (a delayed or missed run is picked up by the next
fire, instead of being lost).

This is the same instinct as "never hardcode what the data can tell you": the
old gate encoded a belief about when the runner would start, and the database
can simply be asked whether today's work has happened.

The gate therefore runs **after** checkout, since it reads the database. Dates
compare in **UTC** on purpose: `last_updated` is stamped with the runner's
date (`TODAY = dt.date.today()`, and the runner is UTC), so comparing it
against an Eastern date would disagree every evening once UTC has rolled over
and Eastern has not.

Verified by extracting the gate step out of the YAML and running it against
faked clocks and databases — including the two cases the old gate got wrong
(due at 12:00 and at 18:00 local), idempotence, the before-8am case, and
`force`. A block scalar's indentation and an embedded `python3 -c` are easy to
get subtly wrong; run the step, do not read it.

### A long backfill can starve the daily job — sequence them

**Found 2026-08-27 during the rules-v5 recompute.** The daily update and the
backfill share `concurrency: group: service-time-update`, which is right:
both write `docs/data/service_time.json` and two writers would clobber each
other.

But the daily job also gates on the clock:

```yaml
HOUR="$(TZ="America/New_York" date +%H)"
... elif [ "$HOUR" = "08" ]; then run=true
```

Two cron entries (12:00 and 13:00 UTC) cover the EDT/EST shift, and the gate
lets exactly the one that lands on 8am Eastern through. That is sound on its
own — but **queue the daily run behind a multi-hour backfill and it starts
outside its window, gates itself out, and the day is silently skipped.** It
reports success in about 80 seconds, which looks exactly like the normal
second-cron no-op, so nothing draws attention to it.

That is what happened here: a 1,600-player recompute batch held the group
through the 8am slot, and the day's rostered figures were never refreshed.

**So schedule recompute batches to clear the 8am Eastern window**, or force a
run afterwards (`workflow_dispatch` with `force: true` bypasses the gate).
A skipped day is not corrupting — the next run catches up — but during a
rules change it leaves the rostered players, the only ones with pages, on the
old rules while the backfill advances everyone else.

### Recomputing after a rules change: `rules_version`

A rules change has no natural completion marker, and the two obvious ones
both fail:

* **a missing season breakdown** (what `--recompute-stale` keys on) says
  nothing about *which* rules produced the breakdown that is there.
* **`last_updated`** is stamped with today's date by any job that touches a
  record, so a morning backfill makes the whole database look freshly
  computed under rules that changed at lunchtime. Tried, and it queued zero
  players.

Every record now carries `rules_version`, and `--recompute-all` rebuilds any
record not stamped with the current one. **Bump
`SERVICE_TIME_RULES_VERSION` in `update_service_time.py` whenever a change
would give a stored player a different figure.** That keeps the recompute
resumable across batches, which matters for a job that takes hours.

### Gate before a mass backfill

1. **Roster accuracy** — agreement ≥95% and over-crediting ≤2%, on at least
   two different club-seasons (one recent, one pre-2019 for disabled-list
   era wording).
2. **Baseball Reference spot-check** — **PASSING** as of 2026-08-22: 18 of
   19 figures entered (all but Lindor), 16 passed, 0 failed, 2 known gaps,
   8 of them exact. Actions → "Validate Service Time" → reference. This is
   the only *independent* check: the roster comparison
   validates the pipeline against the same source it is built on, so a
   systematic misreading of MLB's semantics passes it. See "The first
   independent check" below.
3. **Tests green** — `python tests/test_service_time.py` (230),
   `node --test tests/duty_days.test.cjs` (27) and
   `node --test tests/contract.test.cjs` (20). All three run from
   Actions → "Validate Service Time" → tests.

---

### Immediate next steps

**Rules version 5 is shipped and the whole database is recomputed under it**
— all 5,578 records, none left on an older ruleset. Both
gates were green on v5 before the recompute (12 club-seasons at 98.8%
agreement / 0.3% over-crediting; Baseball Reference 17 passed, 0 failed, 2
known gaps), and the recompute changed rules for non-rostered players only,
so neither gate moves: every reference player is on a 40-man and was already
v5. Every rostered player also has a crawlable page. What follows is
genuinely open work rather than a queue.

**Three tools are now live** (2026-09-02): the free service-time tracker,
`/taxes.html` (duty days) and `/contract.html` (the contract clock). All are
free, client-side, and store nothing server-side.

0. **BEFORE EITHER PAID-SECTION TOOL IS PROMOTED TO ANYONE.** None of these
   block code, all of them block trusting it. In rough order of consequence:

   a. **A tax professional has not reviewed the methodology or the
      disclaimer wording.** Nobody has checked the duty-day classification
      defaults (travel days, in-state off days, spring training, rehab
      assignments) against any state's primary guidance. The tool is honest
      about this, but "honest about being unverified" is not "verified". A
      consult with a CPA who does athlete returns is the single
      highest-value next step, and it doubles as validation of the method
      rather than only a liability shield.

   b. **The MLBPA / club question has not been asked.** An active player
      operating a tool that models player compensation, distributed inside
      clubhouses, is unusual enough to be worth a phone call before it
      spreads rather than after. Being free removes most of the
      agent-regulation concern (those regimes largely turn on compensation)
      but does not remove the question.

   c. **Upgrade states from the estimate tier to verified, highest-traffic
      first.** 14 already produce a rough number; verifying one means reading
      the rate off the state's own guidance and changing its status. Order
      that pays off fastest: the owner's own domicile, his club's home state,
      then the states his club visits most. **Georgia needs doing first** —
      its sources conflicted, so it produces nothing at all today.

      ⚠️ The estimate rates were compiled from web-search summaries, NOT read
      off any primary source, because that environment blocked all of them.
      Treat every one as needing a second pair of eyes.

   d. **~~The schedule fetch has never run live~~ — IT HAS, and it worked.**
      See "What the first live schedule run taught us" below. Two real
      defects surfaced and one is fixed; the other is recorded rather than
      fixed.

1. **~~Widen player pages to non-rostered players~~ — PARTLY DONE
   2026-09-08.** The 2,466 alumni with complete history and more than one
   credited season are published; the remaining **1,756 are still held**,
   pending what `sitemap-alumni.xml` reports. See "Publication widened to
   2,466 alumni". The measurement the original decision rested on:

   *(superseded)* **Asked and decided 2026-08-26: hold until there is traffic data.** Not a
   forgotten item — revisit it 2-4 weeks after the domain and Search Console
   are live, when there is an answer to "do these pages rank at all?"

   The measurement the decision was made on:

   | | rostered (published) | non-rostered (would add) |
   |---|---|---|
   | players | 1,358 | **4,213** |
   | page payload | 6.5 MB | ~20 MB projected |
   | declare missing seasons | 0% | **27%** (1,148 players) |
   | accruing seasons that are `presumed` | 0% | **16%** |

   So it is four fifths of the database and the whole long-tail of search
   ("how much service time did X have"), and it is also where the estimates
   are weakest — the `presumed`/`absent` caveats do far more work on these
   pages than on any current player's.

   **Why waiting costs nothing and publishing early might.** The change stays
   one line however long it sits. But pages are rebuilt wholesale, so
   reversing means withdrawing thousands of URLs a crawler has already seen,
   and a young site does not want to teach Google that its URLs disappear.
   Publishing is the hard-to-undo direction; waiting is free.

   A third option was on the table and is worth remembering: publish only the
   ~3,065 non-rostered players whose records declare **no** missing seasons.
   That keeps the weakest estimates unpublished at the cost of a slightly
   less trivial `_should_publish()` and a line explaining why some players
   have no page.

2. **~~There is no analytics on the site~~ — DONE 2026-09-01.**
   **Cloudflare Web Analytics**, on every page.

   **Why Cloudflare and not GoatCounter**, which was the other shortlisted
   option: GoatCounter's free tier is **non-commercial only**, and this
   project defers advertising until ~10,000 pageviews a month — so it would
   force a licensing decision at exactly the point the site starts working.
   Staying clear of a terms question is the same call already made twice
   here, over player photographs and over scraping Baseball Reference.
   Cloudflare's free tier carries no such clause and no pageview cap. Both
   are cookieless, which is what kept them ahead of Google Analytics: no
   consent banner.

   **It lands in five places, and the fifth is the trap.** The four
   generated templates (player, club, club directory, 404) share the
   `ANALYTICS` constant in `write_player_pages.py`. `docs/index.html` is
   hand-maintained and **cannot read that constant**, so it carries its own
   copy of the same token — change one and you must change the other. This
   is the same shape as the bug that left `index.json` frozen while the
   database updated underneath it. Coverage was counted rather than assumed:
   1,366 of 1,366 player pages, 31 of 31 club pages, 404 and index.

   The token is public by design — it names the site to the beacon and
   authorises nothing — so it lives in the source, not in a secret.

   **Read it alongside Search Console, not against it.** Cloudflare counts
   browser visits; Search Console counts Google searches. A crawler that
   does not run JavaScript is invisible to the first, a direct visit is
   invisible to the second. They will disagree permanently and neither is
   wrong.

3. **~~A custom domain~~ — DONE 2026-08-26.** `bigleagueservicetime.com`,
   bought at Porkbun, apex on GitHub's four A records plus a `www` CNAME.
   `docs/CNAME` drove the switch and the validator caught the one hand edit
   (`og:url` and `canonical` in `docs/index.html`) exactly as designed.
   **Enforce HTTPS** is ticked (confirmed 2026-09-01), and the site is
   verified in Google Search Console as a **Domain** property (DNS TXT at
   Porkbun) with `https://bigleagueservicetime.com/sitemap.xml` submitted —
   Success, ~1,398 discovered pages, 2026-09-01.

   ⚠️ **A Domain property, not a URL-prefix one**, and the difference bites:
   a Domain property covers every subdomain and both schemes at once, so
   Search Console does **not** prefill the domain in the sitemap box and
   wants the full URL. It can also only ever be verified by DNS. A
   URL-prefix property prefills, accepts easier verification, and silently
   splits data across `www`/non-`www`/http/https as separate properties.

4. **Fill `data/reference_super_two.json`.** Every row is still `published:
   null`, so `validate_super_two.py` reports the computed cutoffs and passes
   nothing. **This is the largest genuinely-open item.** The figures land in the 2.11-2.14 band where reported cutoffs
   historically fall, which is encouraging and is *not* evidence — that is
   exactly the shape of every belief this project has had to revert. Needs
   published MLBTR cutoffs entered by hand.

5. **Traffic data does not exist yet.** Cloudflare Web Analytics and the
   Search Console sitemap both went live 2026-09-01, so there is no baseline
   and no query data. A reminder is scheduled for 2026-09-22 to check the
   Performance tab — that is the first point at which item 1 above can be
   decided on evidence rather than guesswork. **Do not draw conclusions from
   analytics before then**; near-zero traffic in the first fortnight is the
   expected result, not a signal.

6. **~~Consolidate the service-time math~~ — DONE 2026-09-02.** Every
   threshold now comes from `config/cba/`; nothing declares 172. See "Where
   the service-time math actually lives".

7. **Owner decisions, recorded rather than pending:** no LICENSE file (so
   the code is readable but not reusable); advertising deferred until
   ~10,000 pageviews a month; player photos declined on copyright grounds.
   See "Deliberately not done".

### Known limitations

- ~~No handling for paternity/bereavement edge cases~~ — **resolved by
  finding #18.** Those placements are neither a start nor a stop, so an open
  interval runs across them, which is exactly what the CBA requires. What was
  actually wrong was the *checker*, and it is fixed.
- Service-time-manipulation grievance outcomes (e.g. Kris Bryant) are invisible
  to public transaction data.
- **Two players read 0.000 despite having debuted** — Elih Villanueva
  (finding #20) and Seth Lonsway (finding #21), the same shape. Measured
  2026-09-08: only 2 of 1,380 cached rostered players carry a same-date
  start-and-stop on their debut, worth **2 days in total**, so the fix that
  would credit them is measurably not worth a recompute. Their *pages* no
  longer claim they have never been on a major league roster, which was the
  part that was actually wrong.
- **Elih Villanueva reads 0.000 and still does** — see finding #20. He
  debuted and last played on 2011-06-15, a one-game career, and the
  contract selection and the option that ended it share that single date,
  so stop-wins (finding #10) leaves no interval to credit.
  `report_debuted_but_empty()` in the daily job names anyone in this class,
  and it names him. *This entry previously said finding #15 had fixed him
  to 0.001 and that the report named nobody; neither was ever true of the
  published data.*

## The look: a telemetry instrument, dark by default

**Shipped 2026-09-01.** Until then the site was a competent but unremarkable
data table. The brief was "make it futuristic without overloading it", and
the direction chosen was not ornament bolted on top: **this site's data
already behaves like an instrument** — the service-time meter is a gauge
with a tick at the 3.000 threshold — so the visual language leans into that.

Everything below is CSS. **No webfont, no canvas, no library, no new network
request.** That is a deliberate constraint, not an accident: the payload is
0.22 MB and the interaction budget is measured, so ornament does not get to
spend either.

### The pieces

* **Monospaced figures.** Every number is a readout: the service-time
  column, the stat tiles, the census line, the days column, the threshold
  table on the explainer. `--mono` is a **system stack**
  (`ui-monospace, "SF Mono", …`), so it downloads nothing. Mono is what
  makes a column of figures stack into a line instead of ragging like
  prose, and a stacked decimal point is most of the difference between a
  table and an instrument.
* **A lit gauge.** `.svc-fill` carries a `box-shadow` bloom in its own
  status colour over an etched channel. The bloom is derived from the fill
  with `color-mix`, so it **cannot introduce a hue the palette does not
  already reserve for that status** — the rule that status colours mean
  eligibility state still holds.
* **Wide-tracked micro-labels.** Small mono uppercase at `0.16em` on tile
  labels and table headers. The cheapest legible "control panel" cue there
  is.
* **Filaments.** A 1px gradient along the top edge of each stat tile, tinted
  by that tile's own status (`--tile-hue`), and the same along the table
  panel — so the panels read as parts of one instrument rather than separate
  widgets. The disclaimer gets a lit *left* edge in the accent, not a
  warning colour: it is the most important sentence on the site and should
  read as an instrument note, not an error.
* **A grid ground.** Two `repeating-linear-gradient`s on `.viz-root::before`,
  masked to fade out by `88vh` so it frames the masthead and then gets out
  of the table's way. No image request, no memory.
* **One gradient**, on the masthead, fading toward the accent. The colour is
  declared on the element *before* `background-clip`, because the failure
  mode of that technique is an invisible headline.

### Dark is the default, and that is four changes not one

The look is built for a dark plane, so dark is the site's **identity**
rather than something inherited from the visitor's OS. Light is an explicit
choice, `[data-theme="light"]`, remembered in `localStorage`.

`styles.css` now contains **zero `prefers-color-scheme` rules**. That is the
property that matters: there is exactly one source of truth for the theme,
the `data-theme` attribute, which is what makes a whole class of bug
impossible rather than merely fixed.

Flipping the default required four things to move together, and three are
easy to miss:

1. **The tokens.** `.viz-root` carries the dark ramp; `[data-theme="light"]`
   carries the light one. The `prefers-color-scheme` block was *deleted*,
   not inverted.
2. **`color-scheme: dark`.** Without it the browser keeps painting
   `<select>` and `<input>` chrome, scrollbars and form focus rings from the
   light palette, and they sit on the dark plane looking like a rendering
   fault.
3. **The toggle's idea of the current theme.** It inferred "what is on
   screen" from `prefers-color-scheme` when no attribute was set. With dark
   as the default that is wrong for anyone on a light-themed OS — the button
   thinks the page is light while it is showing dark, sets it to light, and
   nothing appears to happen. That is the **double-click bug this button has
   already had once**. It now answers `"dark"` when there is no explicit
   choice.
4. **The toggle's glyph**, which offers the theme you would switch *to*. The
   sun shows by default.

`<meta name="theme-color">` is a single `#0a0c10`, not a
`prefers-color-scheme` pair: chrome that followed the OS would frame a dark
page in light trim.

⚠️ **A regression this caused, worth knowing because the same trap is still
live for any new colour rule.** Three rules keyed the *lightened* club
colour (`--club-d`) off `prefers-color-scheme`: the club dot, the row
stripe, and the career-strip bars. Correct while the page followed the OS;
wrong the moment it stopped. Measured, Yankees, both showing a dark page:

```
OS dark    dot rgb(41, 87, 205)    <- --club-d, the lightened twin
OS light   dot rgb(0, 55, 196)     <- --club, raw navy on near-black
```

Which is exactly the failure the comment above those rules already described
— *"several primaries are navies that disappear against a dark plane"* —
reintroduced by the change that made the plane always dark. `--club-d` is
now the default and light is the exception, matching the tokens.

**Anything that varies by theme must key on `[data-theme="light"]`, never on
`prefers-color-scheme`.**

### Performance was measured, not assumed

This adds blur, shadow and a gradient ground to a table of 5,578 rows, so it
was measured under the same condition recorded earlier in this file — the
full database at a 4× CPU throttle:

| | |
|---|---|
| keystroke latency, median | **7.4 ms** (budget: the 18 ms recorded before) |
| added download weight | **zero** — system mono stack |
| horizontal overflow at 390px | none |

Everything animated is `transform`/`opacity`, which composite on the GPU and
cannot trigger reflow. All motion sits inside
`@media (prefers-reduced-motion: no-preference)`.

### Two bugs the design pass surfaced

Both were invisible until something else changed, which is the pattern worth
remembering:

* **`.player-link` never reset `text-decoration`.** A rostered player renders
  as `<a>` and a non-rostered one as `<button>`, so the anchor carried the
  browser's default underline and the button did not — the two looked
  different for no reason. Invisible until the table started defaulting to
  rostered players, which made every visible row an anchor.
* **The explainer link was inside `.subtitle`**, which is `display: none` on
  phones to get the table above the fold. So on mobile — where most of this
  traffic will be — `/service-time.html` was unreachable from the homepage.
  It is its own element now (`.header-link`).

## The table opens on current players

**Changed 2026-09-01.** Sorted by service time descending, the combined view
opened on a full screen of *retired* players — Cabrera, Greinke, Pujols,
Molina — each with `—` for a club and a grey "Not on a roster" badge. Three
things were wrong at once, and none of them was styling:

* a site that describes itself as tracking current 40-man players led with a
  wall of players who are not on one;
* the four stat tiles count rostered players only, so the header described a
  **different population** than the rows beneath it — the same category
  error already fixed once in the counting, still present in what the page
  opened on;
* every visual system here (club colour, row stripe, status pills, meter
  fill) is inert for a retired player, so the first screen showed none of it.

The default is now `roster-filter = "current"`, set in `docs/index.html`. The
historical log is one dropdown away and is still what makes this a log
rather than a snapshot.

## Club pages carry the same instrument as the main table

They rendered service time as bare text and status as grey prose while the
main table had the meter and coloured badges, so the two read as different
sites — and these are the pages search traffic actually lands on. `_svc_cell()`
and `_status_badge()` in `write_player_pages.py` reproduce `app.js`'s
conventions exactly: same 0→6.000 scale, same fill classes, same badge
wording, against the same `styles.css` the pages already load.

⚠️ **That is duplicated logic, added knowingly.** The thresholds and labels
now exist in both Python and JS. It was the right call for consistency and
it is real debt: see "Where the service-time math actually lives".

## Where the service-time math actually lives

**Audited 2026-09-01, resolved 2026-09-02.** It used to be in four places:
`FULL_YEAR_DAYS = 172` was declared in `service_time.py`, `super_two.py`,
`write_player_pages.py` and `docs/app.js`, and the eligibility rules existed
in both Python and JS. Any threshold change had to be made twice or the
table and the static pages would disagree.

**There is now exactly one source: `config/cba/`.** See "CBA rules are
versioned config" below. Nothing declares 172 any more; the Python reads it
through `scripts/cba.py`, and the browser reads it out of the `rules` block
that `write_index()` stamps into `index.json` — and into `service_time.json`
too since 2026-09-08, because the browser's documented fallback to the database
was left computing against `null` thresholds until then.

⚠️ **Completed 2026-09-08, and it was not complete before.** This section
described the *arithmetic* accurately and said nothing about the *prose*, which
was still ~20 hardcoded literals in the pages themselves — footers, the whole
threshold table, meta descriptions, FAQ structured data. See "The 2026-09-08
maintenance pass". The lesson worth carrying: consolidating constants is not
finished when the code stops declaring them, only when the OUTPUT stops
containing them, and the way to know is a positive control that renders under a
different agreement and greps for the old number.

The engine itself is still where it was, and still stdlib-only with no
framework and no DB call:

| where | what |
|---|---|
| `scripts/service_time.py` | the accrual engine, parameterized by ruleset |
| `scripts/super_two.py` | Super Two class and cutoff, parameterized by ruleset |
| `scripts/cba.py` | loads and validates rulesets; the only thing that reads config/cba/ |
| `docs/app.js` | renders; reads thresholds from `index.json`'s `rules` block |
| `scripts/write_player_pages.py` | renders; reads thresholds from `cba.default()` |

The days→`Y.DDD` conversion is still implemented more than once (Python and
JS both format it). That is presentation rather than rules, and it is cheap
to keep — the thing that mattered was the thresholds.

---

# The second tool: duty days and the jock tax

**Shipped 2026-09-02.** A brief arrived proposing a paid expansion — a
jock-tax / duty-day tool and a contract decision engine, behind accounts and
Stripe, on a database, in TypeScript. The owner's decision after costing it
was to **build it free and client-side instead**, keeping the paid version as
a later option rather than a starting assumption.

That decision is what shaped everything below, so it is worth recording why
it holds up rather than just what was built.

## Why free-and-client-side changed the architecture, not just the price

The brief assumed a server: accounts, Stripe, Postgres, encrypted columns,
`user_id` scoping at the data layer, rate limits. Free removes the payment
plumbing, but the *interesting* consequence is different — **if nothing is
stored server-side, most of the security posture stops being a posture and
starts being a fact.**

| | with a backend | as built |
|---|---|---|
| hosting | ~$10-25/mo (app + Postgres) | **$0**, unchanged GitHub Pages |
| salary/domicile/contract data at rest | encrypted columns, access reviews | **never leaves the device** |
| breach surface | real, and permanent | **none** |
| auth | magic link, sessions, rate limits | none needed |
| cross-device sync | free | **lost** — JSON export/import instead |
| threshold alert emails | possible | **not possible** |

The two things in that last column are the whole cost, and both were judged
worth it. Everything else is strictly better.

**What free does NOT fix, and was not treated as fixed:** a wrong duty-day
number is still wrong, and this project's distribution channel is a clubhouse
full of the owner's colleagues. Not charging is not a defence against giving a
teammate a number he files on. That is why the tool refuses to estimate rather
than guessing — see below.

## The one-way door, stated plainly

The brief's own rule is that nothing currently free may later be paywalled.
Shipping the duty-day tool free means **it is free permanently.** A future
paid tier has to be genuinely additive — sync, alerts, multi-season history,
bulk/agency views — never this calculator with a lock on it.

Five decisions were taken now specifically to keep the paid door open cheaply:

1. **The engine is pure.** `docs/duty-days.js` has no DOM, no fetch, no
   storage access. It already runs under Node (that is how it is tested), so
   it would run server-side unchanged.
2. **All user state is one versioned, serializable object.** The thing in
   `localStorage` is the thing in the export file is the thing that would be a
   database row. It carries `schemaVersion`, and `migrateSeason()` upgrades
   rather than discards.
3. **Export/import shipped on day one**, which is the migration path into an
   account that does not exist yet.
4. **Rulesets are config**, so a server version would read the same files.
5. **Tests are the port spec.** 27 of them, and they pin the behaviour that
   would have to survive any move.

---

## CBA rules are versioned config, not code

**This is the most valuable thing in the whole change, and it is worth more
than the tax tool.**

The 2022 Basic Agreement expires **11:59 PM ET on 2026-12-01**. Service time,
arbitration and free agency are the central issues in the dispute. Every
threshold this project publishes could move, and before this they were
literals scattered across four files in two languages.

```
config/cba/2022.json     the agreement in force; every value carries a source
config/cba/2027.json     a valid placeholder that refuses to compute
scripts/cba.py           the loader; the only thing that reads those files
```

Every engine function now takes an explicit ruleset:

```python
compute_service_time(txns, seasons, ruleset=cba.default())   # default = in force
compute_service_time(txns, seasons, ruleset=cba.load("2027"))  # raises: placeholder
super_two.compute_cutoff(db, 2025, ruleset)
```

**The payoff is the day a new agreement lands**: fill in one JSON file and
every figure on the site is current, in both languages, with no code change.
The second payoff is that any player can be run under two rulesets and the
delta shown — a comparison that will not exist anywhere else during a lockout.

### Four rules the loader enforces, and why each earned its place

1. **A missing or null value raises.** `require()` has deliberately no
   `default=` parameter, because a fallback would reintroduce exactly the
   silent hardcoded constant this exists to remove.
2. **A placeholder ruleset refuses everything.** `2027.json` is loadable so it
   can be inspected and diffed, but `usable: false` makes every value read
   raise. A ruleset nobody has negotiated must not quietly credit a player
   zero days. *Do not populate it by copying 2022's values as a starting
   point* — a ruleset that looks filled in but is guessed is worse than one
   that refuses.
3. **Every value carries a `sources` entry**, with a status: `verified`
   (corroborated by this project's own measurement), `documented` (widely
   reported, not read off the CBA text), `project_defined` (ours, not the
   CBA's), or `unverified` (nobody has checked).
4. **`require_verified()` refuses an unverified value.** The option counts are
   in the ruleset for shape but no human has read them off the CBA text, so
   nothing can publish them by accident.

A test walks the whole 2022 file and fails if any leaf value lacks a source.
**It caught three unsourced values the first time it ran** — `super_two.enabled`,
`salary.mlb_minimum`, `salary.mlb_minimum_year` — which is exactly the job.

### Two corrections to the brief's suggested schema

The brief said to verify its numbers rather than trust them. Two did not survive:

* **`"expanded_roster": 40` conflates two different things.** The active
  roster expands to **28** in September; **40** is the reserve list and does
  not change. Modelled as separate fields.
* **`"typical_season_length_days": 187`** was not adopted. This project uses
  **186**, because that is the number that reproduces Aaron Judge's known
  figure through the 2020 proration. Changing it would move published output
  to match a value nobody here has measured.

### The refactor changed no published number, and that was proved

The risk in parameterizing a working engine is a silent one-day drift across
5,578 players. So a snapshot of `compute_service_time()` over **every cached
player, in two carry-in configurations — 2,764 results** — was taken before
the change and diffed after.

```
205 tests -> 230 tests, all passing
2,764 snapshot results: byte-identical
index.json: only the new `rules` block differs; all 5,578 player rows identical
1,364 player pages: unchanged except the daily date stamp
Super Two cutoffs: 2.137 / 2.135 / 2.130 / 2.135 / 2.116 — unchanged
```

And a positive control, because a parameter that changes nothing might not be
wired in at all: running the 2025 class at a hypothetical 17% instead of 22%
moves the cutoff 2.137 → 2.145.

---

## The duty-day tool (`/taxes.html`)

Logs every duty day by jurisdiction across a season, allocates a salary
against them, and produces a worksheet for a CPA. Entirely in the browser.

```
(duty days in jurisdiction / total duty days) * allocable income
```

### Rates: three tiers, because "verified" has to keep meaning something

**Changed 2026-09-02, after the owner asked for rough estimates.** The first
version refused to produce any dollar figure for an unverified jurisdiction.
The owner pushed back, correctly — the brief's own §10 asks for "a real but
incomplete answer" and warns that a crippled demo damages trust.

The refusal had been stated too broadly. The actual blocker was narrower: the
build environment blocks every primary source at the network egress layer —
state revenue sites, the IRS, the Tax Foundation, Wikipedia, all of them — so
there were no rates to use at all. Web *search* works; web *fetch* does not.

So rates now come in three tiers, and the tier is carried in the data:

| tier | what it means | produces a number? |
|---|---|---|
| `verified` | a person read it off the jurisdiction's own guidance | yes |
| `estimate_unverified` | compiled from web-search summaries of secondary tax sites | **yes, labelled as rough everywhere** |
| `conflicting_sources` / no rate | sources disagreed, or nobody has entered one | no |

14 jurisdictions are on the estimate tier, covering nearly every ballpark:
AZ CA CO DC IL MA MD MI MN MO NY OH PA WI. The nine no-wage-tax states stay
`verified` because that is structural rather than a rate lookup.

**Georgia is deliberately left with no rate at all.** Two search summaries
returned 5.19% and 5.49% on the same day. That single disagreement is the
best argument for the tier system existing, and picking one would have been a
coin flip presented as a figure.

⚠️ **`rate_for_estimate` is not the headline top rate, and must not be
"corrected" to it.** New York's 10.9% does not begin until $25M; the band
almost every major league salary sits in is 9.65%. Storing the headline rate
would overstate essentially every player. Same shape in Massachusetts (5%
flat plus the 4% surtax above $1,107,750) and California (12.3% plus the 1%
MHST over $1M).

### Three things the estimate does not do, all of which move the number

1. **No resident credit.** A domicile state generally credits tax paid to
   other states, so summing per-state liabilities overstates the real total.
   The tool says so wherever a total appears.

   ⚠️ **And it must not say so when the domicile has no income tax.** A
   player domiciled in Florida or Texas — which is most of them, and for this
   exact reason — has no home-state tax for a credit to offset, so for him the
   sum is *closer* to the truth, not further from it. The first version of
   this warning told a Florida player his home state would credit him, which
   is precisely backwards. Both branches are pinned by a test.
2. **No local or city tax.** Philadelphia, Pittsburgh, the Ohio
   municipalities, Detroit, NYC and the Maryland counties all levy on top.
   Flagged per jurisdiction, never calculated.
3. **One marginal rate, not a bracket walk.** Fine for a major league salary
   in the top band; wrong for a minor league one.

### The thing it still will not do

**It does not invent a rate for a jurisdiction that has none.** 28 of the 52
jurisdictions have no rate from either tier, and Georgia has none because its
sources conflicted. For those the tool still counts the days and computes the
allocation percentage — the laborious, rate-independent work a preparer
actually wants — and reports the liability as `null` with a reason, with the
partial total flagged in the UI and in the export.

Only **9 jurisdictions are seeded verified**: AK, FL, NH, NV, SD, TN, TX, WA,
WY — the states with no wage income tax. That is a structural fact about a
state's tax system rather than a rate-table lookup, stable across years, and
the one class of entry that could be established with confidence here.

An invariant pins it, checked on both sides of the fence (a JS test and
`validate_published.py`): **a jurisdiction carrying a rate must declare which
tier it came from — `verified` or `estimate_unverified` — and an estimate-tier
entry must record its source.** There is no third option, and in particular no
rate sitting under a bare `unverified`.

This follows the project's oldest rule — a missing number is safe, a wrong one
is not — and the brief said the same thing independently.

### Subtleties worth not rediscovering

* **A day in a no-tax state is not a free day.** It earns no Florida tax but
  it sits in the denominator and lowers every other state's share. Pinned as a
  test, because the intuition runs the other way.
* **Allocations reconcile exactly.** Largest-remainder apportionment, not
  naive rounding: a CPA document whose column sums to $2,999,999.94 against a
  $3,000,000 salary gets queried, and rightly.
* **Dates step in UTC.** `new Date("2026-04-01")` in local time shifts the day
  backwards west of UTC and would put a game in the wrong state for anyone on
  the west coast.
* **A doubleheader is two games and one duty day.**
* **Toronto is `CA-ON`, never flattened into a US state.** A road trip to
  Canada is a foreign filing question. It is carried explicitly so those days
  cannot vanish from the denominator, and it warns rather than estimating.
* **An unknown day type is excluded AND reported.** Quietly folding a day type
  the rules file has never heard of into the denominator would move every
  jurisdiction's number without saying so.
* **The app proposes; the player confirms.** Every proposed day is
  `confirmed: false` with a `source` recording where the guess came from, and
  the export states how many days were confirmed and how.

### Why the engine is JavaScript when the pipeline is Python

Not a second copy of anything. The service-time engine is Python because it
runs at build time in an Action; this engine runs per-user, in the browser, on
numbers the user typed, where there is no Python. **There is no Python
duty-day engine and none should be written.** One domain, one implementation.

Tests run under `node --test` with no npm, no `package.json` and no build
step, matching the rule that `python tests/test_service_time.py` needs nothing
installed either. The engine is exported dual-mode (CommonJS for Node, a
global for the browser) precisely so neither side needs a bundler.

### Schedules

`scripts/fetch_schedules.py` publishes one file per club per season to
`docs/data/schedules/<season>/<teamId>.json`, sharded for the same reason the
profiles are: a player opens exactly one.

The field that matters is **the state the game is PLAYED in**, not the club's
own home state. A venue that cannot be resolved to a jurisdiction — an
international series in Mexico City, London or Tokyo — is published as `null`
and reported loudly, so the UI asks rather than guessing a country.

It runs daily rather than once a season, because rainouts, doubleheaders and
postseason dates genuinely rewrite the calendar, and a duty day in the wrong
state is a wrong allocation. It is `continue-on-error` in the workflow: the
service-time pipeline is the primary job and must not be lost to the schedule
endpoint having a bad morning. It is skipped under `--recompute-derived`,
which promises to make no API calls at all.

⚠️ **The schedules have never been fetched live.** The sandbox this was built
in blocks `statsapi.mlb.com` at the network policy, so the parser was verified
against a recorded fixture covering the Toronto, unresolvable-venue,
doubleheader and spring-training cases. **The first live run needs watching**
— it is the one part of this change that has not touched the real API.

### What the first live schedule run taught us

**Checked 2026-09-08**, six days after shipping. The daily job has run every
day since (commits 09-02 through 09-07), and `fetch_schedules.py` — the one
piece that had never touched the real API — worked. But the live payload was
not the shape the fixture implied, and two things came back wrong.

**1. 52 "clubs", not 30. FIXED.** Spring training puts major league clubs
against college programmes, national teams and minor league affiliates, and
those opponents come back from `/schedule` with their own team ids. All 22 of
them got a published file and an index entry, with `team: null` — so the club
dropdown on `/taxes.html` listed raw ids like `4612` beside real clubs.

`MLB_CLUB_IDS` now filters the output, and a run that does not write exactly
30 clubs says so loudly on stderr — a missing club is a player who cannot
pick his own team, which would otherwise show up only as an oddly short
dropdown. Filtered **by id, not by "does it have a name"**: a name lookup
that failed for any reason would then silently drop real clubs, which is the
same shape as the MLB-club filter in the transaction pipeline and wrong for
the same reason.

⚠️ **The fixture could not have caught this**, and that is the lesson. It was
hand-built from four games between three real clubs, so it had no spring
training opponent in it at all. A fixture written from an assumption about a
payload tests the assumption, not the payload.

**2. 110 games with no jurisdiction. NOT a defect.** Broken down:

| count | venue | what it is |
|---|---|---|
| 92 | "AL Stadium" / "NL Stadium" | postseason placeholders, venue not yet known |
| 14 | "TBD" | same |
| 4 | Estadio Alfredo Harp Helú | the Mexico City Series, genuinely foreign |

The engine handles all of them correctly — a null jurisdiction is published
as null and the UI asks rather than guessing. The postseason placeholders are
slightly untidy (they are not really scheduled games) but they are safe, and
suppressing them would need a rule about which game types are real, which is
more risk than the untidiness is worth.

**3. Three clubs have no single home state, and that is correct.** The
Athletics play home games at Sutter Health Park in Sacramento (75), Hohokam
Stadium in Arizona (15) and Las Vegas Ballpark (8) — the relocation, mid-flight.
Milwaukee and Minnesota each have a neutral-site series. `home_state` is null
for those three and `home_states` carries the list.

The UI degrades correctly: the player picks his own home state in the form and
that takes precedence (`profile.homeState || doc.home_state`), so a null only
means one field cannot be prefilled. Worth knowing before anyone "fixes"
`home_state` by picking the commonest state — for an Athletic that would be
right, and for a genuine two-park season it would quietly misplace duty days.

### `config/` is published, and the copy is checked

`config/` sits outside `docs/`, and Pages serves `docs/` as the site root, so
the browser cannot reach it. `publish_config()` copies it to
`docs/data/config/` on every run.

A published copy that drifts from its source is the same failure this project
already had when `index.json` sat frozen while the database updated underneath
it — the tool would compute against a different tax table than the repo's, and
nothing would say so. `validate_published.py` now fails on any drift, on a
missing file, and on an orphan. Verified by deliberately corrupting the copy
and watching it fail.

---

## A bug found on the way: one page claimed to change every day

`_VOLATILE_RE` strips the footer date stamp before hashing a page, so that
`lastmod` only moves when content really moves. It matched `"Last updated
<date>"` — the wording on every *generated* page. The hand-written explainer
`docs/service-time.html` says `"Updated <date>"`, so it never matched, and
that one URL carried a fresh `lastmod` every single day.

A sitemap that cries wolf on one URL is the same failure as one that cries
wolf on all of them, just quieter.

⚠️ **The fix has a trap worth recording.** The obvious version — widen the
pattern and neutralize the replacement to `"updated."` — changes the *stable
text that gets hashed*, which rehashes all 1,396 pages and bumps every
sitemap `lastmod` to today for nothing. Measured: 1,396 of 1,396 "changed".
Keeping the replacement string exactly `"Last updated."` and widening only the
match moves **1 page, the one that was actually broken.**

Hand-written pages are now content-hashed from disk too (`HAND_WRITTEN_PAGES`),
so `taxes.html` and `neutrality.html` get an honest `lastmod` rather than
today's date forever.

---

# The third tool: the contract clock (`/contract.html`)

**Shipped 2026-09-02.** Phase 2 of the brief. Built free and client-side like
the duty-day tool, and — more importantly — built around one blunt fact.

## The thing that decides the whole shape: there is no salary data

The brief's Module B (projected arbitration salaries, net) and Module C (the
extension analyzer, with a modelled decline branch, breakeven and a comp set)
both need league-wide salary data. **This project has none, and no permitted
source has been found.**

* The service-time database has never held salaries.
* Published arbitration projections are someone else's work. Republishing
  them is the same line already drawn over Baseball Reference's figures and
  over MLB's photographs.
* No free, machine-readable, permitted salary source turned up.

So the **decline branch is absent, not approximated.** No modelled arb path,
no free-agent outcome, no breakeven, no comps. A breakeven number assembled
from invented salaries would be the most confident-looking and least
defensible figure on the site, and it would be aimed at the single highest-
stakes decision a player makes.

`valueOffer()` ships `declineModelled: false` in its result and the page
carries a panel saying so in plain words. A caller cannot present the accept
side as a comparison by omission.

**If salary data is ever licensed, that is the unlock for Modules B and C.**
Nothing else is blocking them.

## What IS built, and what each rests on

| module | status | rests on |
|---|---|---|
| A — clock | **built** | the existing database |
| B — money | **partial** | the user's own numbers; no arb projection |
| C — extension analyzer | **accept side only** | the offer the user types |
| D — ruleset comparison | **built** | config/cba/, already there |

Status unchanged by the 2026-10-25 rebuild (see "The contract clock
rebuilt" below) — what changed is which module the page opens on (a short
answer built on A, with B and C's absences stated in plain language) rather
than what each module can do.

### Projections are measured, not assumed

The obvious way to answer "when do I reach free agency?" is to assume a full
season every year. That produces the most optimistic possible date and
presents it as the answer.

`scripts/accrual_model.py` measures it instead. For every player-season in
the database where a player was in the majors, it records what he accrued
**the following** season, banded by cumulative service. **16,333 transitions**
across two decades:

| band | n | p20 | p50 | p80 | full yr | zero |
|---|---|---|---|---|---|---|
| 0.000-1.000 | 6,197 | 32 | 124 | 172 | 36% | 7% |
| 1.000-2.000 | 2,137 | 61 | 172 | 172 | 56% | 6% |
| 2.000-3.000 | 1,677 | 82 | 172 | 172 | 64% | 6% |
| 3.000-4.000 | 1,325 | 108 | 172 | 172 | 70% | 4% |
| 4.000-5.000 | 1,317 | 151 | 172 | 172 | 77% | 4% |
| 5.000-6.000 | 1,041 | 172 | 172 | 172 | 82% | 2% |
| 6.000+ | 2,639 | 172 | 172 | 172 | 82% | 2% |

The gradient is survivorship and it is the whole point: a player at 5-6 years
is one who kept a job, so his band is flat at the cap. A player at 0-1 has a
p20 of 32 days. **A 2.100 player projects to free agency in 2030 on the
median and 2034 at p20** — a four-year spread that a full-season assumption
would have hidden entirely.

Three exclusions, each for a reason: prorated seasons (2020's counts are not
comparable), the current unfinished season (it would understate every band),
and `presumed` seasons (credited from the debut date, so they cluster at the
cap by construction and would bias every band upward exactly where the feed
is thinnest).

⚠️ **Conditioned on being in the majors the previous season**, which is the
question a reader is actually asking. Including players already out of
baseball would drag every band toward zero and answer a question nobody
asked.

A band below `MIN_BAND_SAMPLE` (100) reports `enough_data: false` and the page
refuses to project rather than drawing a distribution through a handful of
careers — the same instinct as `MIN_CLASS_SIZE` in `super_two.py`.

### "Never recommend" is a test, not a promise

§3.4 of the brief is a hard line: the tool reports and never says take it,
decline it, or you should. Copy review is easy to promise and easy to forget,
so `tests/contract.test.cjs` greps the engine and the page for directive
vocabulary and fails on a hit.

⚠️ **The banned-phrase list lives in the test and only there.** The first run
failed on `docs/contract.js`'s own header comment, which had helpfully spelled
the phrases out. The lint was right. Comments are checked too, deliberately: a
phrase in a comment today is a phrase in the UI after one refactor.

Disclaimers are exempted by context (`not ... advice`), because "this is not
financial advice" must not trip a check for advice.

### Details worth not rediscovering

* **`2.100` is 2 years and 100 days, not 2.1 years.** The page parses and
  rejects accordingly, and says so when parsing fails. It is the commonest
  way to misread the notation.
* **A zero accrual rate reports "not reached at this rate", never a year.**
  A band whose p20 is 0 would otherwise render free agency in 2125.
  `seasonsToReach()` returns null and the null propagates to the cell.
* **A season is capped at the credited maximum**, so no rate of accrual buys
  a shortcut. 200 days still credits 172.
* **Non-guaranteed money is reported separately, never added.** A club option
  in the total would overstate an offer by exactly the amount most likely to
  vanish.
* **Present value is exposed with a user-set rate**, defaulting to 5%, because
  the right rate is a judgement about the reader's alternatives rather than a
  fact the tool knows. Deferred money without PV adjustment misleads.
* **Every deduction rate is the user's input**, and the result says so
  (`allRatesAreUserInputs`). The engine holds no federal bracket table, no
  agent-commission figure and no dues schedule, and does not pretend to — the
  same rule that governs the tax table.
* **Comparing against `2027.json` refuses** rather than returning a delta
  against nulls, which would be a large and meaningless number.

## The contract page audited (2026-09-08)

Read end to end after the maintenance pass, on the question "what needs
improving". **The engine is sound** — `contract.js` refuses what it cannot
know, `netOf()` holds no rate table, `valueOffer()` ships
`declineModelled: false`. Three real defects, all in the layer around it, and
none in the arithmetic the tests already cover.

### 1. The projection held one accrual band for the whole walk

`seasonsToReach()` takes a flat per-season rate, and `project()` passed it the
band the player is in **today**, for a path spanning up to a decade. The model
is banded by cumulative service precisely *because* the rate rises with it:

| band | p20 |
|---|---|
| 0.000-1.000 | 32 |
| 2.000-3.000 | 82 |
| 5.000-6.000 | 172 |

A player who accrues a p20 season is, by the next spring, a player with more
service and therefore in a band whose own p20 is higher. Holding the first
band compounds a rookie's worst season across a career:

| 0.086 player → free agency | seasons | renders as |
|---|---|---|
| one band held | **30** | 2056 |
| re-banded | **12** | 2038 |

**Thirty seasons is not a slow career, it is an arithmetic artefact**, and it
sat in the leftmost column of the projection table. p50 and p80 move barely at
all (6 → 6), which is exactly why nobody caught it — the bug is only visible in
the band where the rates actually differ, and the eye goes to the median.

`seasonsToReachBanded()` re-reads the band each season. `seasonsToReach()`
stays, flat and exact, because `compareRulesets()` needs it and its tests pin
it.

⚠️ **A thin band stops the walk, it does not borrow a neighbour's rate.**
`MIN_BAND_SAMPLE` exists so a band measured on a handful of careers refuses to
project; walking *through* such a band on the adjacent band's number would
defeat that precisely on the long paths, which cross the most bands.

### 2. The player picker keyed on the name

*"Never key this dataset by name"* is one of the oldest rules in this file —
two Logan Allens, two Luis Perdomos — and the contract page did:

```js
const match = PLAYERS.find((p) => p.name === e.target.value);
```

**Two players called Max Muncy are on 40-man rosters right now:**

| id | club | days | figure |
|---|---|---|---|
| 691777 | Athletics | 289 | 1.117 |
| 571970 | Los Angeles Dodgers | 1,741 | 10.021 |

`find()` returns the first, so a reader got an **eight-and-a-half-year error**
inside a contract decision, silently. 36 names are duplicated across the whole
database.

Selection now goes through a label map built alongside the datalist
(`buildPlayerList()` writes both, so they cannot drift), keyed on
name-plus-club with the id appended if that ever collides. A *typed* name that
is ambiguous refuses and names the candidates rather than picking one — the
same instinct as everything else here: a missing answer is safe, a wrong one
is not.

### 3. The advice lint never read the file that writes the sentences

`tests/contract.test.cjs` greps for directive vocabulary. Its file list was:

```js
["docs/contract.js", "docs/contract.html", "docs/contract.js"]
```

`docs/contract.js` twice, and **`docs/contract-page.js` not at all** — the UI
file, which composes nearly every user-facing sentence on the page, and whose
own header comment says *"the banned vocabulary is listed in
tests/contract.test.cjs, which greps this file too."* It did not. The file
passes clean now that it is actually read, so nothing had drifted through the
hole — but a lint that does not read the UI is not a lint, and the list now
asserts each file exists rather than silently filtering a typo away.

### 4. The homepage linked to neither other tool

`docs/index.html` carried exactly three internal links — `service-time.html`,
`t/`, `alumni/` — and **not `contract.html` or `taxes.html`**. Both were in the
sitemap and in every other page's footer, and unreachable from the one page
that carries the site's inbound links. That is the precise profile of a page
Search Console reports as *discovered — currently not indexed*, and it applied
to two of the site's three tools.

### What was deliberately NOT changed

* **No new data source.** Modules B and C stay absent — see below.
* **The offer panel's rates stay user inputs.** The tool holding a federal
  bracket table or an agent-commission figure is the same failure as inventing
  a state tax rate.
* **No persistence and no export.** Real gaps (the duty-day tool has both),
  but features rather than defects, and the owner's call.

## The contract clock rebuilt: short answer, research, navigation, statistics

**Merged 2026-10-25** (`a46531b9f`), after six weeks of work on a branch.
Full detail is in `handoff/contract-and-profiles.md`; this is the pointer so
the work is not invisible to a session that only reads this file.

**The page now opens on the short answer**, not the five-panel tool: pick a
player or type a service figure (`2.100` = 2 years, 100 days) and get his
arbitration year, free-agency year, each with an age and a p20-p80 spread,
and what he is paid until then (league minimum, or "Negotiable" once
arbitration-eligible). The original five panels are unchanged, behind a
"Show the full tool" toggle remembered per browser.

**The shape came from reading the peer-reviewed literature, not guessing.**
`research/valuation-literature.md` tags 17 works by how well-sourced they
are (`verified` = read in full, down to `not_peer_reviewed`). The finding
that decided the page's shape: published estimates of what a restricted
player captures of his own value range from about a tenth to essentially
all of it, and the spread is mostly *method*, not disagreement about the
player — so the stage panel now explains the bargaining-rights mechanism at
each threshold and never states a dollar share of value.
`tests/contract.test.cjs` greps the engine and the page for a percentage to
keep it that way.

**Age at threshold.** `birthDate`, present in the `/people` response all
along and previously discarded, is now stored as `birth_year` (year only,
never a date) and drives an age column next to every projected year —
because every threshold here is service-based and every valuation result in
the literature is age-based, and the two come apart for a late debut.

**Site navigation** (`NAV_SECTIONS` / `_site_nav()` in
`scripts/write_player_pages.py`) now runs across every generated page plus
the hand-written ones: Service time, By club, Previous players, What is
service time?, Contract clock, Duty days, Neutrality. The two unfinished
tools carry an "in development" `.nav-tag`. Tests pin both halves:
`test_the_site_nav_is_the_same_on_every_page` checks every hand-written and
generated page reaches the same set of destinations, and
`test_the_two_unfinished_tools_are_marked_in_the_nav` checks exactly
`contract.html` and `taxes.html` carry the tag, everywhere they are linked.

**A statistics tab** on every player profile (`renderStatsPanel`,
`statsTable`, `wireProfileTabs` in `docs/app.js`) shows season-by-season
hitting or pitching from the yearByYear statline the `/people` hydrate
already returns — `season_stats_from_bio()` in `scripts/fetch_mlb_data.py`
now keeps the field `season_teams_from_bio()` always threw away, so this
cost no extra API call. No WAR (not an MLB-published field; the public
sources forbid scraping) and no salary — the panel says so rather than
quietly lacking the column.

⚠️ **Known open issues, not yet fixed** (full list in
`handoff/contract-and-profiles.md` §6): the statistics tab is empty for
most non-rostered players, with copy that wrongly implies it will "fill in
on the next run"; about 11% of accruing rostered seasons have no statline,
growing toward the present, cause unconfirmed; a traded player's stats tab
keeps only the later club's season line, dropping the first club's counting
stats, on an API-ordering assumption that has not been checked live; the
offer panel's default rates (4% commission, 35% federal, 5% discount) are
unsourced; and the short answer's league-minimum figure is a fixed
2026 dollar amount that overstates earlier seasons.

## Discoverability: every rostered player has a real page

**Shipped 2026-08-25.** Until then the whole site was one URL. A profile
opened behind a `#` fragment, which no search engine follows, so a person
googling "Bo Bichette service time" could not land on the answer this
project computes — the single thing it exists to publish.

`scripts/write_player_pages.py` writes one static HTML file per rostered
player to `docs/p/<id>-<slug>.html`, plus `sitemap.xml` and `robots.txt`. It
runs from `_write_outputs()`, so the daily job and the backfill both keep it
current with no extra step.

### Why static files and not a routing shim

The tempting cheap fix is to let `app.js` read a path like `/p/592450` and
render the profile client-side. **It cannot work on GitHub Pages**, which
returns a genuine HTTP 404 for a path with no file behind it. A crawler sees
the 404 and stops; there is no JavaScript running to rescue it. Static files
are not the heavyweight option here, they are the only option.

The cost is bounded and was measured before committing to it: 1,358 files,
7.1 MB, written in about two seconds. They are rebuilt **wholesale** —
`shutil.rmtree` then regenerate — so a player who drops off a 40-man loses
his page rather than leaving a stale one to be indexed forever.

### Rostered players only, deliberately

`_should_publish()` gates on `on_40_man`. Retired players are four fifths of
the database and would be four fifths of the pages; the owner's call was to
publish current players first and see how they index. Widening it is one
line — see "Immediate next steps".

### Three things the pages have to get right

**1. Each page must stand alone.** A crawler and a first-time visitor both
arrive with no context, so every page carries the player's figure in its
`<title>`, a meta description, JSON-LD, and — the part that is easy to skip
— the same "this is an estimate, not an official MLB/MLBPA figure" caveat
the main site carries. A page that presents the number without it would be
the one page a stranger ever reads.

**2. The table must link with a real `href`.** A crawler follows links, not
click handlers. `playerHref()` emits `<a href="p/...">` for rostered players
and the click handler still opens the overlay, so nothing changes for a
person browsing the table while middle-click and "open in new tab" now work.
Non-rostered players have no page, so they stay a `<button>` — a link to a
404 is worse than no link.

**3. The two slug functions must never drift.** `slug()` in
`write_player_pages.py` builds the *filename*; `playerSlug()` in `app.js`
builds the *href*. A disagreement between them is a 404 on every affected
player, and it is silent — nothing in the pipeline would notice. They are
cross-checked against every distinct name in the database (5,539 of them
across 5,574 players; 0 mismatches, re-verified 2026-08-28), and
`validate_published.py` now resolves every internal link on every generated
page against the filesystem, so a drift fails the check rather than shipping
1,358 quiet 404s.

### The page has to name the statistic, and say the figure in words

**Shipped 2026-08-28.** Two changes, both aimed at the one search this
project exists to answer — "*&lt;player&gt;* service time".

**The `<h1>` was the player's name alone.** The `<title>` already read
"Justin Verlander — service time", but the most important heading on the
page did not contain the term the page is searched for. It now reads
"Justin Verlander service time", matching both the query and the title.

**And the page led with the facts grid**, which states `21.075` and never
says what that notation means. Y.DDD is precise, it is what front offices
use, and it is unreadable to exactly the person who just googled the term
and landed here. A sentence under the heading now spells it out:

> Justin Verlander has an estimated **21 years and 75 days** of major
> league service time — 21.075 in the notation clubs use, from 3687 days
> credited on a major league roster.

The Y.DDD figure stays on the page; it is now *explained* rather than
assumed. `_plain_figure()` does the conversion and is singular-correct at
both ends (`1.001` → "1 year and 1 day", `0.001` → "1 day").

**A player with no service time gets a different sentence**, because the
template otherwise produced "an estimated 0 days of major league service
time (0.000), from 0 days credited" — which reads like a bug rather than a
fact. Its second clause ("he is on a 40-man roster but…") is *conditional
on `on_40_man`*, so widening `_should_publish()` to non-rostered players —
the open decision above — cannot make the page assert something false.

### `--recompute-derived` is reachable from a workflow now

`update_service_time.py` has had the flag since the Super Two work — reload
the stored database, redo the derived passes, rewrite the published files,
no API calls — and **no workflow could reach it**, so a change to a *page
template* cost a full 30-minute re-fetch of transactions that had not
changed. The daily workflow now takes a `recompute_derived` input.

It still honours the 8am gate, so a manual run needs `force: true`
alongside it.

### Accents are transliterated, not stripped

The first version ran `[^a-z0-9]+ -> "-"` over the raw name, which turned
"Adolis García" into `adolis-garc-a` and "Agustín Ramírez" into
`agust-n-ram-rez` — the accented letter vanishing entirely rather than
degrading to ASCII. Roughly a quarter of a 40-man roster has an accent in
the name, so this was not an edge case.

Both functions now NFKD-normalize and drop combining marks, which leaves the
base letter behind (`garcía` → `garcia`), with a small explicit map for the
characters NFKD will not decompose (`ø`, `ł`, `æ`, `ß`, `đ`, `þ`). Verified
identical across all 5,539 distinct names in Python and in Node
(re-verified 2026-08-28 after the v5 recompute).

### Moving to a domain is one file: `docs/CNAME`

`SITE_URL` is **derived from `docs/CNAME`**, the same file GitHub Pages reads
to decide the domain — so the two can never disagree. `echo example.com >
docs/CNAME`, rerun the pipeline, and every canonical, `og:url`, sitemap entry
and JSON-LD `url` follows. `BASE_PATH` collapses from
`/MLB-Service-Time-Tracker/` to `/` at the same time, because a custom domain
is served from the root and a project page is not.

**One hand edit remains** and it is deliberately not automated:
`docs/index.html` is hand-maintained and carries its own absolute `og:url`.
`validate_published.py` fails loudly and names it, so the switch cannot ship
half-done. Everything else is generated. Dry-run the whole thing by writing a
CNAME, regenerating, running the validator, then deleting it again.

A stale canonical is worse than no canonical: it tells a search engine the
real page lives at a URL that no longer serves it.

### `docs/404.html` is generated, for one specific reason

GitHub Pages serves `404.html` for any unknown path on the site — including
paths under `/p/`, which is exactly where a stale or mistyped player URL
lands. **So every URL in it has to be site-absolute.** A relative
`styles.css` resolves against `/p/` for a bad player URL, 404s in turn, and
leaves an unstyled error page.

It used to be hand-written, which made those absolute paths the one thing
guaranteed to break on a domain move. It is now generated from `BASE_PATH`,
so it cannot.

It is `noindex`, and it names the real reason a link goes stale: pages exist
for current players only and are removed when a player drops off a 40-man.

### Club pages, so the player pages are not crawl leaves

Every player page used to be reachable only from the index and to link only
back to it — the flattest possible structure, and one that gives a crawler no
reason to treat any of it as a coherent section.

`docs/t/<club-slug>.html` is one page per club: its whole 40-man, sorted by
service time, with free-agency / arbitration / Super Two counts. Player pages
link up to their club, club pages link down to each player, and both carry
`BreadcrumbList` JSON-LD. 30 files, 0.3 MB.

They are also the query people actually type. "Phillies arbitration eligible"
is a far commoner search than any single player's name.

**`docs/t/index.html` is the directory**, and it exists so the hubs are one
hop from the homepage rather than three. Before it, a club page was reachable
only through a player page — index → player → club, exactly backwards for
pages meant to *be* the section hubs.

It is also why `index.html` carries **one** hand-written link, `t/`, rather
than 30 club links. A hand-maintained file holding 30 slugs would silently
404 one of them the first time a club renamed, and the Athletics have already
done that once. `validate_published.py` resolves that link too — a directory
href is checked against the `index.html` that actually serves it, so an empty
`t/` fails rather than passing as "a directory exists".

**A wording trap:** a 40-man roster can hold more than 40 — players on the
60-day IL stay on it without counting against the limit, and the Phillies
page reads 45. The count is exactly what MLB's roster endpoint returns, but
"all 45 players on the 40-man" reads like a contradiction, so the copy says
"45 players" without the "all".

### `lastmod` has to mean something or it means nothing

Every sitemap URL used to carry today's date, every day. In season that is
roughly half true — an accruing player really does gain a day — but the other
half of the roster does not move, and between the World Series and Opening Day
*nothing* does. A sitemap claiming 1,390 daily changes through a five-month
offseason is the textbook unreliable-`lastmod`, and Google's documented
response is to ignore `lastmod` for the whole site.

So each rendered page is hashed and the date only moves when the hash does.
`docs/data/page_lastmod.json` holds `{path: {hash, lastmod}}`.

Three decisions worth keeping:

* **Hash the rendered HTML, not the record.** A template change really does
  change the page, and hashing the underlying figures would miss it.
* **Strip the footer stamp first.** "Last updated YYYY-MM-DD" moves on every
  page every day, so without `_VOLATILE_RE` nothing would ever compare equal
  and the whole thing would be an expensive no-op.
* **A missing manifest degrades to "everything changed today"** — which is
  exactly the old behaviour, so losing the file can never publish a date that
  is wrong in a harmful direction.

It lives under `docs/data/`, which both workflows already stage, so this
needed no workflow change — unlike every other generated path.

Verified by simulating the next day's run: with identical data, 0 of 1,389
pages moved; with one player given a day, exactly 2 moved — his page and his
club's.

### The truthful sitemap was still costing the crawl budget

**Found 2026-09-08 from Search Console**, which reported **782 pages
"Discovered — currently not indexed"** against ~620 indexed, eight days after
the sitemap was submitted.

The section above fixed a sitemap that *lied* — every URL claiming today's date
whether or not anything moved. What it did not fix is that the truthful version
is nearly as bad for a new domain. Measured across five consecutive daily
commits:

| commit | URLs claiming they changed that day |
|---|---|
| 09-03 | 1,141 of 1,406 |
| 09-04 | 1,138 of 1,406 |
| 09-05 | 1,143 of 1,407 |
| 09-06 | 1,144 of 1,404 |
| 09-07 | 1,143 of 1,405 |

**81% of the site, every single day, and all of it true** — an accruing player
gains a day, so his figure really does move. Diffed at N vs N+1 days, exactly
sixteen lines change on a player page and every one is the same two numbers:

```
8.156 -> 8.157        1532 -> 1533
```

Same club, same status, same season rows, same words. Google asks that
`lastmod` carry the last **significant** modification, and a counter ticking by
one is not that — so an eight-day-old domain with a small crawl budget was
spending it re-fetching 81% of the site daily while 782 pages had never been
crawled once.

**The fix is the judgement `_VOLATILE_RE` already makes about the footer date,
extended to the figures that behave the same way.** `_content_key()` now
normalises the Y.DDD figure, the spelled-out figure, the day counts and the
meter percentage before hashing.

*Simulated over all 1,370 player pages, one ordinary in-season day:*

| | pages whose `lastmod` would move |
|---|---|
| before | **1,348** (98%) |
| after | **4** (0%) |

⚠️ **What still moves a date, deliberately** — and all six are pinned by
`test_the_daily_service_time_tick_is_not_a_content_change()`: a status change
(the badge text differs), a trade (the club name differs), a new season row
(the YEAR is not normalised — only `<td class='n'>` day cells are), a name
change, and any template edit (the surrounding markup is hashed as before).

⚠️ **The first pass at the normalisation list missed one**, and the method is
the point: rather than reading the template and reasoning about it, diff the
*normalised* text at N vs N+1 and look at the residue. It was
`_plain_figure()`'s "8 years and 156 days" in the lede. Do that rather than
trusting a reading.

**One-time cost, accepted:** changing what gets hashed rehashes every page
once, so all 1,406 `lastmod`s move to today on the first run. They were all
claiming today anyway, so nothing is lost.

### The sitemap is split by section, behind an index

Same date, same cause. Search Console reports indexed-vs-submitted **per
sitemap**, and one flat file of 1,406 URLs cannot say *which* 782 pages went
unindexed — which is exactly the question.

```
sitemap.xml            <- now a <sitemapindex>
  sitemap-core.xml         6 URLs   home, explainer, taxes, contract, neutrality, t/
  sitemap-clubs.xml       30 URLs
  sitemap-players.xml  1,370 URLs
```

**`sitemap.xml` stays the entry point**, so the URL already submitted to Search
Console keeps working and Google discovers the children itself — nothing has to
be re-submitted by hand, and `robots.txt` is unchanged.

The next report then answers the question directly: club pages indexing while
player pages do not is a statement about **thin templated pages**; both lagging
equally is a statement about **site age**.

### Publication widened to 2,466 alumni — as a measured batch, not all of them

**Decided by the owner 2026-09-08**, replacing the "hold until there is traffic
data" entry. The data arrived and it argued against publishing all 4,222: 782
pages were already sitting un-indexed, and the non-rostered population is
measurably the weaker half.

| | published before | the 2,466 added | the 1,756 still held |
|---|---|---|---|
| declare missing seasons | 0% | **0%** | most of them |
| credited seasons that are `presumed` | 0% | **0%** | 16% overall |
| more than one credited season | — | **all** | many have one or none |

`_is_alumnus()` is the rule: **not on a 40-man, `missing_seasons == 0`, and
more than one credited season.** Both conditions are about whether the page can
stand on its own — the feed can see the front of the career, and there is more
than a single figure to show. Site went **1,370 → 3,836 pages, 6.9 → 19.2 MB**.

**Three things had to move with it, and each would have quietly broken the
experiment:**

1. **Club pages must exclude them.** `_write_club_pages()` grouped `published`
   by club, which was the 40-man by definition until it wasn't. A retired
   player's stored `team` is stale by construction, so he would have been
   listed on that club's 40-man page — the category error already fixed once in
   the table's payload. The filter is explicit now, and pinned by a test.
2. **They would otherwise be orphans.** With club pages excluding them, a
   published alumnus has *no* inbound internal link — reachable only from the
   sitemap, which is the worst possible start for a page whose whole purpose is
   to be found, and would have made the experiment prove nothing. Hence
   **`/alumni/`**: an A–Z directory by surname, 26 letter pages, linked from
   `index.html`. That is the **second and last** hand-written link into the
   generated section, and it exists for the same reason `t/` does — a stable
   directory URL rather than thousands of slugs in a hand-maintained file.
   Depth is now home → alumni/ → letter → player, matching the 40-man's
   home → t/ → club → player. A test asserts zero orphans.
3. **The page must not print a stale club as current.** The subtitle read
   "Atlanta Braves · C" and the meta description "service time **with** Atlanta
   Braves". `_club_phrase()` makes it "**Last with** Atlanta Braves" for anyone
   off a 40-man. Verified across all 2,466: zero present-tense club claims.

**`sitemap-alumni.xml` is the point of doing it this way.** Search Console
reports indexed-vs-submitted per sitemap, so in a fortnight it answers the
question directly — do retired-player pages index at all? — without
confounding it with the 40-man. **Do not publish the remaining 1,756 until that
file has reported.**

⚠️ **`index.json` grew a `has_page` column**, because the browser cannot
evaluate `_should_publish()` — the compact index carries no season breakdown,
so it cannot count credited seasons. `playerHref()` reads the flag rather than
re-deriving the rule, which would be exactly the drift the CBA thresholds were
consolidated to stop. `validate_published.py` now reads rows through the
payload's own `fields` list instead of unpacking a fixed arity — adding the
column broke it with "too many values to unpack", and a checker that must be
edited for every new column will eventually be edited wrongly.

### What the indexing numbers are actually measuring, and what was NOT changed

Two more things were measured and left alone, because both are the owner's call
rather than a defect:

* **Crawl depth and inbound links.** The homepage's static HTML contains
  **exactly two internal links** — `service-time.html` and `t/` — because the
  player table is rendered by `app.js` from `index.json`. So a crawler that
  does not run JavaScript sees no player links at all, and every one of the
  1,370 player pages sits **three hops from home with exactly one inbound
  internal link** (from its club page). That is a weak signal, and it is the
  classic profile of "Discovered — currently not indexed".
* **Thin, near-duplicate pages.** Sampled over 200 player pages: median **199
  words**, of which **98 distinct words are boilerplate present on every single
  page**, leaving a median of **28 distinct words unique to a page**. 258 of
  1,370 published pages (19%) have one credited season or none.

Neither was touched. Adding teammate cross-links, or `noindex` on the thinnest
pages, are real options with real trade-offs — and **the dominant variable is
still that the site was eight days old when this was measured**. ~620 of 1,406
indexed in the first week, on a new domain with no backlinks, is a normal
result rather than a broken one. Re-read the split sitemap report before
spending effort on either.

### Publishing made sticky — a page never comes down (2026-10-30)

**The bug.** The 2026-10-30 daily update silently unpublished five pages —
Justin Verlander, Max Scherzer, Rudy Martin Jr., Henry Baez, Aaron Sabato —
the moment each came off a 40-man roster. `write_player_pages()` rebuilds
`docs/p/`, `docs/t/` and `docs/alumni/` wholesale every run from whatever
`_should_publish()` says *that day*, and `_should_publish()` is `on_40_man
or _is_alumnus()` — so a player who falls off the roster without yet
qualifying as an alumnus (missing seasons, or only one credited season; see
"Publication widened to 2,466 alumni" above) simply vanishes on the next
rebuild. `docs/index.html` still carried two hand-written links to Verlander
and Scherzer from an earlier `_update_homepage_key_players()` run, so
`validate_published.py`'s dead-link check started failing on `main`.

**Owner's rule (Braxton):** a player's page must never be removed because he
retires or leaves a roster — it moves to "Previous players" instead and stays
there for good.

**The fix is a ratchet, not a widened `_is_alumnus()`.** Widening the
alumnus rule further would have reopened the exact trade-off "Publication
widened to 2,466 alumni" measured and declined — some non-rostered records
are genuinely too thin to publish *for the first time*. The actual bug was
narrower: a record that was **already** published must not be re-evaluated
against that bar on every run.

* **`data/published_ids.json`** — a flat JSON array of ids, committed, that
  only ever grows. `load_ever_published()` / `save_ever_published()` in
  `write_player_pages.py` read and rewrite it.
* **`_should_publish(player, ever_published=None)`** gained a second,
  optional argument: `on_40_man or _is_alumnus(player) or player["id"] in
  ever_published`. Omitting it (every existing test that passes a bare dict
  literal) reproduces the old, fresh-criteria-only behavior exactly — nothing
  about *who newly qualifies* changed.
* **`write_player_pages()`** loads the sticky set, folds it into `published`
  before the `rmtree`-and-rebuild, and saves the union of the old set and
  `{p["id"] for p in published}` back out before returning — so an id can be
  added but never removed, and this is true even though the three
  directories are still rebuilt from scratch every run.
* **`write_index()`** (in `update_service_time.py`) takes the *same* loaded
  set as a third argument, so the published `has_page` column and the actual
  contents of `docs/p/` cannot disagree — they did not get a chance to drift
  apart because both read one snapshot taken once, at the top of
  `_write_outputs()`.
* `backfill_history.py` needed no changes: it delegates to `_write_outputs()`
  already (see `write_db()`'s own docstring on why there is only one publish
  path).

**Seeded with:** every id that had a page in `docs/p/` right before this fix,
plus the five that had just been dropped. 3,836 → 3,841 pages. The 404 page's
copy, which asserted "pages are... removed when a player drops off," was
rewritten to say the opposite.

**What this does not change:** `_is_alumnus()` itself, and the 1,756 thin
non-rostered records still held back from a FIRST publication, are untouched
— this is about not un-publishing, not about widening who gets published to
begin with.

### The page CSS is a real file now

It was inlined into each of the 1,358 player pages: ~1.4 KB apiece, and
worse, uncacheable — clicking from one player to another re-downloaded the
same rules every time. `docs/page.css` is generated alongside the pages and
fetched once. Total page payload went **7.0 MB → 6.5 MB** even after adding
breadcrumbs, a richer JSON-LD graph and 30 club pages.

### The theme has to be carried by hand

`styles.css` honours `prefers-color-scheme` on its own, so a visitor who
never touched the toggle sees the right theme everywhere. An *explicit*
choice lives in `localStorage` under `mlb-service-time-theme`, and a static
page does not load `app.js` — so the player pages and `404.html` each carry
a four-line inline script that reads that key and stamps `data-theme`.

It is inline and in `<head>` deliberately: deferred or external, it would
run after first paint and flash the wrong theme on every click through from
the table.

### The workflows had to stage more than `docs/data`

Both jobs passed only `docs/data` to `commit_data.sh`, which would have left
`docs/p`, `sitemap.xml` and `robots.txt` generated but never committed — the
exact shape of the earlier bug where `index.json` sat frozen while the
database updated daily underneath it. Caught before shipping; both now name
`docs/data docs/p docs/t docs/page.css docs/404.html docs/sitemap.xml
docs/robots.txt` explicitly.

**Add every new generated path to both workflows.** The paths are listed by
hand rather than staging `docs` wholesale, so that `index.html`, `app.js` and
`styles.css` — which are hand-edited — are never swept into an automated
commit. That is the right trade, but it means a new output file is invisible
until someone remembers to list it.

### Frontend performance is measured and is fine — do not "optimize" it

The old note here said the frontend "loads the entire JSON at once" and
should be split if the dataset grew. **That was fixed and the note went
stale**: the browser downloads a 0.21 MB compact index, not the 8.8 MB
database, and a player's season detail comes from one of 64 shards fetched
only when a profile is opened.

Measured 2026-08-23 at a 4× CPU throttle (a rough stand-in for the owner's
iPad against a desktop runner), over the full 5,541-row table:

| | |
|---|---|
| one search keystroke | **18 ms** |
| typing 8 characters | 96 ms total |
| sort by name | 41 ms |
| sort by status | 50 ms |
| next page | 127 ms |

Every one is inside the interactive budget with room to spare. Filtering and
re-sorting all 5,569 players on each keystroke *sounds* like it should be
slow and is not. Re-measure before believing otherwise.

### Deliberately not done

**Player photos — rejected on copyright grounds (2026-08-23).** MLB's image
CDN is keyed by the same person id already stored, so a profile headshot
would have cost one `<img>` tag: no pipeline change, no storage, no API call,
nothing added to the table payload. It is the licensing that decides it.
Those are MLB's copyrighted photographs, and the owner's decision was to keep
the project clear of any copyright question rather than rely on the fact that
fan sites usually go unchallenged.

Worth understanding *why* it is a real risk rather than a theoretical one:
the service-time figures are this project's own reconstruction from public
transaction text and are defensible as such. Photographs are not — they would
be someone else's work republished. That distinction is the whole reason the
Baseball Reference figures are hand-entered rather than scraped, and it
applies here for the same reason.

It also interacts with advertising: photos on a free fan page is the
low-risk combination; the same photos beside ad units is commercial use of a
league's images and a much easier complaint to make. Photos and ads are close
to mutually exclusive, and the project has both turned off.

`scripts/probe_headshots.py` existed briefly to measure how many of the 5,569
players actually have a photo (the CDN answers 200 with a silhouette rather
than 404, so it compared response bytes against a known-silhouette
reference). It was removed with this decision. If photos are ever
reconsidered, that measurement is the first thing to redo — four fifths of
this database is retired players.

**Advertising — not now (2026-08-23).** Display ads on a niche sports site
return roughly $3-10 per 1,000 pageviews, and AdSense does not pay out below
$100. At this project's traffic that is years to a first payment, against a
mandatory cookie-consent banner, several hundred KB of third-party
JavaScript on a page whose entire payload is 0.21 MB, and a grey area in
GitHub Pages' terms about commercial use. Revisit above ~10,000 pageviews a
month; until then a GitHub Sponsors link costs nothing and carries none of
it.

---

## The 2026-09-08 maintenance pass

A full read of all ~16k lines, asked for as a health check rather than to fix
anything specific. **Nothing was wrong with the accrual rules** — the gate and
the reference check were not touched, no `rules_version` bump, no recompute.
Every defect was in the layer *around* the engine: what the site says, how fast
it says it, and who can operate it. Tests went 230 → 260, all still green
alongside the 27 duty-day and 20 contract tests.

The general shape, and the reason it is worth recording: **this project tests
its arithmetic ferociously and had almost no tests on its presentation.** Five
of the six defects below would have been caught by one.

### 1. The daily job made 7,179 API calls to fetch 22 numbers

`get_season_window()` was uncached, and `build_player_record()` asks for one
window per season of a player's career. Measured over the live roster: **7,179
calls per run, 7,157 of them redundant**, about 32 minutes of wall clock, and
~7,000 needless daily requests against a free public endpoint that
`fetch_mlb_data.py`'s own docstring says it is trying to be polite to.

One `functools.lru_cache`. A season's start and end date cannot move within a
run, so one call each was always the only correct number.

This is most of the answer to "why does the daily job take half an hour", and
it compounds in the backfill, which processes far longer careers.

### 2. An estimated season window used to publish silently

The same function falls back to a hardcoded **Mar 28 – Oct 1** when `/seasons`
fails. That is right for a far-future season nobody has scheduled and dangerous
for one already played — this file already records that exact estimate putting
José Ramírez 8 days out and making him look like the one modern outlier worth
chasing, *when the estimate was the error*.

The daily job only ever asks for seasons that have happened, so a fallback
there is an outage. It now warns on stderr, records the year, and
`check_run_is_sane()` refuses to publish the run — joining the other guards
that exist because "a silent success overwrites a good file, a crash does not".

### 3. Both documented data fallbacks rendered `Infinity.NaN`

`app.js` falls back index.json → service_time.json → embedded sample. But
`applyRules()` was called from `hydrate()`, which runs **only** for the
array-shaped index. Both object-shaped fallbacks therefore left every threshold
`null`, and the page did not fail — it rendered nonsense:

| | with rules | on the fallback |
|---|---|---|
| `formatDays(1042)` | `6.010` | **`Infinity.NaN`** |
| meter, any player | correct | **100%** |
| meter, 0 days | `0.0` | **`NaN`** |
| profile footer | "172 days credit…" | **"null days credit…"** |

`applyRules()` now runs on every path, `_rules_block()` is stamped into *both*
published files, and the embedded sample carries its own thresholds — so the
last resort is the only thing that hardcodes them, which is honest because the
banner above it says it is a sample.

**A fallback that renders nonsense is worse than no fallback**, because it
looks like it worked.

### 4. The table could only be sorted with a mouse

The header cells carry `aria-sort` and a caret — they *announce* themselves as
sortable — and the only way to act on that was a click. WCAG 2.1.1 Level A. An
advertised-but-unreachable control is worse than no control.

`tabindex="0"` plus an Enter/Space handler. **Not `role="button"`**, which was
the first attempt and is wrong: it overrides the `th`'s implicit `columnheader`
role, and `aria-sort` is only meaningful on a columnheader — that would have
traded a keyboard bug for a semantics bug.

`styles.css` already had a `thead th:focus-visible` ring. The stylesheet had
been ready for this the whole time; the markup never delivered it.

### 5. The site still published the 2009 coverage cutoff

`service_time.json` carried `coverage_start_year: 2009` and a disclaimer
reading "Transaction coverage begins in 2009". **Finding #1 disproved that** —
`probe_coverage.py` returned real 2005-2008 major league rows, coverage thins
rather than switching on, and `_missing_seasons()` has measured it per player
since. `app.js` also defaulted `coverageStartYear = 2009` and used it in the
"no data" tooltip, so the claim was live in the UI regardless of the file.

Both published files now carry the same wording and neither names a year.
`index.json` had already been corrected; the database had not, which is exactly
the drift that comes of writing the same sentence twice.

### 6. The explainer contradicted itself, in structured data

Visible prose: "A season runs about **187** days". Its own FAQ JSON-LD, on the
same page: "about **186** days". 186 is the project's measured value — it
reproduces Judge's figure through the 2020 proration, it is what
`config/cba/2022.json` holds, and this file records 187 being *explicitly
rejected* when the brief proposed it. A search engine reads both.

Both are derived from the ruleset now, which makes the contradiction impossible
rather than merely fixed.

### Smaller drift, all corrected

- `SERVICE_TIME_RULES_VERSION = 5` with a changelog documenting only 1–3.
- `"Super Two Track"` on club pages vs `"Super Two track"` in the table, under
  a docstring claiming they matched — and citing `statusOf()`, which does not
  exist (it is `classify()`).
- Dead exports kept "because other modules import them"; nothing did.
  `SUPER_TWO_HEURISTIC_MIN_DAYS`, `NORMAL_SEASON_SPAN_DAYS` and the deprecated
  `carry_in_active_first_season` alias are gone. The keyword lists **stay** —
  they are genuinely better documentation than the regexes — with the false
  justification replaced by a true one.
- Comments quoting a 2.84 MB database (it is 9.1 MB) and a 0.17 MB index (0.22).
- 1,406 generated pages carrying "styles.css already honours
  prefers-color-scheme on its own". It deliberately does not — that is the
  whole point of the dark-default work, and the comment argued against it.
- `renderStatTiles` interpolated a tile label unescaped. Only reachable content
  is the computed Super Two cutoff, so not exploitable — but it was the one
  place in `app.js` that skipped the `esc()` discipline used everywhere else.

### What was deliberately NOT changed

- **No accrual rule.** Not one line of the interval walk, the floor, the
  ceiling, carry-in, or stop-wins. No `rules_version` bump, so no recompute.
- **`report_debuted_but_empty()` now names two players**, not one: Elih
  Villanueva (finding #20) and **Seth Lonsway** — diagnosed the same day, see
  finding #21 below. Not an accrual bug; the *page* was fixed, not the engine.
- **The daily commit rewrites ~21,000 lines across ~1,550 files.** That is the
  page footers plus sitemap `lastmod`, and it is working as designed. `.git` is
  13 MB, so it is not yet a problem; noted only so nobody rediscovers it as one.

## Rules version 6: the four accuracy fixes (finding #22, 2026-10-28)

**Prompted by a Baseball Reference audit of 20 players.** Veterans matched;
players with a partial season read **~8 days high**. The cause was new in kind:
every earlier finding was about the interval walk — *which days* were inside a
season — but this was the season WINDOW itself, the thing a day is measured
against. ~586 of the 1,394 reproducible cached players change. The engine is
stamped `SERVICE_TIME_RULES_VERSION = 6`; **the database is not yet recomputed,
which is the owner's to run** (see "Recomputing after a rules change" and the
workflow note below).

Four fixes, two that can only remove days, one that can only add, one that
raises to a cap:

### 1. Season windows start at each club's OWN opener (fixes the ~8-days-high)

`/seasons` reports one `regularSeasonStartDate` — the earliest game *anywhere*,
which in a year with an international series is the overseas opener (2024 Seoul
03-20, 2025 Tokyo 03-18, 2026 the 03-25 Oracle Park opener NYY/SF played). The
old `get_season_window()` read that and applied it to all 30 clubs, so every
non-overseas club was credited the week between the overseas opener and its own
Opening Day. That is the audit's ~8 days exactly (2024: 03-28 − 03-20).

`fetch_mlb_data.py` now derives windows from the `/schedule` feed
(`_parse_season_schedule`, `SeasonSchedule`), memoised once per season — not
per player, the same discipline the 7,179-calls note records. `club_openers`
is each club's own first regular-season game; `get_club_season_start(year,
club)` returns it. `get_season_window()` still returns a single
`(domestic_opener, end)` for callers that do not know the club, where
`domestic_opener` is the **modal** club opener (the standard Opening Day most
clubs share; the overseas and early-domestic clubs are the outliers).

**Club mapping — the defensible choice.** The window start must be the opener
of the club the player was with *at Opening Day*. `build_player_record` derives
that per season from `_opening_day_clubs()`: the ORIGIN club of the player's
earliest transaction that season (from_team, then the acting team, then
to_team), because for a trade "A traded X to B" the origin A is who he opened
with. So a player who opened with an overseas club and was traded away in June
keeps the early Seoul start; a player who opened domestic and was traded *to*
an overseas-opener club never played the overseas series and does not inherit
its early date. When no Opening Day club is identifiable (a silent season), it
falls back to the carried-forward club, and failing that to the **latest** of
his candidate clubs' openers — conservative, because over-crediting is the
failure mode behind every revert here.

⚠️ **The 2025-03-26 vs 03-27 puzzle, left alone deliberately.** B-Ref fit some
2025 players at 03-26, a day before the 03-27 domestic opener, unexplained. Do
NOT hack a date: each club gets its real first-game date from the feed, and a
±1-day residual is within the audit tolerance. Hardcoding a date is exactly
what finding #1's lesson warns against.

### 2. A season ends on the last game ACTUALLY PLAYED

2023's `/seasons` end was 2023-10-02 because of a Marlins-Mets makeup scheduled
that day and later cancelled; the last game played was 10-01.
`_parse_season_schedule` takes the max date among games whose `detailedState`
is not Cancelled/Postponed. **No blanket rule against makeups** — the real
2024-09-30 Mets-Braves makeup doubleheader was played, so it counts and 2024
ends 09-30. A cancelled/postponed game is excluded from the END but NOT from a
club's opener, because a rained-out Opening Day still had a roster that day.

⚠️ **LIVE BUG, caught 2026-10-29 running this against the real statsapi
feed, and fixed without touching the cancelled-makeup rule above.** Even with
that rule in place, `get_season_window(2023)` still returned 2023-10-02. The
real cause is a different shape than a cancelled makeup: the same Marlins@Mets
game, suspended by rain on 2023-09-28 ("Completed Early"), is **relisted by the
feed under the date play resumed** — 2023-10-02 — carrying `resumedFrom`
pointing back to when it actually started. Both rows share the same `gamePk`
and the same result; it is one game, not two. The first version of this parser
keyed the played date off the surrounding date *bucket*, so the 10-02 relisting
read as a real game on 10-02 and pulled the season end a day past the real
last day played.

The fix: every game's date of record is now its own `officialDate` field, not
the bucket it is filed under — used uniformly for both a club's opener and the
season end — and a row carrying `resumedFrom` is skipped entirely, since it
contributes nothing the original listing did not already contribute. A second,
defense-in-depth guard (`counted_end_game_pks`) refuses to let any `gamePk`
contribute a second end-candidate, in case a future payload omits
`resumedFrom` on the duplicate.

**This is NOT the same shape as a genuine rainout-and-reschedule, which must
still count**, and the fix had to avoid breaking it while fixing the above: a
real postponed game carries `rescheduledFrom` (a different field, found in the
same 2023 payload for a Phillies-Mets game rained out 09-29 and replayed
09-30) and produces two *real* rows — a `Postponed` stub on the original date
(already excluded by the makeup rule) and a genuine `Final` game on the makeup
date, which must count normally. Gating the dedup guard on *having
contributed* an end-candidate (not merely "seen") is what keeps it from
wrongly suppressing that real makeup game, since the Postponed stub is seen
first but excluded by status before it would ever mark the `gamePk`.

Regression tests use **trimmed real `/schedule` payloads**
(`tests/fixtures/schedule_2023_end.json`, `schedule_2024_end.json`), not
synthetic ones, specifically because a synthetic payload is exactly what
missed this the first time — see "What the first live schedule run taught us"
for the same lesson learned once already about spring-training opponents.

### 3. The 20-day optional-assignment rule

Under the CBA a player optioned for FEWER than 20 days in a season is credited
those days as Major League service (the Brett Baty case). The threshold lives
in `config/cba/2022.json` as `options.days_to_burn_option_year`, now marked
**verified** (sources: the Baseball America PPI piece and the MLB options
glossary) and read via `require_verified` — a wrong threshold that credits days
back is worse than a crash.

**How a 20-day gap is detected** (`_optional_assignment_days` in
`service_time.py`): per season, from the player's active intervals already
clipped to the window, the days he was OFF the roster *because of an option*
are the gaps whose opening day is itself an "optioned" transaction date — so a
DFA/release/IL gap is never swept in. Three non-overlapping regions: between
two intervals (first closed on an option), before the first interval (a spring
option, counted from the club's Opening Day, within a 45-day lookback), and
after the last interval (optioned and never recalled — counted to season end).
If the season total is under 20 it is added to raw days before proration and
the 172 cap, so a short option on an otherwise full season still cannot exceed
a full year. **Validated**: on all 1,430 cached players this engine-internal
rule reproduces the B-Ref-validated scratch simulation's post-process exactly.

### 4. Rookie of the Year full-year credit (Prospect Promotion Incentive)

A top-two ROY finish is credited a full service year.
`config/cba/roy_full_year_awards.json` is a hand-maintained list of settled
facts — each entry carries `mlbam_id` (the only stable key; never match by
name), `name`, `season`, `league`, `finish` (1 or 2) and a `source`, and
`cba.load_roy_full_year_awards()` refuses any entry missing a source or a
1-or-2 finish, the same discipline as an unverified ruleset value. The engine
(`compute_service_time`, `roy_full_year_seasons`) can only RAISE a season to
the full-year value, which comes from the ruleset, never a literal.

**The file lives IN `config/cba/` but is not a ruleset.** `cba._ruleset_paths()`
filters it out of `available_versions()` and `load()`'s discovery by name, so
it rides along in the published `docs/data/config/` mirror without being
mistaken for an agreement. Six verified entries today (Harris II 2022, Rutschman
2022, Bibee 2023, Skenes 2024, Kurtz 2025, Horton 2025), each id checked against
`service_time.json`. Skenes and Kurtz are the positive control: our figures
for them only match B-R's published snapshot once the ROY credit is applied.

### What this does to the daily job and the recompute

* **A rules-version bump means the daily job alone does NOT update old records.**
  The daily job (`update_service_time.py`, no flags) only *builds* the players
  on today's 40-man; it stamps them `rules_version: 6` as it goes, so rostered
  players converge onto v6 over a normal daily run (they are rebuilt every day).
  **Non-rostered players stay on v5 until a backfill `--recompute-all` pass** —
  `backfill_history.py` is what rebuilds records not stamped with the current
  version. Both read `SERVICE_TIME_RULES_VERSION` from the same place.
* So to realise v6 across the whole 5,600-player database the owner runs the
  **backfill with `--recompute-all`**, in batches scheduled clear of the 12:00
  UTC window (see "A long backfill can starve the daily job").
* **The live-only risk flagged above has now been checked, and it found a real
  bug** — the resumed-game relisting documented in finding 2 above, caught
  2026-10-29 and fixed. `_parse_season_schedule` is validated against trimmed
  real payloads for 2023 and 2024 now, not only synthetic ones.
  `get_club_season_start`'s per-club openers and the 2025/2026 windows were
  re-checked against real data at the same time and are unaffected (2025
  03-27–09-28, 2026 03-26–09-27, unchanged). If the `gameType=R` call ever
  returns an unexpected shape, `get_season_window` still degrades to `/seasons`
  (the pre-fix overseas start, recorded in `degraded_season_windows()` and
  warned loudly) rather than crashing — so a `/schedule` hiccup reintroduces
  the old window for that season but does not halt the site. A total outage of
  both endpoints still hits the hardcoded estimate, which `check_run_is_sane`
  refuses to publish.

## The Super Two check finally has something to check against (2026-10-26)

`data/reference_super_two.json` sat with every `published` field null from the
day it was created, so `validate_super_two.py` reported the computed cutoffs
and passed nothing. CLAUDE.md called it "the largest genuinely-open item".
**Filled, seasons 2021-2025, from MLB Trade Rumors and AP offseason reports.**

### The result, and it is mixed

```
FAIL 2025: ours 2.137   published 2.140   -3d
FAIL 2024: ours 2.135   published 2.132   +3d
FAIL 2023: ours 2.130   published 2.118   +12d
FAIL 2022: ours 2.135   published 2.128   +7d
ok   2021: ours 2.116   published 2.116    0d
```

One exact, two within three days, two further out, at the 2-day tolerance the
validator defaults to. **No consistent sign**, so this is not a systematic
offset waiting to be fixed — it is scatter around the right answer.

That is the expected shape, and worth stating rather than chasing: a cutoff is
a *boundary between two adjacent players*, so it moves by however far apart
those two sit. The Baseball Reference check puts our per-player figures at 12
of 17 exact and the rest within a day or two — enough error to put a different
player on the boundary, and the gap between the 46th and 47th ranked player in
a 211-man class is not one day.

**So the headline is: the method is validated, the precision is not.** The
2021 exact hit and the 2024/2025 three-day misses say the class construction
and the 22% ranking are right. The 2023 twelve-day miss says the figure cannot
be presented as exact. Both halves are now evidence instead of hope — the file
had said the figures landing in the 2.11-2.14 band "is encouraging and it is
not evidence", and that sentence can finally be retired.

⚠️ **The labelling trap is real and search summaries get it wrong.** The
`season` field is the season the class FINISHED, not the offseason label. The
same MLBTR article dated `2024/11` was described by search summaries as being
"for the 2024-25 offseason (2025 season)" and as "2.132 for 2024" in the same
answer. **The URL date is the evidence** — the figure is posted in November for
the class that has just finished — and each report's own "up from 2.118" /
"down from 2.128" claim corroborates its neighbour, so the five form a chain
rather than five independent lookups. Get this wrong by one year and the check
is worse than useless: it would fail correct figures and pass wrong ones.

### What this changed on the site

**The tile tooltip was quoting our own estimates as though they were the
published figure.** It read "it has moved between 2.126 and 2.136 over the
last four years" — both numbers hardcoded, and both OURS. The published range
across 2021-2025 is **2.116 to 2.140**, wider at both ends. A site that
measures its own error has no business understating the thing it estimates.

`super_two_published` now ships in `index.json` from the reference file, and
`superTwoSpread()` builds the sentence from it — including a plain statement
that the figure is this project's estimate of the boundary, checked against
five published seasons, exact once and twelve days out at worst. With no
published figure the claim is dropped rather than rebuilt from our own
numbers, which is what made the old wording wrong.

Same failure mode as the CBA prose: **the arithmetic came from data and the
sentence did not.** A test now greps the rendering code for any `2.1xx`
literal.

### And a staleness bug the work surfaced

The tooltip also said "While that season is still being played a player can
cross 86 days and join this list" — **unconditionally**. True in July; false
from the end of the season until the following spring, which is most of the
year. In late October it asserted an in-progress season that had been over for
weeks.

`qualifying_season_complete` is now attached to the cutoff, measured the same
way `latest_complete_season()` measures it (did anybody reach the 172-day cap
that year?) rather than inferred from the calendar, and the sentence has a
finished-season branch.

### Still open

The 2026-27 cutoff is not official yet — MLBTR's estimate has moved between
2.130 and 2.134 and MLB finalises within weeks. **Ours computes 2.127.** When
the real figure lands, add it as a sixth row: it is the first one that will
have been predicted before publication rather than checked afterwards.

### And the page was calling that prediction a fact

**Found 2026-10-26**, the same day, by reading the tile tooltip as a visitor
would rather than as the author of the arithmetic behind it. It opened:

> "The Super Two cutoff after the 2026 season **was** 2.127, measured from
> this project's own data"

**MLB has not published a 2026 cutoff.** It is announced in November, so for
the whole stretch between the end of a season and that announcement the figure
is a *prediction* — and the sentence stated it in the past tense, as MLB's
number, in the same breath as admitting it came from ours.

It then closed with *"Next offseason's cutoff will differ"*, which is worse in
a subtler way: `super_two.py` computes the **latest complete** season, and
right now that class is **exactly** the one the imminent offseason decides. So
the sentence told the reader the figure was a stale proxy for a future
boundary when it *is* that boundary. Both halves were backwards, and in
opposite directions, which is why neither looked wrong on its own.

**Which claim is true is now asked of the data**, never inferred from the
calendar — the same discipline as `latest_complete_season()`. The
discriminator is whether `super_two_published.by_season` carries the season we
computed:

| | reads |
|---|---|
| not published yet | "MLB has not set that cutoff yet … the figure above is a prediction, not a published number" |
| published | "MLB published 2.140 for that season, so the figure above is this project's estimate of a number that is already known" |

Both branches then cite the measured record — within a day once, up to twelve
days out at worst — because a prediction that does not carry its own error bar
is the thing this file has spent two months refusing to publish.

⚠️ **A third tense error in the same string**, easy to miss because it reads
as grammar rather than a claim: "the top 22% of them (38) **qualified** for
arbitration a year early". Nobody has qualified — the line is not drawn. Now
"**reach** arbitration a year early", stating the *rule* rather than an event,
which is correct in both branches and needs no third conditional.

⚠️ **The inner `esc()` calls were double-escaping.** `renderStatTiles()`
escapes the whole `title` once at the render site, so the `esc(pub.low)` in
the spread text was a second pass. Harmless on `"2.116"` and wrong in
principle; removed rather than propagated. **Check where a string is escaped
before escaping it again** — every other `title` in that array is built raw
for exactly this reason.

Pinned by `test_an_unpublished_cutoff_is_called_a_prediction_not_a_fact()`,
which also asserts the live payload is *in* the prediction case: a cutoff
computed for a season MLB has already announced would mean `super_two.py` is a
season behind, which is its own bug.

## The Super Two class was built from the wrong rule (2026-10-30)

Filling in `data/reference_super_two.json` turned the check on, and it failed
four of five years. The errors had no consistent sign (−3d, +3d, +12d, +7d,
0d), which was itself the clue: a method with the wrong *sign* on one input is
usually the wrong formula, not wrong data.

**The class-membership test was reading "and" as "then".** mlb.com's own
glossary states the rule as one sentence: a player must "rank in the top 22
percent, in terms of service time, among those who have amassed between two
and three years in the Majors **and** have accrued at least 86 days of service
time during the preceding season." That `and` joins two conditions on the same
pool — the 86-day floor describes who is *in* the group being ranked. The code
read it as two sequential steps: build the class from anyone with 2-3 years
who accrued `> 0` days that season, rank it, and only check the 86-day floor
*afterward*, on whichever candidates landed above the cutoff. A player who
played one game and could never possibly qualify was still inflating the
denominator every other player was ranked against.

**And the 22% share was floored, not rounded.** "Top 22 percent" of a class
whose size is not a multiple of 50 is not a whole number, and `math.floor()`
always drops the player who was meant to round up and in. "Rounded to the
nearest whole number" is the conventional reading of a percentile cutoff like
this and is also the better empirical fit — see below.

**Both fixes together, measured against the published figures:**

| season | before (old class, floor) | after (86-day class, rounded) | published |
|---|---|---|---|
| 2021 | +0d | **0d — exact** | 2.116 |
| 2022 | +7d | **+1d** | 2.128 |
| 2023 | +12d | +12d | 2.118 |
| 2024 | +3d | +3d | 2.132 |
| 2025 | −3d | −3d | 2.140 |

2021 and 2022 are the two most reliable years in this project's own transaction
coverage, and they are exactly the two that moved onto the right side of the
2-day tolerance. 2023-2025 did not move at all under this fix, which argues the
remaining error there is not in the class rule — it is somewhere else. See
"Still open" below.

`build_class()` in `scripts/super_two.py` now filters on
`minimum_prior_season_days` (the same 86 already in `config/cba/`, reused in
its correct role — no new literal), and `compute_cutoff()` rounds
`_round_half_up()` rather than flooring. Python's builtin `round()` was
deliberately not used: it rounds a tie to the nearest *even* integer, which is
not what a human reads "nearest whole number" to mean, and would silently
misround a class size that happens to land exactly on a half.

**`validate_super_two.py` was refactored, not re-logic'd.** Its exit code was
already correct — `sys.exit(1 if failures else 0)` was there before this
change and a live run confirmed it (exit 1, four failures, before the fix). The
two computation passes (one to print, one to count failures) were merged into
one `evaluate()` function so the counting logic exists in exactly one place
and so a test can call it directly without a subprocess.

### Still open: 2023-2025 did not move, and that is a lead, not a dead end

**PR #13 (`servicetime/fix-service-time-accuracy`) is now merged** and fixes
four *unrelated* per-player service-time defects: overseas season-opener dates
applied to every club instead of just the two that played there, the 2023
season computed as ending a day late, the sub-20-day-option rule recorded in
config but never wired in, and the Rookie-of-the-Year full-year credit never
implemented at all. None of those are about the Super Two class or rounding
rule — they are about individual players' credited-day totals, exactly the
kind of error `compute_cutoff()`'s own docstring already names as what a
reference-figure mismatch most likely means once the rule itself is right.

Two of the four land squarely on the seasons still failing: the 2023 end-date
bug is *literally about 2023*, and the ROY full-year credit applies to recent
rookie classes, which is exactly the 2-3-year band this cutoff ranks. A
boundary is the service time of one specific player at the edge of the top
22% — moving a handful of players near that edge by a handful of days each is
precisely what would move 2023-2025 without touching 2021-2022, which is what
was measured.

**Not verified by an actual recompute**, and deliberately not attempted here.
Testing it for real means recomputing every player in the 2-3 year band for
five seasons under the fixed rules — not the 39-player Baseball Reference
spot-check PR #13 itself ran — which is the multi-hour, many-thousand-call
`--recompute-all` class of operation this file already warns against running
casually. **PR #13 has merged, but the database has not been recomputed** —
confirmed 2026-10-30, every stored record is still stamped `rules_version: 5`.
Re-run `scripts/validate_super_two.py` once the owner has run the
`--recompute-all` backfill under rules version 6; if 2023-2025 close up the
way 2021-2022 did, that confirms the class/rounding rule is now right and the
remaining error was always downstream of it.

Pinned by `test_super_two_class_requires_86_days_not_just_any_accrual()` and
`test_super_two_rounds_the_qualifying_count_rather_than_flooring_it()` in
`tests/test_service_time.py`, plus
`test_validate_super_two_counts_failures_and_would_exit_nonzero()` for the
exit-code wiring.

## The 2026 cutoff is 2.132 on stored days (2026-11-24)

The day floor already defines the class before the 22% rank. Re-measured
on the stored database: 143 players finished 2026 with 2.000–3.000 years
and the prior-season day floor. 22% of 143 is 31.46, which rounds to 31.
Jordan Beck and Quinn Priester are tied at 2.133 (ranks 29 and 30). Tyron
Guerrero is alone at 2.132 and is the 31st, so the computed cutoff is
2.132. There is no tie at 2.132 to pull him up to the published 2.133.

Public reporting put Guerrero and Beck at 2.133 as the last two qualifiers,
and Priester at 2.134. Stored service is one day lower for Guerrero and
Priester. Beck matches. With those stored days the 31st player is at
2.132, so the computed line cannot be 2.133 without changing his total.
Ranking the wider band (179 players with at least one day) first would
make the cutoff 2.130, farther from 2.133. Earlier seasons use the same
function. Their published reference figures were not edited. 2025 already
matches 2.140.

`tests/test_super_two_class.py` pins the order and the tie shape on a
fixture, not on the live database.

## The player profile vision, and what each part costs (2026-09-11)

Owner's picture: a visitor clicks a name and gets a full profile — service
time, current and past stats, past earnings, and a tab exploring future value.
Assessed part by part, because the four parts have wildly different costs.

| part | status | cost |
|---|---|---|
| service time, season by season | **built** | zero |
| current and past stats | **already fetched and thrown away** | near zero |
| past earnings | **blocked** | needs licensed salary data |
| future value | **blocked** | needs the above, plus a price of a win |

### Stats are already being fetched and discarded — verified 2026-09-11

`BIO_SEASON_TEAMS_HYDRATE = "stats(group=[hitting,pitching],type=yearByYear)"`
is hydrated onto the `/people` call the pipeline makes for **every** player.
`season_teams_from_bio()` then reads exactly one field out of each split:

```python
team_id = (split.get("team") or {}).get("id")
```

**`split["stat"]` — the entire year-by-year statline — is never read.** We pay
for it on every call and drop it on the floor.

This is the third instance of the identical pattern in this project, and the
first two both turned into features for free:

* `by_season` — "The data was already there. `compute_service_time()` has
  always returned a `by_season` breakdown and the pipeline always threw it
  away." That became the player profiles.
* `birthDate` — in the same `/people` response, discarded until 2026-09-10.
* `split["stat"]` — this one.

**So a stats tab costs no extra API call.** What it costs is payload: the
profiles are already sharded at ~12 KB precisely because the full season
breakdown was four times the table index, and statlines are much bigger than
day counts. Any stats tab must go in its own shard, fetched only when the tab
is opened, or it undoes the payload work.

⚠️ **What is NOT yet verified:** exactly which fields `split["stat"]` carries.
The sandbox has no route to statsapi.mlb.com, so the discard was confirmed by
reading the code, not by inspecting a live payload. One live run answers it.
Do not design the tab against an assumed field list — that is the trap the
schedule fixture fell into (see "What the first live schedule run taught us").

### Earnings and future value stay blocked, and the second reason is new

Past earnings need salary data. Unchanged, and unchanged for the recorded
reasons: no free permitted machine-readable source, and published projections
are someone else's work.

**Future value has a second, independent blocker measured 2026-09-11:** the
stored records carry 20 fields and **not one is a performance or salary
figure**. Solow & Krautmann's ex ante method cannot even begin — its first
step is "recent performance at the time of signing". Persisting the statlines
above would remove this second blocker; the price-of-a-win blocker would
remain.

---

## Cartoon likenesses do NOT sidestep the photo problem — they are worse

**Asked 2026-09-11: would a cartoon picture of a player avoid the legal issue,
since it is not their actual photo?** Recorded because it is a reasonable
question that will come up again, and the intuition behind it is backwards.

*Not legal advice; this project has no lawyer. What follows is the reasoning,
so a future session does not re-derive it — and so nobody ships an avatar on
the strength of "it's only a drawing".*

### It solves the smaller problem and leaves the bigger one untouched

The 2026-08-23 photo decision was about **copyright**: MLB's photographs are
someone else's work. A genuinely original drawing does avoid copying *that
photograph*.

But the risk that actually attaches to a player's face is the **right of
publicity** — the commercial right in a person's name, image and likeness.
That right protects **identifiability, not a medium.** A cartoon whose entire
purpose is to be recognisably Aaron Judge is Aaron Judge's likeness. Changing
the rendering does not change who it depicts, and being recognisable is the
whole point of putting it on his profile.

### The case law runs directly against the intuition

* **Keller v. Electronic Arts** (9th Cir. 2013) and **Hart v. Electronic Arts**
  (3d Cir. 2013) — EA used **non-photographic avatars** of college athletes.
  Both courts rejected EA's First Amendment and transformative-use defenses.
  Stylised did not mean safe; it was the closest thing to this exact idea and
  it lost, twice, in two circuits.
* **Comedy III Productions v. Gary Saderup** (Cal. 2001) — a **charcoal
  drawing** of the Three Stooges was held not sufficiently transformative. A
  hand-drawn artwork, by an artist, lost.

### And it can ADD a copyright problem rather than remove one

A drawing traced from, or an AI image generated from, an MLB photograph is
plausibly a **derivative work** of that photograph. Do that and the project
holds both risks at once — the publicity claim it never escaped, plus a
copyright claim it had avoided by not using the photo at all.

**So the honest ordering is: cartoon likeness > photograph > no image.** The
reasoning that declined photos applies to cartoons *more* strongly, not less.

### What is actually safe, and why the site is fine today

**Facts are not copyrightable**, and service time, statlines, dates and
transactions are facts. That is the ground this whole project stands on, and
nothing above touches it.

Visual richness without a likeness is available and partly built already:

* **club colours**, already used for the dot, row stripe and career strip
* **jersey number** and **position glyph**
* an **initials monogram** or a generic, non-identifying silhouette
* the **service-time meter itself**, which is the site's real visual signature

Note also that MLB player NIL is licensed collectively through the MLBPA and
MLB Players Inc. The existence of that channel is itself evidence the rights
are asserted rather than ignored — and it is the same body item 0b under
"Immediate next steps" says to call before promoting the paid-section tools.

And the advertising interaction from the photo decision applies unchanged: a
likeness on a free fan page is the low-risk end; the same likeness beside ad
units is commercial use of a player's image and a far easier complaint to
make.

---

## A recorded SEO opportunity: the free-agency question deserves its own URL

**Noted 2026-09-11 at the owner's request, so it is not lost.**

`/contract.html` now opens on the short answer — when a player reaches
arbitration and free agency, how old he will be, and what he earns until then.
That answers **"when is [player] a free agent"**, which is a high-volume search
and a question no free tool answers well.

**But it is buried.** It sits on a page titled "Contract Clock" at
`/contract.html`, which is not a URL or a title anyone searching that phrase
will match. The page cannot rank for a query its title does not contain.

The opportunity is a **dedicated URL** — `/free-agency.html`, or better, a
generated page per player — whose title, `<h1>` and content are the query
itself. That is the same move that took the player pages from a `#` fragment
nobody could land on to 3,834 crawlable URLs.

Weigh it against what the indexing work already measured: **782 pages sat
"Discovered — currently not indexed"**, and the diagnosis was thin, templated
pages with weak internal linking. A per-player free-agency page would be
thousands more thin pages on the same pattern, so this should wait on the
split-sitemap report (see "The sitemap is split by section"). A **single**
well-linked `/free-agency.html` carries none of that risk and is the sensible
first step.

**Do not act on this before `sitemap-alumni.xml` and `sitemap-players.xml`
have reported.** Same discipline as the held 1,756 alumni.

## Rules v8 — phantom seasons and zeroed real seasons (2026-11-06)

The v7 recompute left two opposite errors.

Phantom seasons. A major-league "signed free agent" row that is really a
minor-league deal — either a same-day sibling that says "minor league
contract", or a same-day assignment to an affiliate — opened a stint. The
release, outright, minor-league assignment, or free-agency election that
ended it names only the affiliate, so the MLB-club filter dropped it and
the stint ran to today. Rob Kaminsky 1.090 → 5.096 was this (2022 Mariners
signing plus "assigned to Arkansas", then every later year). A free-agency
election on the same day as an injured-list activation (Yency Almonte,
2024-11-04) did the same thing. A lone "elected free agency" is still not a
global stop: 118 cached rostered players would lose a later season.

Zeroed real seasons. A stop the feed never reverses — an option with no
recall (Butler, Allen, Sears) or a restricted-list placement whose return
is only "roster status changed" (Strange-Gordon, 2016-07-28) — leaves the
clock closed through seasons the stat feed shows he played. For a season
from 2009 on with at least 20 MLB games and credited days at least 15 short
of that game count, the span from the first game log date to the last is
added, and a stop that falls between two games is not filled.

`scripts/validate_service_sanity.py` counts both. An injured-list season
after the last game is marked `il` and is not called phantom.

Super Two ranking was already the CBA order (86 days defines the class,
then the top 22%). The 2.125 figure was that math on the bad service-time
data. `band_size` is the wider 2.000-3.000 band with at least one day, so
the class count and the band count are no longer the same unlabeled number.

Extensions. `data/contract_overrides.json` plus transaction text that says
extension or an N-year contract take a player off the arbitration-eligible
list and the non-tender watch. Mickey Moniak (666160, 2026-08-04, reported
extension) is the override; the transaction cache has no extension wording.
`data/known_extensions.json` is still only the pre-arb salary list.

## Rules v9 — free agency stops the clock (2026-11-08)

Electing or declaring free agency stops the service-time clock even when
nothing else happens that day. A trade on the same day as a DFA does not:
the player joins the new club's roster, so the clock keeps running (Jonah
Heim, 2026-05-04).

Re-measured on the 1,441 cached histories. 1,424 totals do not move. 15 go
down and 2 go up. The big drops are seasons with no major-league games:
Erick Fedde 2023 (8.095 → 7.095), Peter Lambert 2025 (6.064 → 5.064),
Nestor Cortes 2026 (6.161 → 6.015). Nick Martinez's 2018 season in Japan
and Michael Conforto's 2022 sit-out were already absent from the published
totals (no games and, for Martinez, a spring assignment that closed the
interval before 2019). The election now closes the interval itself.
Christian Bethancourt stays 4.163. Heim's published total stays 6.099; the
game dates had already filled the days the transaction walk was missing,
and the walk now keeps those days on its own.

Still short, until rules v10: Zac Gallen (6.155 → 6.061) and Tyler Kinley
(8.001 → 7.109). Both came back in 2026 on an "assigned to <club>" row,
which is not a signing, so the clock stays off until an injured-list
placement. Treating every such assignment as a start would credit full
seasons to players who never appeared. Anthony Banda goes the other way
(5.132 → 6.039): a same-day DFA and trade on 2020-08-31 keeps the rest of
that short season, and the 2020 proration turns it into about 79 days,
ahead of an activation dated after the season.

## Rules v10 — an active-roster assignment restarts a stopped clock (2026-11-08)

An "assigned to <major-league club>" row restarts a stopped clock on that
date, the same way a signing does, but only when a later row shows he was
on that club's active roster. An injured-list placement or an option, with
no minor-league assignment, recall, or contract selection in between, is
that proof. A same-day minor-league assignment still wins. Optional
assignments, outrights, and rehab assignments do not restart anything.

Re-measured on the 1,409 cached players with a debut. 3 totals rise, none
fall. Zac Gallen 6.061 → 6.155, Tyler Kinley 7.109 → 8.001, Rowdy Tellez
6.123 → 7.018 (optioned, traded, then assigned to the Brewers). The other
1,406 stay put. Treating every assignment as a start had moved 35,
including full phantom seasons.

## Working style notes

- The owner has been working from an **iPad via GitHub Codespaces**. Safari's
  terminal **corrupts pastes over a few KB** — a 14KB base64 blob came through
  with commands interleaved into data. Deliver code as files through GitHub's
  web uploader, or as small pastes. If they've moved to a desktop, this no
  longer applies.
- **Keep summaries short.** Lead with the result and the decision needed.
  Detail belongs in this file and in commit messages, not in chat.
- Prefer `git apply` patches over hand-editing: they fail loudly and safely.
- Verify with checksums after any file transfer. It has caught real corruption.
- `.github` and other dot-directories are invisible in iPadOS Files and get
  silently skipped by folder uploads. This ate an afternoon once.
