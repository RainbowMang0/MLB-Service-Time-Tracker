"""Countdown flip at 11:59 p.m. ET on Dec. 1, 2026, and the service-time section.

The agreement expires at 2026-12-02T04:59:00Z. Before that the page counts
down. At that instant it says the CBA expired. Day 1 is the next ET date,
worded "Day N since the CBA expired" until lockout_start is set, and
"Day N of the lockout" once that date has arrived. Zero and negative
counts are never printed. The browser copy in docs/lockout.js is checked
against the same instants.

    python3 tests/test_lockout_countdown.py
"""

from __future__ import annotations

import datetime as dt
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import build_lockout_page as blp  # noqa: E402
import cba  # noqa: E402

PASS = 0
FAIL = 0
LABELS = {"cbaExpiresLabel": "Dec. 1, 2026", "lockoutEndLabel": None}


def check(label: str, condition: bool):
    global PASS, FAIL
    if condition:
        PASS += 1
        print(f"  ok   - {label}")
    else:
        FAIL += 1
        print(f"  FAIL - {label}")


def et(year, month, day, hour=12, minute=0, second=0) -> dt.datetime:
    return dt.datetime(year, month, day, hour, minute, second, tzinfo=blp.ET)


def base(**overrides) -> dict:
    data = {
        "cba_expires": "2026-12-01",
        "lockout_start": None,
        "lockout_end": None,
        "regular_season_delayed_from": None,
        "updated": "2026-10-31",
        "entries": [{
            "date": "2026-10-29",
            "headline": "Headline",
            "summary": "Summary.",
            "source_name": "Some Outlet",
            "source_url": "https://example.com/one",
        }],
    }
    data.update(overrides)
    return data


def sentence_of(data: dict, now: dt.datetime) -> tuple[dict, str, str]:
    status = blp.compute_status(data, now)
    return status, blp.render_sentence(status), blp.tile_value(status)


def test_before_the_deadline_is_still_a_countdown():
    status, text, tile = sentence_of(base(), et(2026, 11, 30))
    check("Nov 30 noon ET is a countdown", status["kind"] == "countdown" and status["day"] == 1)
    check("Nov 30 reads 1 day until, not zero", text == "1 day until the CBA expires (Dec. 1, 2026)")
    check("the tile is 1 day", tile == "1 day")


def test_the_expiry_day_before_1159_is_tonight():
    status, text, tile = sentence_of(base(), et(2026, 12, 1, 0, 0))
    check("Dec 1 midnight ET is still tonight", status["kind"] == "expiring_today" and status["day"] is None)
    check("the sentence says tonight", text == "The CBA expires tonight at 11:59 p.m. ET")
    check("the tile says expires tonight", tile == "Expires tonight")
    status2, text2, _tile2 = sentence_of(base(), et(2026, 12, 1, 23, 58, 59))
    check("one second before 11:59 is still tonight", status2["kind"] == "expiring_today")
    check("that sentence does not say the CBA expired", "expired" not in text2.lower())


def test_the_exact_expiry_instant_has_no_day_zero():
    instant = dt.datetime(2026, 12, 2, 4, 59, tzinfo=dt.timezone.utc)
    status, text, tile = sentence_of(base(), instant)
    check("04:59 UTC is expired_no_lockout", status["kind"] == "expired_no_lockout")
    check("the expiry minute itself has no day count", status["day"] is None)
    check("the sentence names Dec. 1 and stops there", text == "The CBA expired on Dec. 1, 2026.")
    check("the tile says Expired, not Day 0", tile == "Expired")
    check("it does not say 0 days", "0 day" not in text and "Day 0" not in text)
    check("it does not call the minute a lockout", "of the lockout" not in text)
    same = sentence_of(base(), et(2026, 12, 1, 23, 59))
    check("23:59 ET matches the UTC instant", same[0]["kind"] == status["kind"] and same[1] == text)


