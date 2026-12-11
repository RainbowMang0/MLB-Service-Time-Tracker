/**
 * Career Wrapped keeps Big League and Minor League totals apart,
 * and builds a card for each kind of player the page can open.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const W = require("../docs/wrapped-story.js");

const ROOT = path.join(__dirname, "..");

function split(season, sport, teamId, team, stat) {
  return {
    season: String(season),
    sport: { id: sport, abbreviation: sport === 1 ? "MLB" : "MiLB" },
    team: teamId ? { id: teamId, name: team } : {},
    stat: stat,
    gameType: "R",
  };
}

function payload(groups) {
  return {
    stats: groups.map(function (group) {
      return { group: { displayName: group[0] }, splits: group[1] };
    }),
  };
}

function hit(over) {
  return Object.assign({
    gamesPlayed: 100, plateAppearances: 400, atBats: 340, hits: 90,
    homeRuns: 10, rbi: 40, stolenBases: 4, baseOnBalls: 40,
    hitByPitch: 2, sacFlies: 2, totalBases: 150, strikeOuts: 80,
  }, over || {});
}

function pit(over) {
  return Object.assign({
    gamesPlayed: 25, gamesStarted: 25, wins: 10, losses: 6, saves: 0,
    strikeOuts: 140, earnedRuns: 40, hits: 90, baseOnBalls: 30,
    inningsPitched: "140.0",
  }, over || {});
}

function storyFor(opts) {
  return W.buildStory({
    person: opts.person,
    mlbStats: opts.mlb || payload([]),
    milbStats: opts.milb || payload([]),
    service: opts.service || null,
    teammates: opts.teammates || null,
  });
}

function section(card, league) {
  return (card.sections || []).find(function (item) { return item.league === league; });
}

function cardBy(cards, key) {
  return cards.find(function (card) { return card.key === key; });
}

test("innings notation adds baseball thirds, not decimal tenths", function () {
  assert.equal(W.outsOf("10.1") + W.outsOf("5.2"), 48);
  assert.equal(W.formatIp(48), "16.0");
  assert.equal(W.formatIp(W.outsOf("187.2")), "187.2");
});

test("season totals and the minors aggregate row are not added in", function () {
  const built = storyFor({
    person: { id: 1, fullName: "Ada Hitter", primaryPosition: { abbreviation: "RF", name: "Outfielder" } },
    mlb: payload([["hitting", [
      split(2024, 1, 147, "Yankees", hit({ homeRuns: 40, plateAppearances: 600, atBats: 500, hits: 150, totalBases: 300 })),
      split(2024, 1, null, "", hit({ homeRuns: 99, plateAppearances: 600 })),
    ]]]),
    milb: payload([["hitting", [
      split(2016, 11, 531, "Scranton", hit({ homeRuns: 15, plateAppearances: 400 })),
      split(2016, 21, 9, "Minors", hit({ homeRuns: 80, plateAppearances: 400 })),
    ]]]),
  });
  const career = cardBy(built.cards, "career-hitting");
  assert.equal(section(career, "MLB").totals.homeRuns, 40);
  assert.equal(section(career, "MiLB").totals.homeRuns, 15);
  assert.equal(section(career, "MLB").badge, "BIG LEAGUE");
  assert.equal(section(career, "MiLB").badge, "MINOR LEAGUE");
  built.cards.forEach(function (card) {
    (card.sections || []).forEach(function (item) {
      if (item.totals && item.totals.homeRuns != null) {
        assert.notEqual(item.totals.homeRuns, 55);
        assert.notEqual(item.totals.homeRuns, 40 + 99);
      }
    });
  });
});

test("a minor-league-only player has no Big League block and no empty zero tile", function () {
  const built = storyFor({
    person: { id: 2, fullName: "Bus Bat", primaryPosition: { abbreviation: "SS", name: "Shortstop" } },
    milb: payload([["hitting", [split(2025, 14, 10, "Fresno", hit())]]]),
  });
  const career = cardBy(built.cards, "career-hitting");
  assert.equal(section(career, "MiLB").badge, "MINOR LEAGUE");
  assert.equal(section(career, "MLB"), undefined);
  assert.equal(cardBy(built.cards, "career-pitching"), undefined);
  const grind = cardBy(built.cards, "grind");
  assert.ok(grind.tiles.some(function (tile) { return tile.label === "MiLB games"; }));
  assert.equal(grind.tiles.some(function (tile) { return tile.label.indexOf("MLB") === 0; }), false);
  assert.equal(built.model.archetype.title, "The Bus League Bat");
});

test("a big-league-only player has no Minor League block", function () {
  const built = storyFor({
    person: { id: 3, fullName: "Only Majors", primaryPosition: { abbreviation: "DH", name: "Designated Hitter" }, mlbDebutDate: "2024-03-28" },
    mlb: payload([["hitting", [split(2024, 1, 119, "Dodgers", hit({ plateAppearances: 500, atBats: 430, hits: 140, homeRuns: 28, totalBases: 260 }))]]]),
  });
  const career = cardBy(built.cards, "career-hitting");
  assert.ok(section(career, "MLB"));
  assert.equal(section(career, "MiLB"), undefined);
  const snap = cardBy(built.cards, "snapshot");
  assert.equal(section(snap, "MiLB"), undefined);
  assert.match(career.lines.join(" "), /\/ .+ \//);
});

test("hitters and catchers get the batting line, pitchers the pitching line", function () {
  const catcher = storyFor({
    person: { id: 5, fullName: "Backstop", primaryPosition: { abbreviation: "C", name: "Catcher" } },
    mlb: payload([["hitting", [split(2024, 1, 110, "Orioles", hit({ homeRuns: 20 }))]]]),
    milb: payload([["hitting", [split(2021, 12, 8, "Bowie", hit({ homeRuns: 12 }))]]]),
  });
  assert.equal(catcher.model.role, "catcher");
  const hitting = cardBy(catcher.cards, "career-hitting");
  assert.equal(hitting.title, "Behind the plate");
  ["G", "PA", "H", "HR", "RBI", "SB"].forEach(function (label) {
    assert.ok(section(hitting, "MLB").tiles.some(function (tile) { return tile.label === label; }), label);
  });
  assert.match(section(hitting, "MLB").line, /AB/);

  const pitcher = storyFor({
    person: { id: 6, fullName: "Ace", primaryPosition: { abbreviation: "P", name: "Pitcher" } },
    mlb: payload([
      ["pitching", [split(2025, 1, 134, "Pirates", pit({ strikeOuts: 200, inningsPitched: "180.1", saves: 0 }))]],
      ["hitting", [split(2025, 1, 134, "Pirates", { gamesPlayed: 4, plateAppearances: 6, atBats: 5, hits: 1 })]],
    ]),
    milb: payload([["pitching", [split(2024, 11, 20, "Indy", pit({ inningsPitched: "30.0", strikeOuts: 40, gamesPlayed: 6, gamesStarted: 6 }))]]]),
  });
  assert.equal(pitcher.model.role, "pitcher");
  assert.equal(cardBy(pitcher.cards, "career-hitting"), undefined);
  const mound = cardBy(pitcher.cards, "career-pitching");
  ["G", "GS", "IP", "W-L", "SV", "K"].forEach(function (label) {
    assert.ok(section(mound, "MLB").tiles.some(function (tile) { return tile.label === label; }), label);
  });
  assert.match(section(mound, "MLB").line, /ERA/);
  assert.match(section(mound, "MLB").line, /WHIP/);
  assert.equal(section(mound, "MLB").totals.strikeOuts, 200);
  assert.equal(section(mound, "MiLB").totals.strikeOuts, 40);
});

test("a two-way player gets hitting and pitching, still split by league", function () {
  const built = storyFor({
    person: { id: 4, fullName: "Sho Two", primaryPosition: { abbreviation: "TWP", name: "Two-Way Player" } },
    mlb: payload([
      ["hitting", [split(2024, 1, 119, "Dodgers", hit({ homeRuns: 50, plateAppearances: 600 }))]],
      ["pitching", [split(2024, 1, 119, "Dodgers", pit({ strikeOuts: 120 }))]],
    ]),
    milb: payload([["hitting", [split(2018, 11, 3, "Salt Lake", hit({ homeRuns: 8, plateAppearances: 200 }))]]]),
  });
  assert.equal(built.model.role, "two-way");
  assert.equal(built.model.archetype.title, "The Double Shift");
  assert.equal(section(cardBy(built.cards, "career-hitting"), "MLB").totals.homeRuns, 50);
  assert.equal(section(cardBy(built.cards, "career-hitting"), "MiLB").totals.homeRuns, 8);
  assert.equal(section(cardBy(built.cards, "career-pitching"), "MLB").totals.strikeOuts, 120);
  assert.equal(section(cardBy(built.cards, "career-pitching"), "MiLB"), undefined);
  const grindLabels = cardBy(built.cards, "grind").tiles.map(function (tile) { return tile.label; });
  assert.ok(grindLabels.indexOf("MLB hit") >= 0);
  assert.ok(grindLabels.indexOf("MiLB hit") >= 0);
  assert.ok(grindLabels.indexOf("MLB pitched") >= 0);
  assert.equal(grindLabels.indexOf("MiLB pitched"), -1);
});

test("missing counting fields do not throw and do not invent a second league", function () {
  const built = storyFor({
    person: { id: 8, fullName: "Sparse", primaryPosition: { abbreviation: "LF", name: "Outfielder" } },
    mlb: payload([["hitting", [split(2020, 1, 1, "Club", { gamesPlayed: 12, plateAppearances: 30, atBats: 28 })]]]),
  });
  const mlb = section(cardBy(built.cards, "career-hitting"), "MLB");
  assert.equal(mlb.totals.homeRuns, 0);
  assert.equal(mlb.totals.rbi, 0);
  assert.equal(section(cardBy(built.cards, "career-hitting"), "MiLB"), undefined);
  assert.equal(W.sumHitting([]), null);
  assert.equal(W.sumPitching([split(2020, 1, 1, "Club", {})]), null);
});

test("a player with no pro totals gets no cards", function () {
  const built = storyFor({ person: { id: 9, fullName: "Nobody" } });
  assert.equal(built.model.hasPro, false);
  assert.deepEqual(built.cards, []);
});

test("service time uses the rules passed in, and the path card keeps the leagues apart", function () {
  const rules = { full_year_days: 100, free_agency_years: 6, arbitration_years: 3 };
  const view = W.serviceView({ id: 1, days: 250, superTwo: true, missing: 0, hasPage: true, team: "Yankees" }, rules);
  assert.equal(view.label, "2.050");
  assert.equal(view.status, "Arbitration eligible");
  assert.equal(view.superTwo, true);
  const freeAgent = W.serviceView({ days: 600, superTwo: false, missing: 0 }, rules);
  assert.equal(freeAgent.label, "6.000");
  assert.equal(freeAgent.status, "Free agency eligible");
  const built = storyFor({
    person: { id: 1, fullName: "Ada Hitter", primaryPosition: { abbreviation: "RF", name: "Outfielder" }, mlbDebutDate: "2016-08-13" },
    mlb: payload([["hitting", [split(2024, 1, 147, "Yankees", hit())]]]),
    service: view,
  });
  const path = cardBy(built.cards, "path");
  assert.equal(path.hero, "2.050");
  assert.match(path.lines.join(" "), /Arbitration eligible/);
  assert.match(path.lines.join(" "), /Super Two/);
  assert.match(path.lines.join(" "), /August 13, 2016/);
  assert.equal(path.pageHref, "p/1-ada-hitter.html");
  assert.ok(path.ladder.some(function (step) { return step.label === "MLB" && step.on; }));
  assert.ok(path.ladder.some(function (step) { return step.label === "AAA" && !step.on; }));
});

test("archetypes stay light and come from one league's line", function () {
  const power = storyFor({
    person: { id: 11, fullName: "Launch", primaryPosition: { abbreviation: "RF", name: "Outfielder" } },
    mlb: payload([["hitting", [split(2024, 1, 1, "Club", hit({
      plateAppearances: 600, atBats: 520, hits: 110, homeRuns: 45, totalBases: 280, baseOnBalls: 70,
    }))]]]),
  });
  assert.equal(power.model.archetype.title, "The Launch Angle");
  const insults = ["terrible", "awful", "bust", "washed", "sucks", "pathetic"];
  [power, storyFor({
    person: { id: 12, fullName: "Pen", primaryPosition: { abbreviation: "P", name: "Pitcher" } },
    mlb: payload([["pitching", [split(2024, 1, 1, "Club", pit({ saves: 30, gamesStarted: 0, gamesPlayed: 60, inningsPitched: "60.0", strikeOuts: 80, earnedRuns: 20 }))]]]),
  })].forEach(function (built) {
    const line = (built.model.archetype.title + " " + built.model.archetype.line).toLowerCase();
    insults.forEach(function (word) { assert.equal(line.indexOf(word), -1, word); });
    assert.equal(/\bshould\b/.test(line), false);
  });
});

test("every card carries the site mark and a share link round-trips the id", function () {
  const built = storyFor({
    person: { id: 20, fullName: "Mark Me", primaryPosition: { abbreviation: "CF", name: "Outfielder" } },
    mlb: payload([["hitting", [split(2023, 1, 2, "Mets", hit())]]]),
    teammates: { people: [{ name: "Teammate", position: "SS" }], note: "2023 · Mets" },
  });
  assert.ok(built.cards.length >= 8);
  built.cards.forEach(function (card) { assert.equal(card.mark, "bigleagueservicetime.com"); });
  assert.equal(W.shareUrl("https://bigleagueservicetime.com", "/wrapped.html", 592450), "https://bigleagueservicetime.com/wrapped.html?player=592450");
  assert.equal(W.playerIdFromSearch("?player=592450"), 592450);
  assert.equal(W.playerIdFromSearch(""), null);
  const mates = W.teammatesFromRoster({
    roster: [
      { person: { id: 20, fullName: "Mark Me" }, position: { abbreviation: "CF" } },
      { person: { id: 2, fullName: "A Bat" }, position: { abbreviation: "SS" } },
      { person: { id: 3, fullName: "A Arm" }, position: { abbreviation: "P" } },
    ],
  }, 20);
  assert.deepEqual(mates.map(function (mate) { return mate.name; }), ["A Bat", "A Arm"]);
});

test("local search matches the log and does not duplicate a remote hit", function () {
  const decoded = W.decodeIndex({
    fields: ["id", "name", "team", "position", "days", "on_40_man", "missing_seasons", "super_two", "has_page", "birth_year"],
    teams: ["Yankees"],
    positions: ["RF"],
    rules: { full_year_days: 100, free_agency_years: 6, arbitration_years: 3 },
    players: [[7, "Ada Hitter", 0, 0, 250, 1, 0, 1, 1, 1998]],
  });
  assert.equal(W.localHits("ad", decoded, 8)[0].name, "Ada Hitter");
  assert.equal(W.localHits("z", decoded, 8).length, 0);
  const merged = W.mergeHits(W.localHits("ada", decoded, 8), [
    { id: 7, fullName: "Ada Hitter", isPlayer: true },
    { id: 8, fullName: "Ada Other", primaryPosition: { abbreviation: "P" }, mlbDebutDate: "2020-04-01" },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].source, "log");
  assert.equal(merged[1].id, 8);
  assert.equal(W.serviceFor(decoded, 7).label, "2.050");
});

test("the page intro is one sentence, demos match, and the nav points here", function () {
  const html = fs.readFileSync(path.join(ROOT, "docs/wrapped.html"), "utf8");
  const intro = html.split('id="intro">')[1].split("</p>")[0];
  assert.equal(intro.endsWith("."), true);
  assert.equal(intro.split(".").length, 2);
  assert.equal(/last updated/i.test(html), false);
  W.DEMOS.forEach(function (demo) {
    assert.ok(html.indexOf('data-player="' + demo.id + '"') >= 0, demo.name);
    assert.ok(html.indexOf(demo.note) >= 0, demo.note);
  });
  assert.ok(html.indexOf(">Save Card<") >= 0);
  assert.ok(html.indexOf('aria-label="Copy share link"') >= 0);
  assert.ok(html.indexOf("bigleagueservicetime.com") >= 0);
  const home = fs.readFileSync(path.join(ROOT, "docs/index.html"), "utf8");
  assert.ok(home.indexOf('href="wrapped.html">Career Wrapped') >= 0);
  assert.ok(home.indexOf('href="/wrapped.html">Career Wrapped') >= 0);
  const sitemap = fs.readFileSync(path.join(ROOT, "docs/sitemap-core.xml"), "utf8");
  assert.ok(sitemap.indexOf("/wrapped.html</loc>") >= 0);
  ["wrapped.html", "wrapped.js", "wrapped.css", "wrapped-story.js", "wrapped-stats.js"].forEach(function (name) {
    const text = fs.readFileSync(path.join(ROOT, "docs", name), "utf8").toLowerCase();
    assert.equal(/baseball[-\s]?reference|fangraphs|spotrac|mlb trade rumors|\bmlbtr\b|cot's/.test(text), false, name);
  });
});
