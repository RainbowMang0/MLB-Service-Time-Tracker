"""Plain-language service-time answers for the lockout page.

The countdown and the "is there a lockout" clock live in
build_lockout_page.py and docs/lockout.js. This module only holds the
questions a reader asks once they get here, plus the short FAQ that is
not about service time. Thresholds are read from the CBA ruleset so a
successor agreement does not leave a stale number in this prose.

Nothing here declares that a lockout has started. That sentence is the
status line, and it stays a count of days since the agreement ended
until lockout_start is set.
"""

from __future__ import annotations

import html

import cba

INTRO = (
    "Service time counts during a lockout only if regular-season days are "
    "lost, because offseason days do not count anyway."
)

# (href, label). The hrefs are site paths the published-link check resolves.
TOOLS = (
    ("arbitration-eligible.html", "Arbitration class"),
    ("free-agents.html", "Free agents"),
    ("/", "Player search"),
    ("service-time.html", "What is service time?"),
    ("super-two.html", "Super Two"),
)


def _years(value) -> str:
    return f"{float(value):.3f}"


def _thresholds() -> dict[str, str]:
    rules = cba.default()
    return {
        "days": str(int(rules.require("service_time.days_per_credited_year"))),
        "arb": _years(rules.require("arbitration.standard_years_required")),
        "fa": _years(rules.require("free_agency.credited_years_required")),
    }


def service_time_pairs() -> list[tuple[str, str]]:
    """The Q&A under "What a lockout means for service time", in page order."""
    t = _thresholds()
    days, arb, fa = t["days"], t["arb"], t["fa"]
    return [
        (
            "Does service time count during an offseason lockout?",
            "Not during the offseason. Offseason days do not count toward "
            "service time anyway. A player accrues it only while on a "
            "major-league active roster or injured list during the "
            f"championship season, and {days} days in that window credit one "
            "full year. An offseason lockout doesn't cost a day on its own, "
            "because no season is running for the clock to measure. A day "
            "off during the season is different: a player is credited for "
            "every day on the active roster or injured list, not only for "
            "days the club plays.",
        ),
        (
            "What if a lockout cuts into the regular season?",
            "Only the regular-season days that are actually cancelled are at "
            "stake, and the settlement is what decides whether they count. "
            "In 2022 the lockout moved Opening Day from March 31 to April 7. "
            "Public reporting is that the league then dropped each club's "
            "first four series, which would have shortened the season. The "
            "settlement put those games back. "
            "The sides played a full 162-game season, and service time "
            "followed the ordinary rule on that restored calendar: no "
            "proration of the kind used in 2020, and no extra credit for the "
            "days before the new opener. A player on a roster for the whole "
            "season still reached a full credited year, so arbitration and "
            "free agency did not come up short. That is what was agreed "
            "then. A later settlement could treat cancelled games differently.",
        ),
        (
            "How does a lockout affect arbitration and free agency?",
            "Under the current agreement, salary arbitration comes at "
            f"{arb} years of service and free agency at {fa}. An offseason "
            "lockout does not add or remove service days, so it does not by "
            "itself change the year a player reaches either mark. What it "
            "does delay is the business around those clocks. Free agents cannot "
            "sign major-league contracts while a lockout is in effect, and "
            "tender deadlines and arbitration schedules have historically "
            "moved until transactions resume. If regular-season days are "
            "later cancelled and the settlement does not restore them, a "
            "player can finish the year short of the next mark, which pushes "
            "arbitration or free agency back a season. The 2022 settlement "
            "did not do that, because a full season was played.",
        ),
        (
            "What happens to 40-man moves during a lockout?",
            "They stop. While a lockout is in effect, a club cannot sign, "
            "trade, claim, or release a player on the 40-man roster, and it "
            "cannot contact those players or their agents. Optioning a player "
            "is a 40-man move, so those stop too. Players who are not on a "
            "40-man roster are covered by a separate agreement, and "
            "minor-league contracts can continue.",
        ),
    ]