def test_day_one_starts_at_midnight_et_on_dec_2():
    status, text, tile = sentence_of(base(), et(2026, 12, 2, 0, 0))
    check("Dec 2 00:00 ET is day 1", status["kind"] == "expired_no_lockout" and status["day"] == 1)
    check(
        "the sentence is day 1 since the CBA expired",
        text == "The CBA expired on Dec. 1, 2026. Day 1 since the CBA expired.",
    )
    check("the tile is Day 1", tile == "Day 1")
    check("day 1 is not called a lockout", "of the lockout" not in text)

    later, later_text, _tile = sentence_of(base(), et(2026, 12, 10))
    check("Dec 10 is day 9 since expiry", later["day"] == 9)
    check("Dec 10 names day 9 since, not a lockout", "Day 9 since the CBA expired." in later_text)
    check("Dec 10 does not say of the lockout", "of the lockout" not in later_text)


def test_lockout_start_is_the_confirmation_flag():
    early = base(lockout_start="2026-12-02")
    status, text, _tile = sentence_of(early, et(2026, 12, 1, 23, 59))
    check("a next-day lockout_start is not a lockout at 11:59", status["kind"] == "expired_no_lockout")
    check("that minute still does not say of the lockout", "of the lockout" not in text)

    on, on_text, on_tile = sentence_of(early, et(2026, 12, 2, 0, 0))
    check("Dec 2 with lockout_start is the lockout", on["kind"] == "lockout" and on["day"] == 1)
    check("the sentence is day 1 of the lockout", on_text == "Day 1 of the lockout")
    check("the tile is Day 1 of a confirmed lockout", on_tile == "Day 1")

    pending = base(lockout_start="2026-12-05")
    mid, mid_text, _mid_tile = sentence_of(pending, et(2026, 12, 3))
    check("a future lockout_start stays expired_no_lockout", mid["kind"] == "expired_no_lockout")
    check("Dec 3 is day 2 since expiry", mid["day"] == 2 and "Day 2 since the CBA expired." in mid_text)
    check("a future date is not called a lockout", "of the lockout" not in mid_text)

    arrived, arrived_text, _arrived_tile = sentence_of(pending, et(2026, 12, 5))
    check("the declaration date itself is day 1 of the lockout", arrived["kind"] == "lockout" and arrived["day"] == 1)
    check("that sentence says of the lockout", arrived_text == "Day 1 of the lockout")


def test_a_bad_countdown_number_is_not_printed():
    for day in (0, -1, -5):
        status = {
            "kind": "countdown",
            "day": day,
            "days_at_stake": None,
            "cba_expires_label": "Dec. 1, 2026",
            "lockout_end_label": None,
        }
        text, tile = blp.render_sentence(status), blp.tile_value(status)
        check(f"day {day} does not print a countdown number", text == "The CBA expires tonight at 11:59 p.m. ET")
        check(f"day {day} tile is expires tonight", tile == "Expires tonight")
        check(f"day {day} text has no 0 days", "0 day" not in text and "Day 0" not in text)


def test_the_hours_around_the_deadline_stay_clean():
    data = base()
    start = et(2026, 11, 29, 0, 0)
    bad = []
    for minutes in range(0, 8 * 24 * 60, 30):
        now = start + dt.timedelta(minutes=minutes)
        status, text, tile = sentence_of(data, now)
        if "0 day" in text or "Day 0" in text or "0 day" in tile:
            bad.append(text)
        if re.search(r"-\d", text) or re.search(r"-\d", tile):
            bad.append(text)
        if status["kind"] == "countdown" and (status["day"] is None or status["day"] < 1):
            bad.append(text)
        if status["kind"] == "expired_no_lockout":
            if "of the lockout" in text:
                bad.append(text)
            if status["day"] is not None and status["day"] < 1:
                bad.append(text)
    check("no 0-day or negative wording from Nov 29 through Dec 6", not bad)


