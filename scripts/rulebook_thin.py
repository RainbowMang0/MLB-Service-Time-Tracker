"""Thin seasons the feed does not put on a major-league roster.

A presumed stay, a minor-league signing, a college signing, a minor-league
activation, and a minor leaguer included in a trade do not open the season
or run the clock through the end of it. An injured-list label from another
year is not a placement.
"""

from __future__ import annotations

from rulebook_limits import untracked_gap

# A cup of coffee, and the jump the publish guard will not ship on its own.
# Both match the limits already used for opener restarts and short increases.
THIN_GAMES = 10
THIN_DAYS = 50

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
    if not _played_on_or_after(dates, day, season_end) and (games or 0) <= THIN_GAMES:
        return True
    return False


def _roster_move(hit, day, debut, games, dates, moves, season_end) -> bool:
    """A major-league roster move. A minor-league signing, activation, or deal is not one."""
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


def _corroborates(hit, day, season_end, debut, games, dates, moves) -> bool:
    if not _roster_move(hit, day, debut, games, dates, moves, season_end):
        return False
    if day <= season_end:
        return True
    # A later selection or signing does not fill the season that already ended.
    # A stop after the season does, when he played or was already rostered.
    if hit.effect != "stop":
        return False
    if games is None or games > THIN_GAMES:
        return True
    return any(
        move_day <= season_end and _roster_move(other, move_day, debut, games, dates, moves, season_end)
        for move_day, _raw, other in moves
    )


def _anchored(moves, lo, hi, debut, games, dates) -> bool:
    """A roster move inside the span. A label carried from another year is not one."""
    for day, _raw, hit in moves:
        if day < lo or day > hi:
            continue
        if hit.id in _ROSTER_STARTS or _placement(hit.id) or hit.id == "count.dfa":
            return True
        if hit.id in _SIGNINGS and _roster_move(hit, day, debut, games, dates, moves, hi):
            return True
        if hit.id in _DEALS and not _minor_leaguer_deal(day, hit, moves, games, dates, debut, hi):
            return True
    return False


def _phantom_span(lo, hi, rules, season_end, games, moves, debut, dates) -> bool:
    """A thin span that runs to the end of the season without a roster move inside it."""
    if games is None or games > THIN_GAMES or season_end is None or hi < season_end:
        return False
    if (hi - lo).days + 1 < THIN_DAYS:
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


def _keeps_published(new_raw, old_raw, published, games, gapped, cap) -> bool:
    """True when this total can replace the rulebook total without moving the site."""
    if published is None:
        return True
    new_days = _credited(new_raw, cap)
    old_days = _credited(old_raw, cap)
    if new_days == old_days or new_days == published:
        return True
    if new_days > published:
        delta = new_days - published
        if delta >= THIN_DAYS and (
            (games is not None and games <= THIN_GAMES) or gapped
        ):
            return True
    return False


def _span_days(lo, hi) -> int:
    return (hi - lo).days + 1 if hi >= lo else 0


def corroborated_season(
    year, season_end, pieces, credit_pieces, roster_days, credit, rows,
    appearance_years, txn_years, appearance_counts, appearance_dates,
    appearance_checked, debut, published_days, cap,
):
    """Drop a thin season the feed does not put on a major-league roster.

    Returns pieces, credit pieces, raw days, option-service credit, and
    whether the option tally for the year should be cleared too.

    A presumed stay, an appearance run out to the end of the season, a
    minor-league or college signing, a minor-league activation, and a minor
    leaguer included in a trade do not open that season. An injured-list
    label with no placement in the season does not keep it open either.
    The days already published for the season are left in place when the
    correction would move them.
    """
    raw = roster_days + credit
    if (
        appearance_years is not None
        and raw > 0
        and year not in txn_years
        and year not in appearance_years
    ):
        return [], [], 0, 0, False
    evidence = (
        appearance_counts is not None
        or appearance_dates is not None
        or published_days is not None
    )
    if not evidence or year == 2020:
        return pieces, credit_pieces, raw, credit, False

    games = _known_games(year, appearance_counts, appearance_dates, appearance_checked, appearance_years)
    moves = _year_moves(rows, year)
    real = any(
        _corroborates(hit, day, season_end, debut, games, appearance_dates, moves)
        for day, _raw, hit in moves
    )
    gapped = untracked_gap(rows, appearance_dates, year)
    published = None if published_days is None else int(published_days.get(year, 0))
    thin = games is not None and games <= THIN_GAMES

    def acceptable(new_raw) -> bool:
        return _keeps_published(new_raw, raw, published, games, gapped, cap)

    if raw > 0 and not real and (thin or gapped) and acceptable(0):
        return [], [], 0, 0, True

    # Span trimming is only for a season the site already counted, so a game
    # stint the tests credit on its own is left in place.
    if published_days is None or not thin:
        return pieces, credit_pieces, raw, credit, False
    current = list(pieces)
    phantoms = [
        piece for piece in current
        if _phantom_span(piece[0], piece[1], piece[2], season_end, games, moves, debut, appearance_dates)
    ]
    for piece in sorted(phantoms, key=lambda item: _span_days(item[0], item[1]), reverse=True):
        trial = [item for item in current if item is not piece]
        trial_roster = sum(_span_days(lo, hi) for lo, hi, _rules in trial)
        trial_credit = credit if trial_roster else 0
        trial_pieces = credit_pieces if trial_roster else []
        if acceptable(trial_roster + trial_credit):
            current = trial
            credit = trial_credit
            credit_pieces = trial_pieces
    if len(current) == len(pieces):
        return pieces, credit_pieces, raw, credit, False
    roster = sum(_span_days(lo, hi) for lo, hi, _rules in current)
    if roster <= 0:
        return [], [], 0, 0, True
    return current, credit_pieces, roster + credit, credit, False