def lede_html(cba_expires_label: str, lockout_start_full: str | None = None) -> str:
    """The paragraph above the status tile.

    Before a lockout is confirmed the page still describes one as expected.
    Once lockout_start has arrived, that wording would contradict the status
    line, so the paragraph switches to what happened. Dates are passed in
    already formatted; this file does not keep its own month-name table.
    """
    when = html.escape(cba_expires_label)
    if lockout_start_full:
        started = html.escape(lockout_start_full)
        body = (
            "The current Basic Agreement between MLB and the players' union "
            f"ended at 11:59 p.m. ET on <b>{when}</b>. Owners locked players "
            f"out on {started}. The status line counts the days of that "
            "lockout. This page reports public news, not a prediction of "
            "how talks end."
        )
    else:
        body = (
            "The current Basic Agreement between MLB and the players' union "
            f"ends at 11:59 p.m. ET on <b>{when}</b>. Owners are widely "
            "expected to lock players out shortly afterward if no new "
            "agreement is in place, as they did in 2021. The status line is "
            "the clock: a countdown until that moment, then days since the "
            "agreement ended. It becomes a lockout day count only once a "
            "lockout is confirmed. This page reports public news, not a "
            "prediction of how talks end."
        )
    return f'<p class="lede">{body}</p>'


def faq_pairs(expires_full: str, lockout_start_full: str | None = None) -> list[tuple[str, str]]:
    """The short FAQ that is not the service-time section.

    `expires_full` is the agreement's end date already spelled out, so this
    file does not keep a second copy of the month-name table. Pass
    `lockout_start_full` once a lockout has actually begun; until then the
    timing answer stays in the future tense.
    """
    if lockout_start_full:
        timing = (
            "When did the current CBA expire, and when did the lockout start?",
            f"The agreement ended at 11:59 p.m. ET on {expires_full}. "
            f"Owners locked players out on {lockout_start_full}.",
        )
    else:
        timing = (
            "When does the current CBA expire, and when could a lockout start?",
            f"The agreement ends at 11:59 p.m. ET on {expires_full}. In the "
            "last round of bargaining, owners locked players out within a "
            "day of the old deal expiring, so a similar timeline is widely "
            "expected again if no new agreement is reached first.",
        )
    return [
        (
            "What's the difference between a lockout and a strike?",
            "A lockout is called by the owners, who shut business down and "
            "bar players from club facilities. A strike is called by the "
            "players, who refuse to work. The 2021-22 work stoppage was a "
            "lockout; earlier disputes in MLB history, including the "
            "1994-95 stoppage, were players' strikes.",
        ),
        timing,
        (
            "How long did the last MLB lockout last?",
            "99 days: it began December 2, 2021 and ended March 10, 2022. "
            "Opening Day moved from March 31 to April 7, but the two sides "
            "agreed to play a full 162-game season on a compressed "
            "schedule, so no games were ultimately missed.",
        ),
    ]


def _pairs_html(pairs: list[tuple[str, str]]) -> str:
    return "".join(
        f"<h3>{html.escape(question)}</h3><p>{html.escape(answer)}</p>"
        for question, answer in pairs
    )


def _pairs_ld(pairs: list[tuple[str, str]]) -> list[dict]:
    return [
        {
            "@type": "Question",
            "name": question,
            "acceptedAnswer": {"@type": "Answer", "text": answer},
        }
        for question, answer in pairs
    ]


def service_time_block() -> tuple[str, list[dict]]:
    """The section HTML, then the FAQPage entities in the same order."""
    pairs = service_time_pairs()
    links = "".join(
        f'<a href="{html.escape(href, quote=True)}">{html.escape(label)}</a>'
        for href, label in TOOLS
    )
    body = (
        '<section class="panel lockout-qa" id="service-time">'
        "<h2>What a lockout means for service time</h2>"
        f'<p class="lockout-qa-intro">{html.escape(INTRO)}</p>'
        f"{_pairs_html(pairs)}"
        '<nav class="lockout-tools" aria-label="Service time tools">'
        f"{links}"
        "</nav>"
        "</section>"
    )
    return body, _pairs_ld(pairs)


def faq_block(expires_full: str, lockout_start_full: str | None = None) -> tuple[str, list[dict]]:
    pairs = faq_pairs(expires_full, lockout_start_full)
    return _pairs_html(pairs), _pairs_ld(pairs)