def test_the_browser_copy_matches_these_instants():
    cases = [
        (base(), "2026-11-30T17:00:00Z"),
        (base(), "2026-12-02T04:58:59Z"),
        (base(), "2026-12-02T04:59:00Z"),
        (base(), "2026-12-02T05:00:00Z"),
        (base(), "2026-12-10T17:00:00Z"),
        (base(lockout_start="2026-12-02"), "2026-12-02T04:59:00Z"),
        (base(lockout_start="2026-12-02"), "2026-12-02T05:00:00Z"),
        (base(lockout_start="2026-12-05"), "2026-12-03T17:00:00Z"),
    ]
    script_path = json.dumps(str(ROOT / "docs" / "lockout.js"))
    for data, iso in cases:
        now = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
        status, text, tile = sentence_of(data, now)
        payload = blp.client_payload(status)
        program = (
            "const LS = require(%s);\n"
            "const data = %s;\n"
            "const labels = %s;\n"
            "const status = LS.computeStatus(data, new Date(%s));\n"
            "process.stdout.write(JSON.stringify({\n"
            "  kind: status.kind, day: status.day,\n"
            "  sentence: LS.sentence(status, labels),\n"
            "  tile: LS.tileValue(status),\n"
            "}));\n"
        ) % (script_path, json.dumps(payload), json.dumps(LABELS), json.dumps(iso))
        out = subprocess.check_output(["node", "-e", program], text=True)
        js = json.loads(out)
        check(
            f"JS matches Python at {iso} lockout_start={data['lockout_start']}",
            js["kind"] == status["kind"] and js["day"] == status["day"]
            and js["sentence"] == text and js["tile"] == tile,
        )


def test_a_built_page_does_not_bake_the_day_count():
    page = blp.render(base(), et(2026, 11, 30))
    check("the static sentence is the Nov 30 countdown", "1 day until the CBA expires (Dec. 1, 2026)" in page)
    match = re.search(
        r'<script id="lockout-status-data" type="application/json">(.*?)</script>',
        page,
    )
    check("the client payload is embedded", match is not None)
    if match:
        payload = json.loads(match.group(1))
        check("the payload carries the expiry instant, not a day count", "day" not in payload)
        check(
            "the payload expiry is 11:59 p.m. ET",
            payload["cba_expires_at"].startswith("2026-12-01T23:59:00"),
        )
        check("lockout_start is null until one is confirmed", payload["lockout_start"] is None)


def test_the_service_time_section_is_on_the_page():
    page = blp.render(base(), et(2026, 11, 30))
    check("the section has an anchor", 'id="service-time"' in page)
    check("the heading is the search phrase", "What a lockout means for service time" in page)
    check("the offseason question is an h3", "Does service time count during an offseason lockout?" in page)
    check("the regular-season question is an h3", "What if a lockout cuts into the regular season?" in page)
    check("arbitration and free agency are a question", "How does a lockout affect arbitration and free agency?" in page)
    check("40-man moves are a question", "What happens to 40-man moves during a lockout?" in page)
    for href in (
        "arbitration-eligible.html",
        "free-agents.html",
        'href="/"',
        "service-time.html",
        "super-two.html",
    ):
        check(f"the section links {href}", href in page)
    rules = cba.default()
    days = str(int(rules.require("service_time.days_per_credited_year")))
    arb = f"{float(rules.require('arbitration.standard_years_required')):.3f}"
    fa = f"{float(rules.require('free_agency.credited_years_required')):.3f}"
    check("the page uses the ruleset day count", days in page)
    check("the page uses the ruleset arbitration year", arb in page)
    check("the page uses the ruleset free-agency year", fa in page)
    source = (ROOT / "scripts" / "lockout_copy.py").read_text(encoding="utf-8")
    check("the copy module does not hardcode the day count", "172" not in source)
    check("the copy module does not hardcode 3.000", "3.000" not in source)
    check("the copy module does not hardcode 6.000", "6.000" not in source)
    lowered = page.lower()
    for banned in (
        "baseball-reference", "baseball reference", "fangraphs", "spotrac",
        "mlb trade rumors", "cot's", "cots", "last updated",
    ):
        check(f"the page does not say {banned}", banned not in lowered)
    ld = re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)
    check("FAQPage JSON-LD is present", ld is not None)
    if ld:
        graph = json.loads(ld.group(1))["@graph"]
        faq = next(node for node in graph if node.get("@type") == "FAQPage")
        names = [item["name"] for item in faq["mainEntity"]]
        visible = [html_unescape(q) for q in re.findall(r"<h3>(.*?)</h3>", page)]
        check("JSON-LD questions follow the visible h3s", names == visible)
        check("the offseason question is in the FAQ schema", names[0].endswith("offseason lockout?"))


