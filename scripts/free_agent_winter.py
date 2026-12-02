"""Who on this winter's free-agent list has already signed.

The free-agent page and the homepage card both call ``partition``. A signing
is a major-league signing in the transaction cache, the same rows the career
moves and the What changed page are built from, dated after that season ended
and before the next season opens. The changes log only keeps a short window,
so a signing that has already aged off that page still counts here.
"""

from __future__ import annotations

import datetime as dt
import html
import json
from pathlib import Path

import change_log
import contracts
import list_links
import page_titles
import player_sections

ROOT = Path(__file__).resolve().parents[1]
WINDOWS = ROOT / "data" / "season_windows.json"

_WINDOWS: dict | None = None
_SIGNINGS: dict[tuple, "Signing | None"] = {}


class Signing:
    """A major-league signing in the offseason window. ``team`` may be blank."""

    __slots__ = ("day", "team")

    def __init__(self, day, team: str):
        self.day = day
        self.team = team or ""


def _windows() -> dict:
    global _WINDOWS
    if _WINDOWS is None:
        try:
            loaded = json.loads(WINDOWS.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            loaded = {}
        years = loaded.get("years") if isinstance(loaded, dict) else None
        _WINDOWS = years if isinstance(years, dict) else {}
    return _WINDOWS


def _bounds(next_season) -> tuple[dt.date, dt.date] | None:
    """The offseason after ``next_season - 1``, exclusive of both endpoints.

    The next season's opening day closes the window when that season is on
    the calendar. Until then, the same month and day as this season's opener,
    one year later, is the bound the calendar row will record.
    """
    windows = _windows()
    if next_season is None:
        years = sorted(int(key) for key in windows if str(key).isdigit())
        if not years:
            return None
        class_year = years[-1]
    else:
        try:
            class_year = int(next_season) - 1
        except (TypeError, ValueError):
            return None
    row = windows.get(str(class_year)) or {}
    end_raw = row.get("end")
    start_raw = row.get("start")
    if not end_raw or not start_raw:
        return None
    try:
        end = dt.date.fromisoformat(str(end_raw)[:10])
        start = dt.date.fromisoformat(str(start_raw)[:10])
    except ValueError:
        return None
    nxt = windows.get(str(class_year + 1)) or {}
    upper_raw = nxt.get("start")
    if upper_raw:
        try:
            upper = dt.date.fromisoformat(str(upper_raw)[:10])
        except ValueError:
            return None
    else:
        upper = dt.date(start.year + 1, start.month, start.day)
    if upper <= end:
        return None
    return end, upper


def in_window(day: dt.date, next_season) -> bool:
    bounds = _bounds(next_season)
    if bounds is None or not isinstance(day, dt.date):
        return False
    return bounds[0] < day < bounds[1]


def winter_signing(player_id, next_season) -> Signing | None:
    """The latest major-league signing in the offseason window, or None."""
    try:
        pid = int(player_id)
    except (TypeError, ValueError):
        return None
    bounds = _bounds(next_season)
    if bounds is None:
        return None
    key = (pid, bounds[0].isoformat(), bounds[1].isoformat())
    if key in _SIGNINGS:
        return _SIGNINGS[key]
    latest: Signing | None = None
    for row in player_sections.load_cached_transactions(pid) or []:
        if change_log.classify_move(row) != "signing":
            continue
        raw = row.get("date") if isinstance(row, dict) else None
        if not isinstance(raw, str) or len(raw) < 10:
            continue
        try:
            day = dt.date.fromisoformat(raw[:10])
        except ValueError:
            continue
        if not (bounds[0] < day < bounds[1]):
            continue
        if latest is None or latest.day is None or day > latest.day:
            latest = Signing(day, change_log.team_label("signing", row))
    _SIGNINGS[key] = latest
    return latest


def is_now(player: dict, season, contract_index=None) -> bool:
    """On a 40-man, already free-agent eligible, and not covered next season.

    This is the whole of the old "free agents now" list. A signing does not
    remove him here; ``partition`` does that, so the signed group stays part
    of the same class.
    """
    return bool(
        player.get("on_40_man")
        and player.get("free_agent_eligible")
        and contracts.filing_year(None, player.get("id"), season, contract_index) is None
    )


def link_status(player: dict, next_season=None, contract_index=None) -> str | None:
    """``unsigned``, ``signed``, or None when he is not in this winter's class."""
    if not is_now(player, next_season, contract_index):
        return None
    if winter_signing(player.get("id"), next_season):
        return "signed"
    return "unsigned"


def partition(players: list[dict], next_season, signings: dict | None = None, *, require_now: bool = True):
    """``(unsigned, signed)`` from one class. ``signed`` is ``(player, Signing)``.

    ``require_now`` drops anyone who is not free-agent eligible. The page
    renderers pass a list that was already chosen, and some of those records
    do not repeat the flag, so they set this false.
    """
    unsigned: list[dict] = []
    signed: list[tuple[dict, Signing]] = []
    for player in players:
        if require_now and not is_now(player, next_season):
            continue
        if signings is not None:
            found = signings.get(player.get("id"))
        else:
            found = winter_signing(player.get("id"), next_season)
        if found:
            signed.append((player, found))
        else:
            unsigned.append(player)
    return unsigned, signed


def signed_sentence(player: dict, next_season) -> str:
    """The player-page line, or '' when he did not sign this winter."""
    signing = winter_signing(player.get("id"), next_season)
    if signing is None:
        return ""
    if signing.team:
        return (
            '<p class="list-links">Signed with the '
            f"{html.escape(signing.team)} this winter.</p>"
        )
    return '<p class="list-links">Signed this winter.</p>'


def unsigned_count_from_index(payload: dict) -> int | None:
    """How many index rows are still unsigned. None when the payload cannot say.

    Eligibility uses the rules block on the index, the same comparison the
    table already makes from days. Contracts and signings are the same files
    ``partition`` reads for the page.
    """
    rules = payload.get("rules") or {}
    days_per = rules.get("full_year_days")
    fa_years = rules.get("free_agency_years")
    if isinstance(days_per, bool) or not isinstance(days_per, int) or days_per <= 0:
        return None
    if isinstance(fa_years, bool) or not isinstance(fa_years, (int, float)):
        return None
    raw_year = str(payload.get("generated_at") or "")[:4]
    if not raw_year.isdigit():
        return None
    fields = payload.get("fields") or []
    try:
        id_at = fields.index("id")
        days_at = fields.index("days")
        roster_at = fields.index("on_40_man")
    except ValueError:
        return None
    players = []
    for row in payload.get("players") or []:
        if not isinstance(row, list) or row[roster_at] != 1:
            continue
        try:
            days = int(row[days_at] or 0)
        except (TypeError, ValueError):
            days = 0
        frac = (days // days_per) + (days % days_per) / days_per
        players.append({
            "id": row[id_at],
            "on_40_man": True,
            "free_agent_eligible": frac >= fa_years,
            "service_days_total": days,
        })
    unsigned, _signed = partition(players, int(raw_year) + 1)
    return len(unsigned)


def _pages():
    import write_player_pages as wpp
    return wpp


def _team_cell(team: str, depth: str) -> str:
    if not team:
        return "<td>—</td>"
    wpp = _pages()
    if team in set(wpp.CLUB_NAMES.values()):
        return (
            f'<td><a href="{depth}{wpp.club_path(team)}">{html.escape(team)}</a></td>'
        )
    return f"<td>{html.escape(team)}</td>"


def _signed_rows(pairs: list[tuple[dict, Signing]], depth: str) -> str:
    wpp = _pages()
    ordered = wpp._sorted_by_days([player for player, _signing in pairs])
    by_id = {player.get("id"): signing for player, signing in pairs}
    rows = []
    for player in ordered:
        signing = by_id.get(player.get("id"))
        team = signing.team if signing else ""
        if not team:
            team = player.get("team") or ""
        rows.append(
            f'<tr><td><a href="{depth}{wpp.page_path(player)}">'
            f"{html.escape(player.get('name') or '')}</a></td>"
            f"{_team_cell(team, depth)}"
            f"<td class='n'>{html.escape(player.get('service_time') or '0.000')}</td></tr>"
        )
    return "".join(rows)


def _simple_table(players: list[dict], link_prefix: str, empty: str) -> str:
    """Name and service time. Used on a club page, where the club is the page."""
    if not players:
        return f"<p>{html.escape(empty)}</p>"
    wpp = _pages()
    rows = "".join(
        f'<tr><td><a href="{link_prefix}{wpp.page_path(player)}">'
        f"{html.escape(player.get('name') or '')}</a></td>"
        f"<td class='n'>{html.escape(player.get('service_time') or '0.000')}</td></tr>"
        for player in wpp._sorted_by_days(players)
    )
    return (
        "<table><thead><tr><th>Player</th><th class='n'>Service time</th>"
        f"</tr></thead><tbody>{rows}</tbody></table>"
    )


def render_league(fa_now: list[dict], by_year: dict, generated_at: str) -> str:
    """The league free-agent page. ``fa_now`` is the class, before the split."""
    wpp = _pages()
    gen_year = int((generated_at or "")[:4]) if (generated_at or "")[:4].isdigit() else None
    next_season = gen_year + 1 if gen_year else None
    unsigned, signed = partition(fa_now, next_season, require_now=False)
    url = f"{wpp.SITE_URL}/{wpp.FREE_AGENTS_PATH}"
    season_phrase = f" after the {gen_year} season" if gen_year else ""
    desc = page_titles.free_agents_meta(len(unsigned), gen_year, len(signed))
    depth = wpp.BASE_PATH
    now_rows = wpp._fa_year_rows(unsigned, depth)
    signed_rows = _signed_rows(signed, depth)
    year_sections = []
    for year in sorted(by_year):
        players = by_year[year]
        year_sections.append(
            f"<h2>Free agents after {year}</h2>"
            f"<p class='subtitle'>{len(players)} rostered players, by club and "
            "service time.</p>"
            "<table><thead><tr><th>Player</th><th>Club</th>"
            f"<th class='n'>Service time</th></tr></thead><tbody>"
            f"{wpp._fa_year_rows(players, depth)}</tbody></table>"
        )
    graph = [
        {"@type": "CollectionPage", "name": "MLB free agents by year", "url": url,
         "description": desc},
        wpp._breadcrumb_ld([
            ("Big League Service Time Tracker", f"{wpp.SITE_URL}/"),
            ("Free agents", url),
        ]),
    ]
    subtitle = (
        f"{len(unsigned)} players are still unsigned{season_phrase}. "
        f"{len(signed)} have signed this winter. "
        "Everyone else is grouped by the year they could reach free agency."
    )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
{wpp.HEAD_TAGS}
<title>{html.escape(page_titles.free_agents_title(gen_year))}</title>
<meta name="description" content="{html.escape(desc)}" />
<link rel="canonical" href="{url}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="{html.escape(page_titles.og_title(page_titles.free_agents_core(gen_year)))}" />
<meta property="og:description" content="{html.escape(desc)}" />
<meta property="og:url" content="{url}" />
{wpp._ld_script(graph)}
<link rel="icon" href="{wpp.BASE_PATH}favicon.svg" type="image/svg+xml" />
<link rel="stylesheet" href="{wpp.BASE_PATH}styles.css" />
<link rel="stylesheet" href="{wpp.BASE_PATH}page.css" />
<script>
  try {{
    var t = localStorage.getItem("mlb-service-time-theme");
    if (t) document.documentElement.setAttribute("data-theme", t);
  }} catch (e) {{}}
</script>
</head>
<body>
<div class="viz-root">{wpp._site_header(wpp.FREE_AGENTS_PATH)}<div class="wrap">
  {wpp._crumbs(("Players", wpp.BASE_PATH), ("Free agents", None))}

  <h1>MLB free agents{season_phrase}</h1>
  <p class="subtitle">{subtitle}</p>
  <p class="foot-note">{contracts.PROJECTION_NOTE}</p>
  {list_links.related_league_line(wpp.FREE_AGENTS_PATH, wpp.BASE_PATH)}
  {wpp._what_is("#free-agency")}

  <h2 id="still-unsigned">Still unsigned{season_phrase}</h2>
  <p class="subtitle">{len(unsigned)} players, by club and service time.</p>
  <table class="arb-table"><thead><tr><th>Player</th><th>Club</th>
  <th class="n">Service time</th></tr></thead><tbody>{now_rows}</tbody></table>

  <h2 id="signed-this-winter">Signed this winter</h2>
  <p class="subtitle">{len(signed)} players from this class have signed.</p>
  <table class="arb-table"><thead><tr><th>Player</th><th>Signed with</th>
  <th class="n">Service time</th></tr></thead><tbody>{signed_rows}</tbody></table>

  {''.join(year_sections)}

  <p class="foot">
    {wpp._threshold_sentence()}
    <a href="{wpp.BASE_PATH}service-time.html">what every threshold unlocks</a>.
    Players near a threshold are estimates.
    <br /><br />
    {wpp.ESTIMATE_LINE}
  </p>
</div>{wpp._site_footer()}{wpp._search_script_tag()}</div>
{wpp.ANALYTICS}
</body>
</html>
"""


def render_club(
    club: str, fa_now: list[dict], fa_next_season: list[dict], generated_at: str,
    next_season: int | None,
) -> str:
    """One club's free agents: still unsigned, then anyone who signed."""
    wpp = _pages()
    unsigned, signed = partition(fa_now, next_season, require_now=False)
    slug_ = wpp.slug(club)
    name = html.escape(club)
    url = f"{wpp.SITE_URL}/{wpp.club_free_agents_path(club)}"
    shown = len(unsigned) + len(signed)
    fa_core = page_titles.club_fa_core(club, shown, next_season)
    desc = page_titles.club_fa_meta(
        club, len(unsigned), len(fa_next_season), next_season, len(signed)
    )
    signed_rows = []
    by_player = {id(player): signing for player, signing in signed}
    for player in wpp._sorted_by_days([player for player, _signing in signed]):
        signing = by_player[id(player)]
        signed_rows.append(
            f'<tr><td><a href="../{wpp.page_path(player)}">'
            f"{html.escape(player.get('name') or '')}</a></td>"
            f"<td>{html.escape(signing.team or club)}</td>"
            f"<td class='n'>{html.escape(player.get('service_time') or '0.000')}</td></tr>"
        )
    signed_block = ""
    if signed_rows:
        signed_block = (
            "<h2>Signed this winter</h2>"
            "<table><thead><tr><th>Player</th><th>Signed with</th>"
            "<th class='n'>Service time</th></tr></thead><tbody>"
            + "".join(signed_rows)
            + "</tbody></table>"
        )
    body = (
        f'<p class="foot-note">{contracts.PROJECTION_NOTE}</p>'
        + "<h2>Still unsigned</h2>"
        + _simple_table(unsigned, "../", "No one on this roster is still unsigned.")
        + signed_block
        + f"<h2>Free agents after {next_season}</h2>"
        + wpp._club_fa_table(fa_next_season, next_season)
        + f'<p class="actions"><a href="{slug_}.html">&larr; {name} roster</a></p>'
    )
    graph = [
        {"@type": "CollectionPage", "name": fa_core, "url": url, "description": desc},
        wpp._breadcrumb_ld([
            ("Big League Service Time Tracker", f"{wpp.SITE_URL}/"),
            (club, f"{wpp.SITE_URL}/{wpp.club_path(club)}"),
            ("Free agents", url),
        ]),
    ]
    return wpp._alumni_shell(
        page_titles.club_fa_title(club, shown, next_season),
        desc, url, wpp._site_header(None),
        wpp._crumbs(
            ("Players", wpp.BASE_PATH), (club, f"{slug_}.html"), ("Free agents", None)
        ),
        fa_core,
        (
            f"{len(unsigned)} still unsigned, {len(signed)} signed this winter, "
            f"{len(fa_next_season)} projected after {next_season}."
        ),
        body, generated_at, graph,
    )
