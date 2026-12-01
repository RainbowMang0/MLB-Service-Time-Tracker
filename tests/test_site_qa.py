"""The four site fixes from the December 2026 review.

Still-unsigned free agents, the homepage card, player-page wording, and the
salary-cap offer. Accent matching itself is in tests/typeahead.test.cjs.

    python3 tests/test_site_qa.py
"""

from __future__ import annotations

import datetime as dt
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import build_lockout_page as blp  # noqa: E402
import free_agent_winter  # noqa: E402
import home_index  # noqa: E402
import write_player_pages as wpp  # noqa: E402

PASS = 0
FAIL = 0


def check(label, ok):
    global PASS, FAIL
    if ok:
        PASS += 1
        print(f"  ok  {label}")
    else:
        FAIL += 1
        print(f"FAIL  {label}")


def _load_players():
    data = json.loads((ROOT / "docs" / "data" / "service_time.json").read_text(encoding="utf-8"))
    return data["players"], int(data["generated_at"][:4]) + 1


def _changes_signing_ids():
    log = json.loads((ROOT / "data" / "changes.json").read_text(encoding="utf-8"))
    found = set()
    for day in log.get("days") or []:
        for item in day.get("moves") or []:
            if isinstance(item, dict) and item.get("kind") == "signing":
                try:
                    found.add(int(item["id"]))
                except (TypeError, ValueError):
                    continue
    return found


def test_a_recorded_signing_leaves_the_unsigned_list():
    """The split itself, with no live transactions: a signing is not unsigned."""
    signed = {"id": 1, "name": "Signed Player", "on_40_man": True, "free_agent_eligible": True}
    open_player = {"id": 2, "name": "Open Player", "on_40_man": True, "free_agent_eligible": True}
    covered = {"id": 3, "name": "Covered", "on_40_man": True, "free_agent_eligible": False}
    signings = {1: free_agent_winter.Signing(dt.date(2026, 11, 25), "New York Mets")}
    unsigned, signed_rows = free_agent_winter.partition(
        [signed, open_player, covered], 2027, signings
    )
    check("the signed player is not unsigned", [p["id"] for p in unsigned] == [2])
    check("the signing keeps the new club", signed_rows[0][1].team == "New York Mets")
    check("a player who is not eligible is in neither list",
          all(p["id"] != 3 for p in unsigned) and all(p["id"] != 3 for p, _s in signed_rows))


def test_the_offseason_window_is_after_the_season_and_before_the_next_opener():
    check("a November signing is this winter",
          free_agent_winter.in_window(dt.date(2026, 11, 25), 2027))
    check("the last day of the season is not this winter",
          not free_agent_winter.in_window(dt.date(2026, 9, 27), 2027))
    check("a July signing is not this winter",
          not free_agent_winter.in_window(dt.date(2026, 7, 1), 2027))
    check("an April signing is the next season",
          not free_agent_winter.in_window(dt.date(2027, 4, 1), 2027))


def test_no_signed_player_is_left_unsigned():
    players, next_season = _load_players()
    rostered = [p for p in players if p.get("on_40_man")]
    now = wpp.select_free_agents_now(rostered, next_season)
    unsigned, signed = free_agent_winter.partition(now, next_season)
    unsigned_ids = {p["id"] for p in unsigned}
    signed_ids = {p["id"] for p, _signing in signed}
    check("unsigned and signed do not overlap", not (unsigned_ids & signed_ids))
    check("together they are the whole now-class", unsigned_ids | signed_ids == {p["id"] for p in now})
    logged = _changes_signing_ids() & {p["id"] for p in now}
    check("every signing on What changed is out of the unsigned list", logged <= signed_ids)
    check("at least one player from this class has signed", len(signed_ids) > 0)
    for player, signing in signed:
        if player["id"] in logged and signing.team:
            check(f"{player.get('name')} keeps a club on the signing", bool(signing.team))
            break


