/*
 * Career Wrapped cards. Each league block is built from its own total.
 */
(function (factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CareerWrapped = api;
})(function () {
  var S = (typeof window !== "undefined" && window.CareerStats)
    ? window.CareerStats
    : require("./wrapped-stats.js");
  var MARK = S.MARK;
  var LEVELS = S.LEVELS;
  var comma = S.comma;
  var fmtAvg = S.fmtAvg;
  var fmtRate = S.fmtRate;
  var formatIp = S.formatIp;
  var badge = S.badge;
  var tile = S.tile;
  var hittingSection = S.hittingSection;
  var pitchingSection = S.pitchingSection;
  var showHitting = S.showHitting;
  var showPitching = S.showPitching;
  var seasonSection = S.seasonSection;
  var positionLabel = S.positionLabel;
  var slugify = S.slugify;
  var normalizePerson = S.normalizePerson;
  var sideSums = S.sideSums;
  var roleOf = S.roleOf;
  var stopsOf = S.stopsOf;
  var groupSeasons = S.groupSeasons;
  var bestGroup = S.bestGroup;
  var primary = S.primary;
  var sumHitting = S.sumHitting;
  var sumPitching = S.sumPitching;
  var dedupe = S.dedupe;
  var leagueSplits = S.leagueSplits;

  function archetype(model) {
    var role = model.role;
    var hit = primary(model.hitting, "hitting");
    var pit = primary(model.pitching, "pitching");
    if (role === "two-way") {
      return { title: "The Double Shift", line: "One day the ball leaves the bat, the next day it leaves the hand. The clubhouse sets out two jobs for one name." };
    }
    if (role === "catcher" && !model.hasMlb) {
      return { title: "The Bus League Backstop", line: "Every inning of this story started in a crouch, on the minor league side of the map." };
    }
    if (role === "catcher") {
      return { title: "The Iron Mask", line: "The pitches, the trips, the years. A catcher's card is a long conversation with the dirt." };
    }
    if (role === "pitcher" && pit) {
      var total = pit.total;
      if (total.saves >= 20) return { title: "The Ninth-Inning Doorman", line: "The night shift has a regular. The last outs of the night know the name." };
      if (total.outs >= 150 && total.k9 >= 10 && total.era != null && total.era <= 3.5) {
        return { title: "The Swing-and-Miss Machine", line: "Hitters bring a plan. The plan meets a swing, and then it meets nothing." };
      }
      if (total.outs >= 150 && total.era != null && total.era >= 5.5) {
        return { title: "The Full-Count Collector", line: "Hitters get a long look. The baseball still finds a glove, just not in a hurry." };
      }
      if (!model.hasMlb) return { title: "The Bus League Arm", line: "The innings piled up where the lights are lower and the bus leaves after the game." };
      if (!model.hasMilb) return { title: "The Big League Arm", line: "The first stop on this card is the big leagues, and the baseball has been there since." };
      return { title: "The Innings Eater", line: "Give this arm the ball and a lead, and the inning has a way of continuing." };
    }
    if (hit) {
      var bat = hit.total;
      var onlyMilb = !model.hasMlb;
      if (onlyMilb && bat.ops != null && bat.ops >= 0.85 && bat.plateAppearances >= 100) {
        return { title: "The Poster Prospect", line: "The minors kept the scoreboard busy. The next stop is the only line still blank." };
      }
      if (onlyMilb) return { title: "The Bus League Bat", line: "A professional bat with the towns still on it. The story is the climb, not a big league line." };
      if (bat.plateAppearances >= 300 && bat.homeRuns >= 30 && bat.avg != null && bat.avg < 0.25) {
        return { title: "The Launch Angle", line: "The baseball leaves in a hurry. The strike zone gets a shorter visit." };
      }
      if (bat.plateAppearances >= 300 && bat.avg != null && bat.avg >= 0.3 && bat.homeRuns < 15) {
        return { title: "The Line-Drive Librarian", line: "A hit collector. The bleachers can wait their turn." };
      }
      if (bat.plateAppearances >= 200 && bat.stolenBases >= 25 && bat.homeRuns < 12) {
        return { title: "The Basepath Comet", line: "The bases are a suggestion, and the throw is usually late to the meeting." };
      }
      if (!model.hasMilb && bat.plateAppearances >= 100) {
        return { title: "The Skip-the-Bus Arrival", line: "The first stop on the card is the big leagues. The bus league never got this bat." };
      }
      var mlbPa = model.hitting.mlb ? model.hitting.mlb.plateAppearances : 0;
      var milbPa = model.hitting.milb ? model.hitting.milb.plateAppearances : 0;
      if (mlbPa < 80 && milbPa >= 80) {
        return { title: "The Cup of Coffee", line: "A short look in the big leagues, with a longer story already written underneath." };
      }
    }
    return { title: "The Everyday Bat", line: "Show up, take the reps, and let the seasons stack into a career." };
  }

  function milestoneLines(model) {
    var lines = [];
    var years = model.stops.map(function (stop) { return stop.season; }).sort();
    var mlbYears = model.stops.filter(function (stop) { return stop.sportId === 1; }).map(function (stop) { return stop.season; }).sort();
    if (years.length && mlbYears.length && years[0] === mlbYears[0]) lines.push("First Big League season: " + mlbYears[0]);
    else {
      if (years.length) lines.push("First pro season: " + years[0]);
      if (mlbYears.length) lines.push("First Big League season: " + mlbYears[0]);
    }
    function bestStat(groups, read) {
      var best = null;
      Object.keys(groups).forEach(function (key) {
        var group = groups[key];
        var value = read(group);
        if (value == null) return;
        if (!best || value > best.value) best = { value: value, group: group };
      });
      return best;
    }
    var power = bestStat(model.hitGroups, function (group) {
      return group.sum && group.sum.homeRuns >= 20 ? group.sum.homeRuns : null;
    });
    if (power) lines.push(power.value + " home runs in " + power.group.season + " (" + (power.group.league === "MLB" ? "Big League" : power.group.level) + ")");
    var steals = bestStat(model.hitGroups, function (group) {
      return group.sum && group.sum.stolenBases >= 20 ? group.sum.stolenBases : null;
    });
    if (steals) lines.push(steals.value + " stolen bases in " + steals.group.season + " (" + (steals.group.league === "MLB" ? "Big League" : steals.group.level) + ")");
    var punchouts = bestStat(model.pitGroups, function (group) {
      return group.sum && group.sum.strikeOuts >= 100 ? group.sum.strikeOuts : null;
    });
    if (punchouts) lines.push(punchouts.value + " strikeouts in " + punchouts.group.season + " (" + (punchouts.group.league === "MLB" ? "Big League" : punchouts.group.level) + ")");
    return lines.slice(0, 5);
  }

  function orgsOf(stops) {
    var mlb = [];
    var other = [];
    stops.forEach(function (stop) {
      var list = stop.sportId === 1 ? mlb : other;
      if (stop.team && list.indexOf(stop.team) < 0) list.push(stop.team);
    });
    return mlb.length ? mlb : other;
  }

  function yearSpan(stops) {
    if (!stops.length) return "";
    var years = stops.map(function (stop) { return stop.season; }).sort();
    return years[0] === years[years.length - 1] ? years[0] : years[0] + "–" + years[years.length - 1];
  }

  function formatDebut(iso) {
    if (!iso) return "";
    var parts = String(iso).split("-");
    if (parts.length < 3) return String(iso);
    var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var month = months[parseInt(parts[1], 10) - 1];
    if (!month) return String(iso);
    return month + " " + parseInt(parts[2], 10) + ", " + parts[0];
  }

  function card(key, extra) {
    var base = { key: key, kicker: "", title: "", hero: null, heroLabel: null, lines: [], tags: [], sections: [], tiles: [], steps: [], more: 0, ladder: [], milestones: [], teammates: [], teammateNote: "", pageHref: "", mark: MARK };
    Object.keys(extra || {}).forEach(function (keyName) { base[keyName] = extra[keyName]; });
    return base;
  }

  function careerCards(model) {
    var cards = [];
    ["hitting", "pitching"].forEach(function (kind) {
      var side = model[kind];
      var sections = [kind === "hitting" ? "mlb" : "mlb", "milb"].map(function (leagueKey) {
        var total = side[leagueKey];
        var league = leagueKey === "mlb" ? "MLB" : "MiLB";
        var show = kind === "hitting" ? showHitting(total, model.role) : showPitching(total, model.role);
        if (!show) return null;
        return kind === "hitting" ? hittingSection(total, league) : pitchingSection(total, league);
      }).filter(Boolean);
      if (!sections.length) return;
      var single = sections.length === 1;
      var title = kind === "hitting" ? (model.role === "catcher" ? "Behind the plate" : "At the plate") : "On the mound";
      cards.push(card("career-" + kind, {
        kicker: "THE CAREER LINE",
        title: title,
        hero: single ? sections[0].hero : null,
        heroLabel: single ? sections[0].heroLabel : null,
        lines: single ? [sections[0].line] : [],
        sections: sections.map(function (section) {
          if (!single) return section;
          return {
            league: section.league, kind: section.kind, badge: section.badge, heading: "",
            hero: null, heroLabel: null, line: "", tiles: section.tiles, totals: section.totals,
          };
        }),
      }));
    });
    return cards;
  }

  function pathCard(model) {
    var service = model.service;
    var lines = [];
    if (service) {
      if (service.days === 0) lines.push("Yet to accrue a Big League day.");
      lines.push(service.status + ".");
      if (service.superTwo) lines.push("Super Two track.");
      if (service.missing) lines.push("Earlier seasons in this log are still incomplete.");
      if (service.team) lines.push(service.team);
    } else lines.push("No Big League service time in this site's log.");
    if (model.person.debut) lines.push("MLB debut " + formatDebut(model.person.debut) + ".");
    var reached = {};
    model.stops.forEach(function (stop) { reached[stop.sportId] = true; });
    if (!lines.length && !model.stops.length) return null;
    return card("path", {
      kicker: "SERVICE TIME",
      title: service ? "The clock" : "The climb",
      hero: service && service.days > 0 ? service.label : null,
      heroLabel: service && service.days > 0 ? "Big League service time" : null,
      lines: lines,
      ladder: LEVELS.map(function (level) { return { label: level.short, on: !!reached[level.id] }; }),
      pageHref: service && service.hasPage && model.person.id ? "p/" + model.person.id + "-" + slugify(model.person.name) + ".html" : "",
    });
  }

  function journeyCard(model) {
    if (!model.stops.length) return null;
    var shown = model.stops.slice(0, 10);
    return card("journey", {
      kicker: "WHERE YOU PLAYED",
      title: "The stops",
      lines: [model.stops.length + " stops · " + Object.keys(model.stops.reduce(function (acc, stop) { acc[stop.sportId] = 1; return acc; }, {})).length + " levels"],
      steps: shown,
      more: Math.max(0, model.stops.length - shown.length),
    });
  }

  function grindCard(model) {
    if (!model.stops.length) return null;
    var years = {};
    var clubs = {};
    var levels = {};
    model.stops.forEach(function (stop) {
      years[stop.season] = 1;
      clubs[stop.team] = 1;
      levels[stop.sportId] = 1;
    });
    var seasonCount = Object.keys(years).length;
    var tiles = [];
    function pushGames(label, total) {
      if (total && total.gamesPlayed) tiles.push(tile(label, comma(total.gamesPlayed)));
    }
    if (model.role === "two-way") {
      pushGames("MLB hit", model.hitting.mlb);
      pushGames("MiLB hit", model.hitting.milb);
      pushGames("MLB pitched", model.pitching.mlb);
      pushGames("MiLB pitched", model.pitching.milb);
    } else if (model.role === "pitcher") {
      pushGames("MLB games", model.pitching.mlb);
      pushGames("MiLB games", model.pitching.milb);
    } else {
      pushGames("MLB games", model.hitting.mlb);
      pushGames("MiLB games", model.hitting.milb);
    }
    tiles.push(tile("Clubs", String(Object.keys(clubs).length)));
    tiles.push(tile("Levels", String(Object.keys(levels).length)));
    return card("grind", {
      kicker: "THE GRIND",
      title: String(seasonCount),
      hero: String(seasonCount),
      heroLabel: seasonCount === 1 ? "pro season" : "pro seasons",
      tiles: tiles,
    });
  }

  function peakCards(model) {
    var cards = [];
    [["hitting", "Best at the plate"], ["pitching", "Best on the mound"]].forEach(function (pair) {
      var kind = pair[0];
      var sections = ["MLB", "MiLB"].map(function (league) {
        return seasonSection(model.peaks[kind][league], kind);
      }).filter(Boolean);
      if (!sections.length) return;
      cards.push(card("peak-" + kind, { kicker: "PEAK SEASON", title: pair[1], sections: sections }));
    });
    return cards;
  }

  function funCard(model) {
    var lines = model.milestones || [];
    var mates = model.teammates || [];
    if (!lines.length && !mates.length) return null;
    return card("milestones", {
      kicker: mates.length ? "LOCKER ROOM" : "MILESTONES",
      title: mates.length ? "Along the way" : "Career markers",
      milestones: lines,
      teammates: mates,
      teammateNote: model.teammateNote || "",
    });
  }

  function snapshotCard(model) {
    var sections = [];
    ["hitting", "pitching"].forEach(function (kind) {
      ["mlb", "milb"].forEach(function (leagueKey) {
        var total = model[kind][leagueKey];
        var league = leagueKey === "mlb" ? "MLB" : "MiLB";
        var show = kind === "hitting" ? showHitting(total, model.role) : showPitching(total, model.role);
        if (!show) return;
        var full = kind === "hitting" ? hittingSection(total, league) : pitchingSection(total, league);
        var tiles = kind === "hitting"
          ? [tile("HR", comma(total.homeRuns)), tile("AVG", fmtAvg(total.avg)), tile("OPS", fmtAvg(total.ops)), tile("RBI", comma(total.rbi))]
          : [tile("K", comma(total.strikeOuts)), tile("ERA", fmtRate(total.era)), tile("IP", formatIp(total.outs)), tile("W-L", total.wins + "-" + total.losses)];
        sections.push({
          league: league, kind: kind, badge: badge(league), heading: full.heading,
          hero: null, heroLabel: null, line: "", tiles: tiles, totals: total,
        });
      });
    });
    if (!sections.length) return null;
    return card("snapshot", {
      kicker: "CAREER WRAPPED",
      title: model.person.name,
      lines: [positionLabel(model.person, model.role), yearSpan(model.stops)].filter(Boolean),
      sections: sections,
    });
  }

  function makeModel(input) {
    input = input || {};
    var service = input.service || null;
    var person = normalizePerson(input.person, service);
    if (service && service.position && !person.positionAbbrev) person.positionAbbrev = service.position;
    var hitting = input.hitting || sideSums(input.mlbStats, input.milbStats, "hitting", sumHitting);
    var pitching = input.pitching || sideSums(input.mlbStats, input.milbStats, "pitching", sumPitching);
    if (!input.hitting) hitting = { mlb: hitting.mlb, milb: hitting.milb };
    function collect(groupName) {
      return dedupe([]
        .concat(leagueSplits(input.mlbStats, groupName, "MLB"), leagueSplits(input.mlbStats, groupName, "MiLB"))
        .concat(leagueSplits(input.milbStats, groupName, "MLB"), leagueSplits(input.milbStats, groupName, "MiLB")));
    }
    var hitSplits = collect("hitting");
    var pitSplits = collect("pitching");
    var role = roleOf(person, hitting, pitching);
    var stops = stopsOf(hitSplits.concat(pitSplits));
    var hitGroups = groupSeasons(hitSplits, "hitting");
    var pitGroups = groupSeasons(pitSplits, "pitching");
    var model = {
      person: person,
      service: service,
      role: role,
      hitting: hitting,
      pitching: pitching,
      stops: stops,
      hasMlb: stops.some(function (stop) { return stop.sportId === 1; }),
      hasMilb: stops.some(function (stop) { return stop.sportId !== 1; }),
      hitGroups: hitGroups,
      pitGroups: pitGroups,
      peaks: {
        hitting: { MLB: bestGroup(hitGroups, "hitting", "MLB"), MiLB: bestGroup(hitGroups, "hitting", "MiLB") },
        pitching: { MLB: bestGroup(pitGroups, "pitching", "MLB"), MiLB: bestGroup(pitGroups, "pitching", "MiLB") },
      },
      teammates: (input.teammates && input.teammates.people) || [],
      teammateNote: (input.teammates && input.teammates.note) || "",
    };
    model.hasPro = ["mlb", "milb"].some(function (leagueKey) {
      return showHitting(hitting[leagueKey], role) || showPitching(pitching[leagueKey], role);
    });
    model.milestones = milestoneLines(model);
    model.archetype = archetype(model);
    model.orgs = orgsOf(stops);
    model.span = yearSpan(stops);
    return model;
  }

  function buildCards(model) {
    if (!model || !model.hasPro) return [];
    var cards = [card("cover", {
      kicker: "CAREER WRAPPED",
      title: model.person.name,
      lines: [
        positionLabel(model.person, model.role),
        model.span,
        [model.person.bats ? "Bats " + model.person.bats.toLowerCase() : "", model.person.throws ? "throws " + model.person.throws.toLowerCase() : ""].filter(Boolean).join(", "),
      ].filter(Boolean),
      tags: model.orgs.slice(0, 6),
    })];
    careerCards(model).forEach(function (item) { cards.push(item); });
    [pathCard, journeyCard, grindCard].forEach(function (build) {
      var item = build(model);
      if (item) cards.push(item);
    });
    peakCards(model).forEach(function (item) { cards.push(item); });
    var fun = funCard(model);
    if (fun) cards.push(fun);
    cards.push(card("roast", {
      kicker: "THE SCOUTING REPORT",
      title: model.archetype.title,
      lines: [model.archetype.line],
    }));
    var snap = snapshotCard(model);
    if (snap) cards.push(snap);
    return cards;
  }

  function buildStory(input) {
    var model = makeModel(input || {});
    return { model: model, cards: buildCards(model) };
  }

  function rosterTarget(model) {
    if (!model || !model.peaks) return null;
    var order = [model.peaks.hitting.MLB, model.peaks.pitching.MLB, model.peaks.hitting.MiLB, model.peaks.pitching.MiLB];
    for (var i = 0; i < order.length; i++) {
      if (order[i] && order[i].teamId) return order[i];
    }
    return null;
  }

  function teammatesFromRoster(payload, selfId) {
    var people = [];
    ((payload && payload.roster) || []).forEach(function (row) {
      var person = row.person || {};
      if (!person.fullName || person.id === selfId) return;
      var pos = (row.position && row.position.abbreviation) || "";
      people.push({ name: person.fullName, position: pos, pitcher: pos === "P" });
    });
    var picked = people.filter(function (person) { return !person.pitcher; }).slice(0, 3)
      .concat(people.filter(function (person) { return person.pitcher; }).slice(0, 2))
      .slice(0, 4);
    if (picked.length < 3) picked = people.slice(0, 4);
    return picked.map(function (person) { return { name: person.name, position: person.position }; });
  }

  return {
    MARK: S.MARK,
    LEVELS: S.LEVELS,
    DEMOS: S.DEMOS,
    THEMES: S.THEMES,
    outsOf: S.outsOf,
    formatIp: S.formatIp,
    keepSplit: S.keepSplit,
    sumHitting: S.sumHitting,
    sumPitching: S.sumPitching,
    serviceView: S.serviceView,
    decodeIndex: S.decodeIndex,
    serviceFor: S.serviceFor,
    localHits: S.localHits,
    mergeHits: S.mergeHits,
    playerIdFromSearch: S.playerIdFromSearch,
    shareUrl: S.shareUrl,
    slugify: S.slugify,
    buildStory: buildStory,
    rosterTarget: rosterTarget,
    teammatesFromRoster: teammatesFromRoster,
    archetype: archetype,
  };
});