def html_unescape(text: str) -> str:
    import html
    return html.unescape(text)


def test_the_homepage_banner_uses_the_same_clock():
    html_text = (ROOT / "docs" / "index.html").read_text(encoding="utf-8")
    check("the banner note has an id the script can update", 'id="lockout-banner-note"' in html_text)
    check("the homepage loads lockout.js", 'src="lockout.js"' in html_text)
    check("the homepage calls the shared sentence", "LockoutStatus.sentence" in html_text)
    check("the homepage can read lockout-status.json", "lockout-status.json" in html_text)
    check("the static homepage does not say 0 days until", "0 days until" not in html_text)
    check("the homepage does not bypass the HTTP cache", "no-store" not in html_text)
    match = re.search(
        r'<script id="lockout-banner-data" type="application/json">(.*?)</script>',
        html_text,
    )
    check("the homepage embeds the fallback dates", match is not None)
    if match:
        payload = json.loads(match.group(1))
        check("the fallback expiry date is Dec. 1, 2026", payload["cba_expires"] == "2026-12-01")
        check("the fallback does not invent a lockout", payload["lockout_start"] is None)


def test_the_lede_follows_whether_a_lockout_is_confirmed():
    before = blp.render(base(), et(2026, 11, 30))
    check("before the deadline the lede still says a lockout is expected",
          "widely expected to lock players out" in before)
    check("before the deadline the timing question is still prospective",
          "when could a lockout start?" in before)
    during = blp.render(base(lockout_start="2026-12-02"), et(2026, 12, 2))
    check("a confirmed lockout is stated as fact",
          "Owners locked players out on December 2, 2026." in during)
    check("a confirmed lockout is not still described as expected",
          "widely expected" not in during)
    check("the timing question switches to the past",
          "When did the current CBA expire, and when did the lockout start?" in during)


def test_the_data_file_documents_the_confirmation_flag():
    data = json.loads((ROOT / "data" / "lockout_updates.json").read_text(encoding="utf-8"))
    readme = "\n".join(data["_README"])
    check("lockout_start is the morning the lockout began", data["lockout_start"] == "2026-12-02")
    check("the lockout has not ended", data["lockout_end"] is None)
    check("no regular-season day has been marked missed", data["regular_season_delayed_from"] is None)
    check("the readme names lockout_start as the confirmation flag", "confirmation flag" in readme)
    check("the readme explains the since-expired wording", "since the CBA expired" in readme)
    check("the readme explains the lockout wording", "of the lockout" in readme)
    dates = [entry["date"] for entry in data["entries"]]
    headlines = [entry["headline"] for entry in data["entries"]]
    check("the log still starts with the Oct. 29 entry", dates[0] == "2026-10-29")
    check(
        "the Nov. 29 Scottsdale entry is still in the log",
        "Union leaders and player reps gather in Scottsdale for one more session before the deadline" in headlines,
    )
    check(
        "the log records that the lockout began",
        "MLB locks players out at 12:01 a.m. ET after talks end without a deal" in headlines,
    )
    check("the last date is on or after Dec. 2", dates[-1] >= "2026-12-02")


if __name__ == "__main__":
    test_before_the_deadline_is_still_a_countdown()
    test_the_expiry_day_before_1159_is_tonight()
    test_the_exact_expiry_instant_has_no_day_zero()
    test_day_one_starts_at_midnight_et_on_dec_2()
    test_lockout_start_is_the_confirmation_flag()
    test_a_bad_countdown_number_is_not_printed()
    test_the_hours_around_the_deadline_stay_clean()
    test_the_browser_copy_matches_these_instants()
    test_a_built_page_does_not_bake_the_day_count()
    test_the_service_time_section_is_on_the_page()
    test_the_homepage_banner_uses_the_same_clock()
    test_the_lede_follows_whether_a_lockout_is_confirmed()
    test_the_data_file_documents_the_confirmation_flag()
    print(f"\n{PASS} passed, {FAIL} failed")
    sys.exit(1 if FAIL else 0)
