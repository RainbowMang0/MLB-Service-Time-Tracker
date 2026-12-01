"""Thin seasons the feed does not put on a major-league roster.

A presumed stay, a minor-league signing, a college signing, a minor-league
activation, and a minor leaguer included in a trade do not open the season
or run the clock through the end of it. An injured-list label from another
year is not a placement.

The correction runs only when the site already has a published figure to
agree with. None and an empty season list are both nothing published, so a
backfill does not zero a short season or a long one. A gap of 30 days
between games does not clear a season of more than ten games either.
"""

from __future__ import annotations

from rulebook_guard import SHORT_INCREASE_DAYS
from rulebook_limits import CUP_GAMES

_ROSTER_STARTS = frozenset({
    "start.selected", "start.recalled", "start.purchased", "start.rule5",
    "start.activated", "start.reinstated-code",
    "accrual.pre-debut-roster", "accrual.trade-resolves-dfa",
})
_ROSTER_STOPS = frozenset({
    "stop.option", "stop.outright", "stop.released", "stop.free-agency",
    "stop.retired", "stop.restricted", "stop.ped-suspension",
})
_SIGNINGS = frozenset({"start.mlb-signing", "start.mlb-contract-signing"})
_DEALS = frozenset({"neutral.trade", "neutral.claim"})
_MINOR_COMPANY = frozenset({
    "neutral.minor-activation", "neutral.minor-signing", "neutral.amateur-signing",
    "neutral.minor-il", "neutral.draft", "neutral.minor-personal-list",
})


def _latest_season() -> int:
    """The last season in the calendar the rulebook already reads."""
    from rulebook import load_calendar
    return max(load_calendar().seasons)


def _days(lo, hi) -> int:
    from rulebook import _span_days
    return _span_days(lo, hi)


def _placement(rule_id: str) -> bool:
    return rule_id.startswith((
        "count.il", "count.dl", "count.concussion", "count.bereavement",
        "count.paternity", "count.family", "count.military", "count.admin", "count.covid",
    ))


def _known_games(year, counts, dates, checked, appearance_years):
    """Games that year, or None when the caller did not supply this season."""
    if counts is not None and year in counts:
        return counts[year]
    if dates:
        played = sum(1 for day in dates if day.year == year)
        if played:
            return played
    if checked is not None and year in checked:
        return 0
    if counts is not None and appearance_years is not None and year not in appearance_years:
        return 0
    return None


def _year_moves(rows, year):
    return [
        (day, raw, hit)
        for day, raw, hit in rows
        if hit is not None and day.year == year
    ]


def _in_minors_before(moves, day) -> bool:
    status = None
    for move_day, _raw, hit in moves:
        if move_day >= day:
            break
        if hit.id in _ROSTER_STOPS or hit.id in {"stop.assigned-minors", "stop.reassigned-minors"}:
            status = "out"
        elif hit.id in _ROSTER_STARTS or _placement(hit.id):
            status = "up"
    return status == "out"


def _played_on_or_after(dates, day, season_end) -> bool:
    """A major-league game on or after this date, and still inside the season."""
    if not dates or season_end is None:
        return False
    return any(day <= item <= season_end for item in dates)


def _minor_leaguer_deal(day, hit, moves, games, dates, debut, season_end) -> bool:
    """A trade or claim that did not put him on a major-league roster."""
    if hit.id not in _DEALS:
        return False
    for other_day, _raw, other in moves:
        if other_day != day or other is hit:
            continue
        if other.id in _MINOR_COMPANY:
            return True
    if (games or 0) <= 0 and (debut is None or debut > day):
        return True
    # Optioned, assigned, or outrighted before the deal. Later games without
    # a recall do not turn that deal into the start of a roster stay.
    if _in_minors_before(moves, day):
        return True
    if not _played_on_or_after(dates, day, season_end) and (games or 0) <= CUP_GAMES:
        return True
    return False


def _roster_status_callup(raw, moves, day) -> bool:
    """A roster-status row by one of the 30, when he was not already up.

    The sentence does not say which list changed. When the club is one of
    the 30 and nothing earlier this year had put him on that roster, it is
    the call-up. A minor-league club's status row is not.
    """
    if not isinstance(raw, dict):
        return False
    from mlb_clubs import MLB_CLUB_IDS
    from rulebook import row_ids
    ids = row_ids(raw)
    clubs = [i for i in (ids["team"], ids["from"], ids["to"]) if i is not None]
    if not clubs or any(i not in MLB_CLUB_IDS for i in clubs):
        return False
    # September call-ups are dated from 31 August. A spring status row is not one.
    if day.month < 8 or (day.month == 8 and day.day < 31):
        return False
    for move_day, _raw, hit in moves:
        if move_day >= day:
            break
        if hit.id in _ROSTER_STARTS or _placement(hit.id):
            return False
    return True


def _roster_move(hit, raw, day, debut, games, dates, moves, season_end) -> bool:
    """A major-league roster move. A minor-league signing, activation, or deal is not one."""
    if hit.id == "neutral.roster-status":
        return _roster_status_callup(raw, moves, day)
    if hit.id in _ROSTER_STARTS or hit.id in _ROSTER_STOPS or hit.id == "count.dfa" or _placement(hit.id):
        return True
    if hit.id in {"stop.assigned-minors", "stop.reassigned-minors"}:
        # No major-league games that year: sending him to an affiliate did
        # not show he had been accruing. A season the site already counts
        # is kept by the published-day check.
        if games == 0:
            return False
        return debut is not None and day >= debut
    if hit.id in _SIGNINGS:
        return (games or 0) > 0 or (debut is not None and debut <= day)
    if hit.id in _DEALS:
        return not _minor_leaguer_deal(day, hit, moves, games, dates, debut, season_end)
    if hit.id == "neutral.mlb-assignment" and (games or 0) > 0:
        return True
    return False


