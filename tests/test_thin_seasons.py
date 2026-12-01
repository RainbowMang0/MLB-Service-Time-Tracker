"""Thin seasons are not filled when the feed never puts the player on a roster.

    python3 tests/test_thin_seasons.py
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "tests"))

import cba  # noqa: E402
import rulebook as rb  # noqa: E402
import rulebook_publish as pub  # noqa: E402
import test_rulebook as t  # noqa: E402

CAP = int(cba.default().require("service_time.max_days_creditable_per_season"))

PASS = 0
FAIL = 0

NYY = t.NYY
KC = 118
TB = 139
MIL = 158
DURHAM = 234
BISCUITS = 421
FLA = 146


def check(label, condition):
    global PASS, FAIL
    if condition:
        PASS += 1
        print(f"  ok   - {label}")
    else:
        FAIL += 1
        print(f"  FAIL - {label}")


def days(result, year):
    return t.days_of(result, year)


def test_a_short_cluster_does_not_fill_the_year():
    """A.J. Burnett 2003: four games, no transactions, published zero."""
    calendar = t.cal(
        t.season(2002, "2002-03-31", "2002-09-29"),
        t.season(2003, "2003-03-30", "2003-09-28"),
        t.season(2004, "2004-04-04", "2004-10-03"),
    )
    result = t.run(
        [],
        calendar,
        "1999-08-17",
        "2004-10-05",
        appearance_years={2002, 2003, 2004},
        appearance_counts={2002: 31, 2003: 4, 2004: 30},
        published_days={2003: 0},
    )
    check("four games and no roster move add nothing", days(result, 2003) == 0)
    check("the full seasons around that year still count", days(result, 2002) == CAP and days(result, 2004) == CAP)


def test_a_carried_disabled_list_label_is_not_a_placement():
    calendar = t.cal(
        t.season(2002, "2002-03-31", "2002-09-29"),
        t.season(2003, "2003-03-30", "2003-09-28"),
    )
    result = t.run(
        [t.txn("2002-06-01", "SC", "Marlins placed X on the 15-day disabled list.", to=FLA)],
        calendar,
        "1999-08-17",
        "2003-10-05",
        appearance_years={2002, 2003},
        appearance_counts={2002: 20, 2003: 4},
        published_days={2003: 0},
    )
    check("the year of the placement still counts", days(result, 2002) > 50)
    check("the label does not fill the next year", days(result, 2003) == 0)


def test_a_minor_league_activation_does_not_run_the_season():
    """B.J. Upton 2005: the only nearby row is a Durham activation."""
    hit = rb.classify_row(t.txn("2005-04-06", "SC", "Durham Bulls activated CF X.", to=DURHAM))
    check("a minor-league activation is not a major-league move", hit is not None and hit.id == "neutral.minor-activation")
    calendar = t.cal(
        t.season(2004, "2004-04-04", "2004-10-03"),
        t.season(2005, "2005-04-03", "2005-10-02"),
        t.season(2006, "2006-04-02", "2006-10-01"),
    )
    result = t.run(
        [t.txn("2005-04-06", "SC", "Durham Bulls activated CF X.", to=DURHAM)],
        calendar,
        "2004-08-02",
        "2006-10-05",
        appearance_years={2004, 2006},
        appearance_counts={2004: 40, 2006: 100},
        published_days={2005: 0},
    )
    check("the activation does not credit the season", days(result, 2005) == 0)
    check("the seasons he actually played still count", days(result, 2004) > 50 and days(result, 2006) == CAP)


def test_a_debut_cup_of_coffee_does_not_fill_the_year():
    """Rich Thompson 2004: six games and no transactions."""
    calendar = t.cal(t.season(2004, "2004-04-04", "2004-10-03"))
    result = t.run(
        [],
        calendar,
        "2004-04-07",
        "2004-10-05",
        appearance_years={2004},
        appearance_counts={2004: 6},
        published_days={2004: 0},
    )
    check("six games and no roster move add nothing", days(result, 2004) == 0)


def test_a_college_signing_does_not_start_the_clock():
    """Steven Zobac 2022: a Royals signing, no major-league games."""
    row = t.txn("2022-07-24", "SGN", "Kansas City Royals signed RHP X.", to=KC)
    hit = rb.classify_row(row)
    check("the signing is the major-league signing row", hit is not None and hit.id == "start.mlb-contract-signing")
    calendar = t.cal(t.season(2022, "2022-04-07", "2022-10-05"))
    result = t.run(
        [
            t.txn("2022-06-07", "ASG", "X assigned to College Workout.", to=5580, name="College Workout"),
            row,
        ],
        calendar,
        None,
        "2022-10-05",
        appearance_years=set(),
        appearance_counts={},
        published_days={2022: 0},
    )
    check("a signing before any major-league game adds nothing", days(result, 2022) == 0)


def test_a_minor_leaguer_in_a_trade_does_not_start_the_clock():
    """Jadher Areinamo 2025: in the July 28 trade, selected in November."""
    calendar = t.cal(t.season(2025, "2025-03-27", "2025-09-28"))
    result = t.run(
        [
            t.txn("2025-07-28", "SC", "Montgomery Biscuits activated 2B X.", to=BISCUITS),
            t.txn(
                "2025-07-28", "TR",
                "Tampa Bay Rays traded C Danny Jansen and cash to Milwaukee Brewers for 2B X.",
                frm=MIL, to=TB,
            ),
            t.txn(
                "2025-11-18", "SE",
                "Tampa Bay Rays selected the contract of 2B X from Montgomery Biscuits.",
                frm=BISCUITS, to=TB,
            ),
        ],
        calendar,
        None,
        "2025-11-20",
        appearance_years=set(),
        appearance_counts={},
        published_days={2025: 0},
    )
    check("a minor leaguer in a trade adds nothing", days(result, 2025) == 0)


def test_a_trade_while_optioned_does_not_fill_the_rest_of_the_year():
    """The call-up is the roster stay. The later trade is not another one."""
    calendar = t.cal(t.season(2013, "2013-03-31", "2013-09-29"))
    result = t.run(
        [
            t.txn("2013-03-20", "OPT", "Dodgers optioned X to Albuquerque.", frm=t.LAD, to=400),
            t.txn("2013-04-15", "CU", "Dodgers recalled X from Albuquerque.", to=t.LAD),
            t.txn("2013-04-30", "OPT", "Dodgers optioned X to Albuquerque.", frm=t.LAD, to=400),
            t.txn("2013-07-06", "TR", "Dodgers traded X to the Marlins.", frm=t.LAD, to=146),
        ],
        calendar,
        "2012-09-01",
        "2013-10-05",
        appearance_years={2013},
        appearance_counts={2013: 6},
        appearance_dates=[dt.date(2013, 4, 15), dt.date(2013, 4, 29)],
        published_days={2013: 15},
    )
    check("the optioned trade does not add the rest of the season", days(result, 2013) == 15)


def test_a_real_call_up_with_few_games_still_counts():
    calendar = t.cal(t.season(2010, "2010-04-05", "2010-10-03"))
    called = t.run(
        [
            t.txn("2010-06-01", "SE", "Yankees selected the contract of X.", to=NYY),
            t.txn("2010-06-10", "OPT", "Yankees optioned X to Scranton.", frm=NYY, to=531),
        ],
        calendar,
        "2010-06-01",
        "2010-10-05",
        appearance_years={2010},
        appearance_counts={2010: 3},
    )
    check("a selection and an option still count", days(called, 2010) == 9)
    stayed = t.run(
        [t.txn("2010-09-01", "SE", "Yankees selected the contract of X.", to=NYY)],
        calendar,
        "2010-09-01",
        "2010-10-05",
        appearance_years={2010},
        appearance_counts={2010: 5},
    )
    check("a September call-up still runs through the end of the season", days(stayed, 2010) > 20)


def test_a_published_full_year_is_not_removed():
    """The same thin shape stays when the site already counts the year."""
    calendar = t.cal(t.season(2006, "2006-04-02", "2006-10-01"))
    kept = t.run(
        [],
        calendar,
        "2005-09-08",
        "2006-10-05",
        appearance_years={2006},
        appearance_counts={2006: 2},
        published_days={2006: CAP},
    )
    check("a full year already on the site stays", days(kept, 2006) == CAP)
    dropped = t.run(
        [],
        calendar,
        "2005-09-08",
        "2006-10-05",
        appearance_years={2006},
        appearance_counts={2006: 2},
        published_days={2006: 0},
    )
    check("the same year adds nothing when the site shows zero", days(dropped, 2006) == 0)


def _gap_dates(year):
    """Games across the year with one hole of more than 30 days."""
    dates = []
    day = dt.date(year, 4, 5)
    while day < dt.date(year, 5, 20):
        dates.append(day)
        day += dt.timedelta(days=4)
    day = dt.date(year, 7, 10)
    while day < dt.date(year, 9, 20):
        dates.append(day)
        day += dt.timedelta(days=4)
    return dates


def test_a_long_gap_does_not_clear_a_season_of_more_than_ten_games():
    """Nelson Cruz 2007 played the year. One quiet stretch is not an empty season."""
    dates = _gap_dates(2007)
    calendar = t.cal(t.season(2007, "2007-04-01", "2007-09-30"))
    common = dict(
        appearance_years={2007},
        appearance_counts={2007: len(dates)},
        appearance_dates=dates,
    )
    on_site = t.run([], calendar, "2005-09-17", "2007-10-05", published_days={2007: 0}, **common)
    check("more than ten games stay even when the site shows zero", days(on_site, 2007) > 10)
    backfill = t.run([], calendar, "2005-09-17", "2007-10-05", **common)
    check("a backfill does not zero that season", days(backfill, 2007) > 10)


def test_a_roster_status_callup_is_not_a_thin_season():
    """Oswaldo Navarro 2007: roster status changed by the Mariners on August 31."""
    calendar = t.cal(t.season(2007, "2007-04-01", "2007-09-30"))
    result = t.run(
        [t.txn("2007-08-31", "SC", "SS X roster status changed by Seattle Mariners.", to=136)],
        calendar,
        "2006-09-09",
        "2007-10-05",
        appearance_years=set(),
        appearance_counts={},
        published_days={2007: 0},
    )
    check("a call-up phrased as a roster-status row still counts", days(result, 2007) > 0)
    minor = t.run(
        [t.txn("2007-08-31", "SC", "X roster status changed by Tacoma Rainiers.", to=529)],
        calendar,
        "2006-09-09",
        "2007-10-05",
        appearance_years=set(),
        appearance_counts={},
        published_days={2007: 0},
    )
    check("a minor-league roster-status row does not keep the season", days(minor, 2007) == 0)


def test_a_2026_roster_season_stays_for_review():
    calendar = t.cal(t.season(2026, "2026-03-25", "2026-09-27"))
    result = t.run(
        [],
        calendar,
        "2012-05-25",
        "2026-10-05",
        on_40_man=True,
        appearance_years={2026},
        appearance_counts={2026: 2},
        published_days={2026: 0},
    )
    check("a 2026 season on the 40-man roster is not cleared", days(result, 2026) > 0)


def test_replay_one_does_not_zero_a_player_with_nothing_published():
    """replay_one passes an empty map when the player has no seasons yet."""
    data = json.loads((ROOT / "docs" / "data" / "service_time.json").read_text(encoding="utf-8"))
    player = next(row for row in data["players"] if int(row["id"]) == 150359)
    bare = dict(player)
    bare["seasons"] = []
    horizon = dt.date.fromisoformat(data["generated_at"][:10])
    result = pub.replay_one(bare, horizon)
    check("an empty published map is not a figure of zero", pub._published_days(bare) == {})
    check("Burnett 2003 is not zeroed on a backfill", days(result, 2003) > 0)
    check("Burnett 2002 is not zeroed on a backfill", days(result, 2002) == CAP)
    for year in range(1999, 2016):
        check(f"Burnett {year} is not wiped when nothing is published", days(result, year) > 0)


def test_the_named_players_match_the_site():
    data = json.loads((ROOT / "docs" / "data" / "service_time.json").read_text(encoding="utf-8"))
    horizon = dt.date.fromisoformat(data["generated_at"][:10])
    by_id = {int(player["id"]): player for player in data["players"]}
    named = (
        (150359, 2003, "A.J. Burnett"),
        (425834, 2005, "B.J. Upton"),
        (430829, 2004, "Rich Thompson"),
        (686632, 2022, "Steven Zobac"),
        (699130, 2025, "Jadher Areinamo"),
    )
    for player_id, year, name in named:
        result = pub.replay_one(by_id[player_id], horizon)
        check(f"{name} {year} adds nothing", days(result, year) == 0)
    burnett = pub.replay_one(by_id[150359], horizon)
    upton = pub.replay_one(by_id[425834], horizon)
    check("Burnett's full seasons stay", days(burnett, 2002) == CAP and days(burnett, 2004) == CAP)
    check("Upton's next season stays", days(upton, 2006) == CAP)
    kept = (
        ("Nelson Cruz", 2007),
        ("Juan Carlos Oviedo", 2008),
        ("Wilson Valdez", 2007),
        ("Corky Miller", 2008),
        ("Royce Ring", 2007),
        ("Oswaldo Navarro", 2007),
        ("Jurickson Profar", 2026),
    )
    by_name = {player["name"]: player for player in data["players"]}
    for name, year in kept:
        result = pub.replay_one(by_name[name], horizon)
        check(f"{name} {year} is not wiped", days(result, year) > 10)


def main():
    print("Thin presumption")
    test_a_short_cluster_does_not_fill_the_year()
    test_a_carried_disabled_list_label_is_not_a_placement()
    test_a_minor_league_activation_does_not_run_the_season()
    test_a_debut_cup_of_coffee_does_not_fill_the_year()
    print("Moves that are not roster moves")
    test_a_college_signing_does_not_start_the_clock()
    test_a_minor_leaguer_in_a_trade_does_not_start_the_clock()
    test_a_trade_while_optioned_does_not_fill_the_rest_of_the_year()
    print("Still counts")
    test_a_real_call_up_with_few_games_still_counts()
    test_a_published_full_year_is_not_removed()
    test_a_long_gap_does_not_clear_a_season_of_more_than_ten_games()
    test_replay_one_does_not_zero_a_player_with_nothing_published()
    test_a_roster_status_callup_is_not_a_thin_season()
    test_a_2026_roster_season_stays_for_review()
    print("Named players")
    test_the_named_players_match_the_site()
    print(f"\n{PASS} passed, {FAIL} failed")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
