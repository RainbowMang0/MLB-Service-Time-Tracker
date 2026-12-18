/*
 * Career Wrapped totals. Big League (sport 1) and Minor League (sports 11-16)
 * never share a sum. A row with no team, sport 21, or a non-regular game is
 * dropped so a season is not counted twice.
 */
(function (factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CareerStats = api;
})(function () {
  var MARK = "bigleagueservicetime.com";
  var LEVELS = [
    { id: 16, short: "RK", name: "Rookie" },
    { id: 15, short: "A-", name: "Short-A" },
    { id: 14, short: "A", name: "Single-A" },
    { id: 13, short: "A+", name: "High-A" },
    { id: 12, short: "AA", name: "Double-A" },
    { id: 11, short: "AAA", name: "Triple-A" },
    { id: 1, short: "MLB", name: "Big League" },
  ];
  var MINOR = { 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1 };
  var LEVEL_RANK = {};
  LEVELS.forEach(function (level, i) { LEVEL_RANK[level.id] = i; });
  var DEMOS = [
    { id: 668939, name: "Adley Rutschman", note: "Catcher" },
    { id: 592450, name: "Aaron Judge", note: "Hitter" },
    { id: 694973, name: "Paul Skenes", note: "Pitcher" },
    { id: 815787, name: "Ethan Holliday", note: "Minors" },
  ];
  var THEMES = [
    ["#1E4D2B", "#F2EDE1", "#E0B04B"],
    ["#F2EDE1", "#1B2A41", "#B3192B"],
    ["#1B2A41", "#F2EDE1", "#E0B04B"],
    ["#EFE6D2", "#2A2118", "#1B2A41"],
    ["#A9502C", "#FBF5EA", "#F2D49B"],
    ["#0F2A1D", "#F2EDE1", "#E0B04B"],
    ["#C9A66B", "#2A1A0E", "#7A1F1F"],
    ["#132238", "#F2EDE1", "#E0B04B"],
    ["#7A1F1F", "#F2EDE1", "#E0B04B"],
    ["#2E5E3A", "#F2EDE1", "#E0B04B"],
    ["#F2EDE1", "#1E4D2B", "#B3192B"],
    ["#141414", "#F2EDE1", "#B3192B"],
  ];

  function num(value) {
    var n = Number(value);
    return isFinite(n) ? n : 0;
  }

  function comma(value) {
    return String(Math.round(num(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function outsOf(ip) {
    if (ip == null || ip === "") return 0;
    var text = String(ip);
    var dot = text.indexOf(".");
    if (dot < 0) return Math.round(num(text) * 3);
    var whole = parseInt(text.slice(0, dot), 10);
    var fracText = text.slice(dot + 1);
    var frac = parseInt(fracText, 10);
    if (!isFinite(whole)) whole = 0;
    if (!isFinite(frac)) frac = 0;
    if (fracText.length > 1) frac = Math.round((num(text) - whole) * 3);
    if (frac < 0) frac = 0;
    if (frac > 2) frac = 2;
    return whole * 3 + frac;
  }

  function formatIp(outs) {
    outs = Math.max(0, Math.round(num(outs)));
    return Math.floor(outs / 3) + "." + (outs % 3);
  }

  function fmtAvg(value) {
    if (value == null || !isFinite(value)) return "—";
    var text = value.toFixed(3);
    return value < 1 ? text.replace(/^0/, "") : text;
  }

  function fmtRate(value) {
    if (value == null || !isFinite(value)) return "—";
    return value.toFixed(2);
  }

  function tile(label, value) {
    return { label: label, value: String(value) };
  }

  function badge(league) {
    return league === "MLB" ? "BIG LEAGUE" : "MINOR LEAGUE";
  }

  function keepSplit(split) {
    if (!split || !split.sport) return false;
    var sportId = split.sport.id;
    if (sportId === 21 || (!MINOR[sportId] && sportId !== 1)) return false;
    if (split.gameType && split.gameType !== "R") return false;
    return !!(split.team && split.team.id);
  }

  function splitsOf(payload, groupName) {
    var out = [];
    ((payload && payload.stats) || []).forEach(function (group) {
      var name = group.group && group.group.displayName;
      if (groupName && String(name || "").toLowerCase() !== groupName.toLowerCase()) return;
      (group.splits || []).forEach(function (split) {
        if (keepSplit(split)) out.push(split);
      });
    });
    return out;
  }

  function leagueSplits(payload, groupName, league) {
    return splitsOf(payload, groupName).filter(function (split) {
      return league === "MLB" ? split.sport.id === 1 : !!MINOR[split.sport.id];
    });
  }

  function addStat(total, split, key) {
    total[key] += num(split.stat && split.stat[key]);
  }

  function dedupe(splits) {
    var seen = {};
    var out = [];
    (splits || []).forEach(function (split) {
      var key = [split.season, split.sport && split.sport.id, split.team && split.team.id, split.gameType || "R"].join("|");
      if (seen[key]) return;
      seen[key] = 1;
      out.push(split);
    });
    return out;
  }

  function sumHitting(splits) {
    splits = dedupe(splits);
    if (!splits.length) return null;
    var total = {
      gamesPlayed: 0, plateAppearances: 0, atBats: 0, hits: 0, homeRuns: 0,
      rbi: 0, stolenBases: 0, baseOnBalls: 0, hitByPitch: 0, sacFlies: 0,
      totalBases: 0, strikeOuts: 0,
    };
    splits.forEach(function (split) {
      Object.keys(total).forEach(function (key) { addStat(total, split, key); });
    });
    if (!total.gamesPlayed && !total.plateAppearances && !total.atBats) return null;
    var obpDen = total.atBats + total.baseOnBalls + total.hitByPitch + total.sacFlies;
    total.avg = total.atBats ? total.hits / total.atBats : null;
    total.obp = obpDen ? (total.hits + total.baseOnBalls + total.hitByPitch) / obpDen : null;
    total.slg = total.atBats ? total.totalBases / total.atBats : null;
    total.ops = total.obp != null && total.slg != null ? total.obp + total.slg : null;
    return total;
  }

  function sumPitching(splits) {
    splits = dedupe(splits);
    if (!splits.length) return null;
    var total = {
      gamesPlayed: 0, gamesStarted: 0, wins: 0, losses: 0, saves: 0,
      strikeOuts: 0, earnedRuns: 0, hits: 0, baseOnBalls: 0, outs: 0,
    };
    splits.forEach(function (split) {
      var stat = split.stat || {};
      total.outs += outsOf(stat.inningsPitched);
      ["gamesPlayed", "gamesStarted", "wins", "losses", "saves", "strikeOuts", "earnedRuns", "hits", "baseOnBalls"].forEach(function (key) {
        total[key] += num(stat[key]);
      });
    });
    if (!total.gamesPlayed && !total.outs) return null;
    total.era = total.outs ? (total.earnedRuns * 27) / total.outs : null;
    total.whip = total.outs ? ((total.hits + total.baseOnBalls) * 3) / total.outs : null;
    total.k9 = total.outs ? (total.strikeOuts * 27) / total.outs : null;
    return total;
  }

  function slashLine(total) {
    return comma(total.atBats) + " AB · " + fmtAvg(total.avg) + " / " + fmtAvg(total.obp) + " / " + fmtAvg(total.slg) + " / " + fmtAvg(total.ops);
  }

  function pitchingLine(total) {
    return fmtRate(total.era) + " ERA · " + fmtRate(total.whip) + " WHIP";
  }

  function hittingSection(total, league) {
    if (!total) return null;
    return {
      league: league,
      kind: "hitting",
      badge: badge(league),
      heading: "Hitting",
      hero: total.homeRuns > 0 ? comma(total.homeRuns) : comma(total.hits),
      heroLabel: total.homeRuns > 0 ? "home runs" : "hits",
      line: slashLine(total),
      tiles: [
        tile("G", comma(total.gamesPlayed)),
        tile("PA", comma(total.plateAppearances)),
        tile("H", comma(total.hits)),
        tile("HR", comma(total.homeRuns)),
        tile("RBI", comma(total.rbi)),
        tile("SB", comma(total.stolenBases)),
      ],
      totals: total,
    };
  }

  function pitchingSection(total, league) {
    if (!total) return null;
    return {
      league: league,
      kind: "pitching",
      badge: badge(league),
      heading: "Pitching",
      hero: comma(total.strikeOuts),
      heroLabel: "strikeouts",
      line: pitchingLine(total),
      tiles: [
        tile("G", comma(total.gamesPlayed)),
        tile("GS", comma(total.gamesStarted)),
        tile("IP", formatIp(total.outs)),
        tile("W-L", total.wins + "-" + total.losses),
        tile("SV", comma(total.saves)),
        tile("K", comma(total.strikeOuts)),
      ],
      totals: total,
    };
  }

  function showHitting(total, role) {
    if (!total) return false;
    if (role === "pitcher") return total.plateAppearances >= 40;
    return total.plateAppearances > 0 || total.atBats > 0 || total.gamesPlayed > 0;
  }

  function showPitching(total, role) {
    if (!total) return false;
    if (role === "hitter" || role === "catcher") return total.outs >= 30;
    return total.outs > 0 || total.gamesPlayed > 0;
  }

  function roleOf(person, hitting, pitching) {
    var pa = num(hitting.mlb && hitting.mlb.plateAppearances) + num(hitting.milb && hitting.milb.plateAppearances);
    var outs = num(pitching.mlb && pitching.mlb.outs) + num(pitching.milb && pitching.milb.outs);
    var pos = (person && person.positionAbbrev) || "";
    if (pa >= 80 && outs >= 60) return "two-way";
    if (pos === "C" && outs < 60) return "catcher";
    if (pos === "P" || outs >= 30) return "pitcher";
    return "hitter";
  }

  function levelName(sportId) {
    var found = LEVELS.filter(function (level) { return level.id === sportId; })[0];
    return found ? found.name : "";
  }

  function stopsOf(splits) {
    var map = {};
    var rows = [];
    splits.forEach(function (split) {
      var key = split.season + "|" + split.sport.id + "|" + split.team.id;
      if (map[key]) return;
      map[key] = {
        season: String(split.season),
        team: split.team.name || "Club",
        teamId: split.team.id,
        sportId: split.sport.id,
        level: levelName(split.sport.id),
      };
      rows.push(map[key]);
    });
    rows.sort(function (a, b) {
      if (a.season !== b.season) return a.season < b.season ? -1 : 1;
      var rank = (LEVEL_RANK[a.sportId] || 0) - (LEVEL_RANK[b.sportId] || 0);
      if (rank) return rank;
      return a.team < b.team ? -1 : a.team > b.team ? 1 : 0;
    });
    return rows;
  }

  function groupSeasons(splits, kind) {
    var groups = {};
    splits.forEach(function (split) {
      var key = (split.sport.id === 1 ? "MLB:" : "MiLB:") + split.season + ":" + split.sport.id;
      if (!groups[key]) {
        groups[key] = {
          key: key,
          season: String(split.season),
          sportId: split.sport.id,
          league: split.sport.id === 1 ? "MLB" : "MiLB",
          level: levelName(split.sport.id),
          teams: [],
          teamIds: [],
          splits: [],
        };
      }
      groups[key].splits.push(split);
      if (groups[key].teams.indexOf(split.team.name) < 0) {
        groups[key].teams.push(split.team.name);
        groups[key].teamIds.push(split.team.id);
      }
    });
    Object.keys(groups).forEach(function (key) {
      var group = groups[key];
      group.sum = kind === "hitting" ? sumHitting(group.splits) : sumPitching(group.splits);
      group.teamId = group.teamIds[0] || null;
    });
    return groups;
  }

  function bestGroup(groups, kind, league) {
    var pool = Object.keys(groups).map(function (key) { return groups[key]; }).filter(function (group) {
      return group.league === league && group.sum;
    });
    var qualified = pool.filter(function (group) {
      return kind === "hitting" ? group.sum.plateAppearances >= 100 : group.sum.outs >= 60;
    });
    var usable = qualified.length ? qualified : pool.filter(function (group) {
      return kind === "hitting" ? group.sum.plateAppearances >= 20 : group.sum.outs >= 9;
    });
    if (!usable.length) return null;
    usable.sort(function (a, b) {
      if (kind === "hitting") {
        var ao = (a.sum.ops || 0) + a.sum.homeRuns / 10000;
        var bo = (b.sum.ops || 0) + b.sum.homeRuns / 10000;
        return bo - ao;
      }
      if (qualified.length) return (a.sum.era || 99) - (b.sum.era || 99) || b.sum.strikeOuts - a.sum.strikeOuts;
      return b.sum.strikeOuts - a.sum.strikeOuts;
    });
    return usable[0];
  }

  function seasonSection(group, kind) {
    if (!group || !group.sum) return null;
    var base = kind === "hitting" ? hittingSection(group.sum, group.league) : pitchingSection(group.sum, group.league);
    base.heading = group.season + (group.league === "MLB" ? "" : " · " + group.level);
    base.line = group.teams.filter(Boolean).join(", ") + (base.line ? " · " + base.line : "");
    base.hero = null;
    base.teamId = group.teamId;
    base.season = group.season;
    return base;
  }

  function positionLabel(person, role) {
    if (role === "two-way") return "Two-way";
    if (role === "catcher") return "Catcher";
    if (role === "pitcher") return person.positionName || "Pitcher";
    return person.positionName || person.positionAbbrev || "Hitter";
  }

  function fold(value) {
    return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  function slugify(name) {
    var slug = fold(name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return slug || "player";
  }

  function normalizePerson(person, service) {
    person = person || {};
    var pos = person.primaryPosition || {};
    return {
      id: person.id || (service && service.id) || null,
      name: person.fullName || person.name || (service && service.name) || "Player",
      positionAbbrev: pos.abbreviation || (service && service.position) || "",
      positionName: pos.name || "",
      debut: person.mlbDebutDate || "",
      bats: person.batSide && person.batSide.description,
      throws: person.pitchHand && person.pitchHand.description,
    };
  }

  function serviceView(row, rules) {
    if (!row || !rules || typeof rules.full_year_days !== "number" || !rules.full_year_days) return null;
    var days = num(row.days);
    var full = rules.full_year_days;
    var years = Math.floor(days / full);
    var rem = days % full;
    var frac = years + rem / full;
    var status = "Pre-arbitration";
    if (frac >= num(rules.free_agency_years)) status = "Free agency eligible";
    else if (row.superTwo || frac >= num(rules.arbitration_years)) status = "Arbitration eligible";
    return {
      id: row.id,
      name: row.name || "",
      label: years + "." + String(rem).padStart(3, "0"),
      days: days,
      status: status,
      superTwo: !!row.superTwo && frac < num(rules.arbitration_years),
      missing: row.missing != null && row.missing !== 0,
      team: row.team || "",
      position: row.position || "",
      hasPage: !!row.hasPage,
    };
  }
  function sideSums(mlbPayload, milbPayload, groupName, summer) {
    return {
      mlb: summer(leagueSplits(mlbPayload, groupName, "MLB").concat(leagueSplits(milbPayload, groupName, "MLB"))),
      milb: summer(leagueSplits(milbPayload, groupName, "MiLB").concat(leagueSplits(mlbPayload, groupName, "MiLB"))),
    };
  }

  function primary(side, kind) {
    var mlb = side.mlb;
    var milb = side.milb;
    var volume = kind === "hitting" ? "plateAppearances" : "outs";
    if (mlb && num(mlb[volume]) >= (kind === "hitting" ? 50 : 30)) return { league: "MLB", total: mlb };
    if (milb) return { league: "MiLB", total: milb };
    if (mlb) return { league: "MLB", total: mlb };
    return null;
  }
  function decodeIndex(payload) {
    var fields = (payload && payload.fields) || [];
    var ix = {};
    fields.forEach(function (name, i) { ix[name] = i; });
    var teams = payload.teams || [];
    var positions = payload.positions || [];
    var rows = (payload.players || []).map(function (row) {
      var teamIx = row[ix.team];
      var posIx = row[ix.position];
      return {
        id: row[ix.id],
        name: row[ix.name] || "",
        team: teams[teamIx] || "",
        position: positions[posIx] || "",
        days: num(row[ix.days]),
        on40: row[ix.on_40_man] === 1,
        superTwo: row[ix.super_two] === 1,
        hasPage: row[ix.has_page] === 1,
        missing: ix.missing_seasons == null ? null : row[ix.missing_seasons],
        birthYear: ix.birth_year == null ? null : row[ix.birth_year],
      };
    });
    var byId = {};
    rows.forEach(function (row) { byId[row.id] = row; });
    return { rules: payload.rules || null, rows: rows, byId: byId };
  }

  function serviceFor(decoded, id) {
    if (!decoded || !decoded.byId) return null;
    return serviceView(decoded.byId[id], decoded.rules);
  }

  function localHits(query, decoded, limit) {
    var q = fold(String(query || "").trim());
    if (q.length < 2 || !decoded) return [];
    var words = q.split(/\s+/);
    var scored = [];
    (decoded.rows || []).forEach(function (row) {
      var name = fold(row.name);
      if (!words.every(function (word) { return name.indexOf(word) >= 0; })) return;
      scored.push({ score: name.indexOf(q) === 0 ? 3 : 1, row: row });
    });
    scored.sort(function (a, b) {
      return b.score - a.score || (a.row.name < b.row.name ? -1 : 1);
    });
    return scored.slice(0, limit || 8).map(function (item) {
      return { id: item.row.id, name: item.row.name, team: item.row.team, position: item.row.position, source: "log" };
    });
  }

  function mergeHits(local, people) {
    var seen = {};
    var out = [];
    (local || []).forEach(function (hit) {
      seen[hit.id] = 1;
      out.push(hit);
    });
    (people || []).forEach(function (person) {
      if (!person || person.id == null || seen[person.id] || person.isPlayer === false) return;
      seen[person.id] = 1;
      var pos = person.primaryPosition || {};
      out.push({
        id: person.id,
        name: person.fullName || person.name || "",
        team: "",
        position: pos.abbreviation || "",
        source: "search",
        debut: person.mlbDebutDate || "",
      });
    });
    return out.slice(0, 8);
  }

  function playerIdFromSearch(search) {
    var text = String(search || "");
    var match = /(?:\?|&|^)player=(\d+)\b/.exec(text.charAt(0) === "?" ? text.slice(1) : text);
    if (!match && text.indexOf("player=") >= 0) {
      match = /player=(\d+)\b/.exec(text);
    }
    return match ? Number(match[1]) : null;
  }

  function shareUrl(origin, pathname, id) {
    var root = String(origin || "").replace(/\/$/, "");
    var path = pathname || "/wrapped.html";
    return root + path + "?player=" + encodeURIComponent(String(id));
  }

  return {
    MARK: MARK,
    LEVELS: LEVELS,
    DEMOS: DEMOS,
    THEMES: THEMES,
    outsOf: outsOf,
    formatIp: formatIp,
    keepSplit: keepSplit,
    sumHitting: sumHitting,
    sumPitching: sumPitching,
    serviceView: serviceView,
    decodeIndex: decodeIndex,
    serviceFor: serviceFor,
    localHits: localHits,
    mergeHits: mergeHits,
    playerIdFromSearch: playerIdFromSearch,
    shareUrl: shareUrl,
    slugify: slugify,
    comma: comma,
    fmtAvg: fmtAvg,
    fmtRate: fmtRate,
    badge: badge,
    tile: tile,
    hittingSection: hittingSection,
    pitchingSection: pitchingSection,
    showHitting: showHitting,
    showPitching: showPitching,
    roleOf: roleOf,
    stopsOf: stopsOf,
    groupSeasons: groupSeasons,
    bestGroup: bestGroup,
    seasonSection: seasonSection,
    positionLabel: positionLabel,
    normalizePerson: normalizePerson,
    sideSums: sideSums,
    primary: primary,
    dedupe: dedupe,
    leagueSplits: leagueSplits,
  };
});