def _corroborates(hit, raw, day, season_end, debut, games, dates, moves) -> bool:
    if not _roster_move(hit, raw, day, debut, games, dates, moves, season_end):
        return False
    if day <= season_end:
        return True
    # A later selection or signing does not fill the season that already ended.
    # A stop after the season does, when he played or was already rostered.
    if hit.effect != "stop":
        return False
    if games is None or games > CUP_GAMES:
        return True
    return any(
        move_day <= season_end and _roster_move(other, other_raw, move_day, debut, games, dates, moves, season_end)
        for move_day, other_raw, other in moves
    )


def _anchored(moves, lo, hi, debut, games, dates) -> bool:
    """A roster move inside the span. A label carried from another year is not one."""
    for day, raw, hit in moves:
        if day < lo or day > hi:
            continue
        if hit.id in _ROSTER_STARTS or _placement(hit.id) or hit.id == "count.dfa":
            return True
        if hit.id == "neutral.roster-status" and _roster_status_callup(raw, moves, day):
            return True
        if hit.id in _SIGNINGS and _roster_move(hit, raw, day, debut, games, dates, moves, hi):
            return True
        if hit.id in _DEALS and not _minor_leaguer_deal(day, hit, moves, games, dates, debut, hi):
            return True
    return False


def _phantom_span(lo, hi, rules, season_end, games, moves, debut, dates) -> bool:
    """A thin span that runs to the end of the season without a roster move inside it."""
    if games is None or games > CUP_GAMES or season_end is None or hi < season_end:
        return False
    if _days(lo, hi) < SHORT_INCREASE_DAYS:
        return False
    if _anchored(moves, lo, hi, debut, games, dates):
        return False
    ids = set(rules)
    return bool(
        ids & {
            "accrual.appearance-game", "accrual.appearance-restart", "accrual.presume-from-debut",
            "start.assignment-confirmed",
        }
        or ids & _DEALS
        or ids & _SIGNINGS
    )


def _credited(raw: int, cap) -> int:
    if cap is None:
        return raw
    return min(raw, cap)


def _keeps_published(new_raw, old_raw, published, games, cap) -> bool:
    """True when this total can replace the rulebook total without moving the site."""
    if published is None:
        return False
    new_days = _credited(new_raw, cap)
    old_days = _credited(old_raw, cap)
    if new_days == old_days or new_days == published:
        return True
    if new_days > published and games is not None and games <= CUP_GAMES:
        return new_days - published >= SHORT_INCREASE_DAYS
    return False


def corroborated_season(
    *,
    year,
    season_end,
    pieces,
    credit_pieces,
    roster_days,
    credit,
    rows,
    appearance_years,
    txn_years,
    appearance_counts,
    appearance_dates,
    appearance_checked,
    debut,
    published_days,
    cap,
    on_40_man=False,
):
    """Drop a thin season the feed does not put on a major-league roster.

    Returns pieces, credit pieces, raw days, option-service credit, and
    whether the option tally for the year should be cleared too.

    Runs only when the site already has a published figure. None and an
    empty map are both "nothing published", so a backfill does not zero a
    short season or a long one. A gap between games clears a season only
    when he also played ten or fewer. The latest season in the calendar,
    for someone on a 40-man roster, stays for a person to review.
    """
    raw = roster_days + credit
    if (
        appearance_years is not None
        and raw > 0
        and year not in txn_years
        and year not in appearance_years
    ):
        return [], [], 0, 0, False
    # No published figure yet. None and {} are the same: replay_one passes
    # an empty map when the player has no seasons on the site.
    if not published_days or year == 2020 or (on_40_man and year == _latest_season()):
        return pieces, credit_pieces, raw, credit, False

    games = _known_games(year, appearance_counts, appearance_dates, appearance_checked, appearance_years)
    moves = _year_moves(rows, year)
    real = any(
        _corroborates(hit, raw_row, day, season_end, debut, games, appearance_dates, moves)
        for day, raw_row, hit in moves
    )
    published = int(published_days.get(year, 0))
    thin = games is not None and games <= CUP_GAMES

    def acceptable(new_raw) -> bool:
        return _keeps_published(new_raw, raw, published, games, cap)

    if raw > 0 and not real and thin and acceptable(0):
        return [], [], 0, 0, True

    # Span trimming is only for a season the site already counted, so a game
    # stint the tests credit on its own is left in place.
    if not thin:
        return pieces, credit_pieces, raw, credit, False
    current = list(pieces)
    phantoms = [
        piece for piece in current
        if _phantom_span(piece[0], piece[1], piece[2], season_end, games, moves, debut, appearance_dates)
    ]
    for piece in sorted(phantoms, key=lambda item: _days(item[0], item[1]), reverse=True):
        trial = [item for item in current if item is not piece]
        trial_roster = sum(_days(lo, hi) for lo, hi, _rules in trial)
        trial_credit = credit if trial_roster else 0
        trial_pieces = credit_pieces if trial_roster else []
        if acceptable(trial_roster + trial_credit):
            current = trial
            credit = trial_credit
            credit_pieces = trial_pieces
    if len(current) == len(pieces):
        return pieces, credit_pieces, raw, credit, False
    roster = sum(_days(lo, hi) for lo, hi, _rules in current)
    if roster <= 0:
        return [], [], 0, 0, True
    return current, credit_pieces, roster + credit, credit, False