def test_the_homepage_card_matches_the_unsigned_page():
    players, next_season = _load_players()
    rostered = [p for p in players if p.get("on_40_man")]
    unsigned, _signed = free_agent_winter.partition(
        wpp.select_free_agents_now(rostered, next_season), next_season
    )
    index = json.loads((ROOT / "docs" / "data" / "index.json").read_text(encoding="utf-8"))
    home = json.loads((ROOT / "docs" / "data" / "home.json").read_text(encoding="utf-8"))
    from_index = free_agent_winter.unsigned_count_from_index(index)
    check("the index count matches the page's unsigned list", from_index == len(unsigned))
    check("home.json publishes that count",
          home.get("census", {}).get("unsigned_free_agents") == len(unsigned))
    check("rebuilding the census from the index agrees",
          home_index.census_for(index).get("unsigned_free_agents") == len(unsigned))
    page = (ROOT / "docs" / "free-agents.html").read_text(encoding="utf-8")
    chunk = page.split('id="still-unsigned"', 1)[1].split('id="signed-this-winter"', 1)[0]
    rows = chunk.split("<tbody>", 1)[1].split("</tbody>", 1)[0].count("<tr>")
    check("the free-agent page lists that many still-unsigned players", rows == len(unsigned))
    app = (ROOT / "docs" / "app.js").read_text(encoding="utf-8")
    check("the homepage card reads the published count", "census.unsigned_free_agents" in app)
    for player, _signing in free_agent_winter.partition(
        wpp.select_free_agents_now(rostered, next_season), next_season
    )[1]:
        check("a signed name is not in the unsigned table", player.get("name") not in chunk)
        break


def test_no_player_page_says_signed_through_and_free_agent():
    pages = ROOT / "docs" / "p"
    both = []
    for path in pages.glob("*.html"):
        text = path.read_text(encoding="utf-8", errors="replace")
        if 'class="signed-through"' in text and "free agent list" in text:
            both.append(path.name)
    check("no player page says Signed through and lists him as a free agent", not both)
    if both:
        print("       " + ", ".join(both[:8]))

    players, next_season = _load_players()
    by_id = {p["id"]: p for p in players}
    _unsigned, signed = free_agent_winter.partition(
        wpp.select_free_agents_now([p for p in players if p.get("on_40_man")], next_season),
        next_season,
    )
    shown = 0
    for player, signing in signed:
        if not signing.team:
            continue
        page = (ROOT / "docs" / wpp.page_path(player)).read_text(encoding="utf-8")
        check(
            f"{player.get('name')} shows the signing and not the free-agent line",
            f"Signed with the {signing.team}" in page and "free agent list" not in page,
        )
        shown += 1
        if shown == 3:
            break
    check("the signing line was checked on published pages", shown == 3)
    # A contracted star is the other half of the contradiction.
    judge = by_id.get(592450)
    if judge is not None:
        page = (ROOT / "docs" / wpp.page_path(judge)).read_text(encoding="utf-8")
        check("Aaron Judge keeps Signed through and loses the free-agent line",
              "Signed through" in page and "free agent list" not in page)


def test_the_salary_cap_page_uses_the_latest_offer():
    data = blp.load_salary_cap()
    page = blp.render_salary_cap(data)
    built = (ROOT / "docs" / "lockout-salary-cap.html").read_text(encoding="utf-8")
    for text in (page, built):
        check("the page leads with the 2028 cap", "$258.2M" in text and "$258.2 million" in text)
        check("the page leads with the 2028 floor", "$180.2M" in text and "$180.2 million" in text)
        check("the page does not say As of", "As of" not in text)
        check("the page does not say Last updated", "Last updated" not in text)
        check("escrow is not described as money still held back",
              "holds back part of player pay" not in text and "withdrew the escrow" in text)
    summary = data["summary"]
    check("the summary is one sentence", summary.count(". ") == 0 and summary.endswith("."))
    check("the one-sentence subtitle is still there",
          "The league-level numbers in MLB's proposed cap and floor" in built)
    desc = re.search(r'<meta name="description" content="([^"]*)"', built)
    check("the cap meta description fits a snippet",
          desc is not None and len(desc.group(1)) <= 160)


if __name__ == "__main__":
    test_a_recorded_signing_leaves_the_unsigned_list()
    test_the_offseason_window_is_after_the_season_and_before_the_next_opener()
    test_no_signed_player_is_left_unsigned()
    test_the_homepage_card_matches_the_unsigned_page()
    test_no_player_page_says_signed_through_and_free_agent()
    test_the_salary_cap_page_uses_the_latest_offer()
    print(f"\n{PASS} passed, {FAIL} failed")
    raise SystemExit(1 if FAIL else 0)
