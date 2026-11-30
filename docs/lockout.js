/*
 * lockout.js -- the CBA & lockout tracker's countdown/day-count logic, plus
 * the one pure helper (matchesFilter) the topic filter's inline DOM-wiring
 * script uses to decide which entries stay visible.
 *
 * Keeps the status shown on first load in agreement with what a visitor
 * sees live, correcting it for a visitor whose "today" has moved on since
 * the page was built. Everything here reads the ET (America/New_York)
 * calendar via Intl.DateTimeFormat with an explicit timeZone, never the
 * visitor's own local date -- a visitor in Tokyo or Los Angeles must see
 * the same status a visitor in New York does.
 *
 * After 11:59 p.m. ET on cba_expires the line stays factual: "Day N since
 * the CBA expired", and day 1 is the next ET date. "Day N of the lockout"
 * is used only once lockout_start has arrived. Zero and negative counts
 * are never shown.
 */
(function (global) {
  "use strict";

  var ET_ZONE = "America/New_York";

  // "YYYY-MM-DD" for `instant` (a Date) in the America/New_York zone,
  // independent of the host device's own time zone.
  function etDateStr(instant) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: ET_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(instant);
  }

  // Whole calendar days between two "YYYY-MM-DD" strings. Parsed as UTC
  // midnight on both sides so the subtraction can't pick up a DST hour.
  function daysBetween(aStr, bStr) {
    function toUTC(s) {
      var p = s.split("-").map(Number);
      return Date.UTC(p[0], p[1] - 1, p[2]);
    }
    return Math.round((toUTC(bStr) - toUTC(aStr)) / 86400000);
  }

  // `data` is the JSON blob embedded in the page
  // (cba_expires, cba_expires_at, lockout_start, lockout_end,
  // regular_season_delayed_from). `now` defaults to the real clock; tests
  // pass a fixed Date to exercise a specific instant.
  function computeStatus(data, now) {
    now = now || new Date();
    var today = etDateStr(now);
    var nowInstant = now.getTime();
    var expiresInstant = Date.parse(data.cba_expires_at);

    var lockoutStart = data.lockout_start;
    var lockoutEnd = data.lockout_end;
    var delayedFrom = data.regular_season_delayed_from;

    var kind;
    var day = null;

    if (lockoutStart && lockoutStart <= today) {
      // A future lockout_start never reaches here -- it falls through to the
      // countdown/expiry branches below, because the lockout hasn't actually
      // started yet.
      if (lockoutEnd && today > lockoutEnd) {
        kind = "lockout_ended";
        day = daysBetween(lockoutStart, lockoutEnd) + 1;
      } else {
        kind = "lockout";
        day = daysBetween(lockoutStart, today) + 1;
        if (lockoutEnd) {
          day = Math.min(day, daysBetween(lockoutStart, lockoutEnd) + 1);
        }
      }
    } else if (nowInstant < expiresInstant) {
      if (today === data.cba_expires) {
        kind = "expiring_today";
      } else {
        day = daysBetween(today, data.cba_expires);
        // 0 or a negative would read "0 days until". That clock is the
        // expiry-day state instead.
        if (typeof day !== "number" || day < 1) {
          kind = "expiring_today";
          day = null;
        } else {
          kind = "countdown";
        }
      }
    } else {
      kind = "expired_no_lockout";
      // Day 1 is the first ET date after cba_expires. The 11:59 p.m.
      // minute is still that date, so the count stays unset.
      var since = daysBetween(data.cba_expires, today);
      day = since >= 1 ? since : null;
    }

    var daysAtStake = null;
    if (delayedFrom && today >= delayedFrom) {
      daysAtStake = daysBetween(delayedFrom, today) + 1;
    }

    return { kind: kind, day: day, daysAtStake: daysAtStake };
  }

  // A day count safe to print. Zero and negative numbers never ship.
  function shownDay(day) {
    return typeof day === "number" && day >= 1 ? day : null;
  }

  function tileValue(status) {
    var day = shownDay(status.day);
    switch (status.kind) {
      case "countdown":
        return day === null ? "Expires tonight" : day + (day === 1 ? " day" : " days");
      case "expiring_today":
        return "Expires tonight";
      case "lockout":
        return day === null ? "Lockout" : "Day " + day;
      case "lockout_ended":
        return "Lockout ended";
      case "expired_no_lockout":
        return day === null ? "Expired" : "Day " + day;
      default:
        return "Expired";
    }
  }

  // `labels` carries pre-formatted date text (cbaExpiresLabel,
  // lockoutEndLabel) from the page's own JSON data, so this file never needs
  // its own month-name table that could drift from the Python one.
  function sentence(status, labels) {
    var text;
    var day = shownDay(status.day);
    var when = labels && labels.cbaExpiresLabel ? labels.cbaExpiresLabel : "";
    switch (status.kind) {
      case "countdown":
        text = day === null
          ? "The CBA expires tonight at 11:59 p.m. ET"
          : day + (day === 1 ? " day" : " days") + " until the CBA expires (" + when + ")";
        break;
      case "expiring_today":
        text = "The CBA expires tonight at 11:59 p.m. ET";
        break;
      case "lockout":
        text = day === null ? "Lockout" : "Day " + day + " of the lockout";
        break;
      case "lockout_ended":
        text = day === null
          ? "Lockout ended " + (labels && labels.lockoutEndLabel ? labels.lockoutEndLabel : "")
          : "Lockout ended " + labels.lockoutEndLabel +
            " after " + day + (day === 1 ? " day" : " days");
        break;
      default:
        text = "The CBA expired on " + when + ".";
        if (day !== null) text += " Day " + day + " since the CBA expired.";
    }
    if (status.daysAtStake !== null) {
      text +=
        " — an estimated " + status.daysAtStake +
        (status.daysAtStake === 1 ? " service-time day" : " service-time days") +
        " at stake so far";
    }
    return text;
  }

  // Topic filter above "Latest updates": true if `category` (an entry's
  // data-category) belongs under the selected `filterValue` ("all" always
  // matches; anything else is an exact match against the category).
  function matchesFilter(category, filterValue) {
    return filterValue === "all" || category === filterValue;
  }

  var api = {
    etDateStr: etDateStr,
    daysBetween: daysBetween,
    computeStatus: computeStatus,
    tileValue: tileValue,
    sentence: sentence,
    matchesFilter: matchesFilter,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.LockoutStatus = api;
  }
})(typeof window !== "undefined" ? window : this);
