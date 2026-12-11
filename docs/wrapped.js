/*
 * Career Wrapped screen: search, story deck, share link, and PNG download.
 * Stats come from the public stats feed. Service time comes from this site's log.
 */
(function () {
  var W = window.CareerWrapped;
  var Poster = window.CareerPoster;
  var API = "https://statsapi.mlb.com/api/v1";
  var BADGES = [
    ["ARI", "#A71930"], ["ATL", "#13274F"], ["ATH", "#003831"], ["BAL", "#DF4601"],
    ["BOS", "#BD3039"], ["CHC", "#0E3386"], ["CWS", "#27251F"], ["CIN", "#C6011F"],
    ["CLE", "#00385D"], ["COL", "#33006F"], ["DET", "#0C2340"], ["HOU", "#002D62"],
    ["KC", "#004687"], ["LAA", "#BA0021"], ["LAD", "#005A9C"], ["MIA", "#00A3E0"],
    ["MIL", "#12284B"], ["MIN", "#002B5C"], ["NYM", "#002D72"], ["NYY", "#0C2340"],
    ["PHI", "#E81828"], ["PIT", "#27251F"], ["SD", "#2F241D"], ["SF", "#FD5A1E"],
    ["SEA", "#0C2C56"], ["STL", "#C41E3A"], ["TB", "#092C5C"], ["TEX", "#003278"],
    ["TOR", "#134A8E"], ["WSH", "#AB0003"],
  ];

  var indexPromise = null;
  var decoded = null;
  var tokenN = 0;
  var cards = [];
  var idx = 0;
  var story = null;
  var swiped = false;

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null && text !== "") node.textContent = text;
    return node;
  }

  function fetchJson(url) {
    return fetch(url).then(function (res) {
      if (res.status === 404) {
        var missing = new Error("missing");
        missing.code = 404;
        throw missing;
      }
      if (!res.ok) throw new Error("http");
      return res.json();
    });
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) { settled = true; resolve(null); }
      }, ms);
      Promise.resolve(promise).then(function (value) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      }, function () {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      });
    });
  }

  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetchJson("data/index.json").then(function (payload) {
        decoded = W.decodeIndex(payload);
        return payload;
      });
    }
    return indexPromise;
  }

  function setProgress(pct, msg) {
    var load = $("load");
    load.hidden = false;
    $("bar").style.width = Math.max(0, Math.min(100, pct)) + "%";
    $("load-msg").textContent = msg || "";
  }

  function hideProgress() {
    $("load").hidden = true;
    $("bar").style.width = "0";
    $("load-msg").textContent = "";
  }

  function toast(text) {
    var node = $("toast");
    node.textContent = text;
    node.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { node.classList.remove("show"); }, 2400);
  }

  function tiles(list) {
    var grid = el("div", "grid");
    (list || []).forEach(function (item) {
      var stat = el("div", "stat");
      stat.appendChild(el("b", "", item.value));
      stat.appendChild(el("span", "", item.label));
      grid.appendChild(stat);
    });
    return grid;
  }

  function sectionNode(section, multi) {
    var box = el("section", "league");
    if (section.badge) box.appendChild(el("div", "badge", section.badge));
    if (section.heading) box.appendChild(el("div", "h", section.heading));
    if (multi && section.hero) {
      var mid = el("div", "mid pop", section.hero);
      box.appendChild(mid);
      if (section.heroLabel) box.appendChild(el("div", "hero-label", section.heroLabel));
    }
    if (section.line) box.appendChild(el("p", "slash", section.line));
    if (section.tiles && section.tiles.length) box.appendChild(tiles(section.tiles));
    return box;
  }

  function renderSlide(card, index, total) {
    var theme = W.THEMES[index % W.THEMES.length];
    var slide = el("div", "slide");
    if (card.sections && card.sections.length > 1) slide.classList.add("dense");
    if (card.key === "snapshot") slide.classList.add("snapshot");
    slide.style.background = theme[0];
    slide.style.color = theme[1];
    slide.style.setProperty("--a", theme[2]);
    slide.style.setProperty("--bg", theme[0]);
    if (card.kicker) slide.appendChild(el("div", "kick", card.kicker));
    if (card.title) slide.appendChild(el("div", "d title", card.title));
    if (card.hero) {
      var big = el("div", "big pop" + (String(card.hero).length > 3 ? " big-long" : ""), card.hero);
      slide.appendChild(big);
      if (card.heroLabel) slide.appendChild(el("div", "hero-label", card.heroLabel));
    }
    (card.lines || []).forEach(function (line) { slide.appendChild(el("p", "sub", line)); });
    if (card.tags && card.tags.length) {
      var tags = el("div", "tags");
      card.tags.forEach(function (tag) { tags.appendChild(el("span", "tag", tag)); });
      slide.appendChild(tags);
    }
    if (card.ladder && card.ladder.length) {
      var ladder = el("div", "ladder");
      card.ladder.forEach(function (step) {
        var cell = el("div", step.on ? "on" : "");
        cell.appendChild(el("b", "", step.label));
        ladder.appendChild(cell);
      });
      slide.appendChild(ladder);
    }
    var multi = card.sections && card.sections.length > 1;
    (card.sections || []).forEach(function (section) { slide.appendChild(sectionNode(section, multi)); });
    if (card.tiles && card.tiles.length) slide.appendChild(tiles(card.tiles));
    if (card.steps && card.steps.length) {
      var list = el("div", "tl");
      card.steps.forEach(function (step) {
        var row = el("div", "");
        row.appendChild(el("b", "", step.season));
        row.appendChild(el("span", "", step.team));
        row.appendChild(el("em", "", step.level));
        list.appendChild(row);
      });
      slide.appendChild(list);
      if (card.more) slide.appendChild(el("p", "note", "+" + card.more + " more stops"));
    }
    (card.milestones || []).forEach(function (line) { slide.appendChild(el("p", "note", line)); });
    if (card.teammateNote) slide.appendChild(el("p", "note", card.teammateNote));
    if (card.teammates && card.teammates.length) {
      var names = el("div", "names");
      card.teammates.forEach(function (mate) {
        var row = el("div", "nm");
        row.appendChild(el("span", "", mate.name));
        row.appendChild(el("em", "", mate.position || ""));
        names.appendChild(row);
      });
      slide.appendChild(names);
    }
    if (card.pageHref) {
      var link = el("a", "page-link", "Service-time page");
      link.href = card.pageHref;
      slide.appendChild(link);
    }
    var dots = el("div", "dots");
    dots.setAttribute("aria-hidden", "true");
    for (var i = 0; i < total; i++) dots.appendChild(el("i", i === index ? "on" : ""));
    slide.appendChild(dots);
    slide.appendChild(el("div", "foot", card.mark));
    var prev = el("button", "tap l");
    prev.type = "button";
    prev.setAttribute("aria-label", "Previous card");
    prev.addEventListener("click", function () { if (takeSwipe()) return; go(index - 1); });
    var next = el("button", "tap r");
    next.type = "button";
    next.setAttribute("aria-label", "Next card");
    next.addEventListener("click", function () { if (takeSwipe()) return; go(index + 1); });
    slide.appendChild(prev);
    slide.appendChild(next);
    return slide;
  }

  function takeSwipe() {
    if (!swiped) return false;
    swiped = false;
    return true;
  }

  function go(next) {
    if (!cards.length) return;
    idx = Math.max(0, Math.min(cards.length - 1, next));
    var slides = $("stage").children;
    for (var i = 0; i < slides.length; i++) slides[i].classList.toggle("on", i === idx);
    $("card-status").textContent = "Card " + (idx + 1) + " of " + cards.length;
  }

  function fit() {
    var frame = $("frame");
    var stage = $("stage");
    if (!frame || !$("deck").classList.contains("open")) return;
    var ui = document.querySelector(".deck-ui");
    var uiH = ui ? ui.offsetHeight : 52;
    var scale = Math.min((window.innerWidth - 16) / 405, (window.innerHeight - uiH - 36) / 720, 1.25);
    scale = Math.max(scale, 0.45);
    frame.style.width = (405 * scale) + "px";
    frame.style.height = (720 * scale) + "px";
    stage.style.transform = "scale(" + scale + ")";
  }

  function openDeck(nextStory, id) {
    story = nextStory;
    cards = nextStory.cards;
    idx = 0;
    var stage = $("stage");
    stage.innerHTML = "";
    cards.forEach(function (card, index) { stage.appendChild(renderSlide(card, index, cards.length)); });
    $("deck").classList.add("open");
    $("deck").hidden = false;
    document.body.classList.add("cw-open");
    hideProgress();
    $("err").textContent = "";
    var url = new URL(location.href);
    url.searchParams.set("player", String(id));
    history.replaceState({ player: id }, "", url);
    go(0);
    fit();
  }

  function closeDeck() {
    $("deck").classList.remove("open");
    $("deck").hidden = true;
    document.body.classList.remove("cw-open");
    var url = new URL(location.href);
    if (url.searchParams.has("player")) {
      url.searchParams.delete("player");
      history.replaceState({}, "", url);
    }
    $("q").focus();
  }

  function loadPlayer(id) {
    var token = ++tokenN;
    $("err").textContent = "";
    var step = 0;
    function bump(msg) {
      step += 1;
      if (token === tokenN) setProgress(Math.min(90, 12 + step * 20), msg);
    }
    setProgress(8, "Finding the player");
    var peopleP = fetchJson(API + "/people/" + id).then(function (data) { bump("Reading Big League totals"); return data; });
    var mlbP = fetchJson(API + "/people/" + id + "/stats?stats=yearByYear&group=hitting,pitching&gameType=R&sportId=1").then(function (data) {
      bump("Reading Minor League totals");
      return data;
    });
    var milbP = fetchJson(API + "/people/" + id + "/stats?stats=yearByYear&group=hitting,pitching&gameType=R&leagueListId=milb_all").then(function (data) {
      bump("Checking the service-time log");
      return data;
    });
    var indexP = withTimeout(loadIndex(), 2500);
    Promise.all([peopleP, mlbP, milbP, indexP]).then(function (parts) {
      if (token !== tokenN) return null;
      var person = parts[0] && parts[0].people && parts[0].people[0];
      if (!person) {
        hideProgress();
        $("err").textContent = "That player id didn't match a public record.";
        return null;
      }
      var log = null;
      try { log = parts[3] ? W.decodeIndex(parts[3]) : decoded; } catch (e) { log = decoded; }
      var service = log ? W.serviceFor(log, person.id) : null;
      var built = W.buildStory({ person: person, mlbStats: parts[1], milbStats: parts[2], service: service });
      if (!built.model.hasPro) {
        hideProgress();
        $("err").textContent = "No Big League or Minor League totals turned up for " + person.fullName + ".";
        return null;
      }
      var target = W.rosterTarget(built.model);
      if (!target) return { built: built, person: person };
      if (token === tokenN) setProgress(94, "Looking up a locker room");
      return withTimeout(fetchJson(API + "/teams/" + target.teamId + "/roster?season=" + target.season + "&rosterType=fullSeason"), 1200).then(function (roster) {
        if (token !== tokenN) return null;
        var people = roster ? W.teammatesFromRoster(roster, person.id) : [];
        if (people.length) {
          built = W.buildStory({
            person: person,
            mlbStats: parts[1],
            milbStats: parts[2],
            service: service,
            teammates: { people: people, note: target.season + " · " + ((target.teams && target.teams[0]) || "") },
          });
        }
        return { built: built, person: person };
      });
    }).then(function (ready) {
      if (!ready || token !== tokenN) return;
      setProgress(100, "Building the cards");
      openDeck(ready.built, ready.person.id);
    }).catch(function (error) {
      if (token !== tokenN) return;
      hideProgress();
      $("err").textContent = error && error.code === 404
        ? "That player id didn't match a public record."
        : "The public stats feed didn't answer. Check the connection and try again.";
    });
  }

  function paintResults(hits, emptyNote) {
    var list = $("res");
    list.innerHTML = "";
    if (!hits.length) {
      list.appendChild(el("li", "none", emptyNote || "No players matched that name."));
      list.classList.add("open");
      $("q").setAttribute("aria-expanded", "true");
      return;
    }
    hits.forEach(function (hit, i) {
      var item = el("li", "");
      item.setAttribute("role", "option");
      item.id = "opt" + i;
      item.setAttribute("aria-selected", i === 0 ? "true" : "false");
      item.appendChild(el("b", "", hit.name));
      var detail = [hit.position, hit.team, hit.debut ? "Debut " + String(hit.debut).slice(0, 4) : ""].filter(Boolean).join(" · ");
      if (detail) item.appendChild(el("small", "", detail));
      item.addEventListener("mousedown", function (event) {
        event.preventDefault();
        choose(hit);
      });
      list.appendChild(item);
    });
    list.classList.add("open");
    $("q").setAttribute("aria-expanded", "true");
    list._hits = hits;
    list._sel = 0;
  }

  function choose(hit) {
    $("q").value = hit.name;
    $("res").classList.remove("open");
    $("q").setAttribute("aria-expanded", "false");
    loadPlayer(hit.id);
  }

  function moveSel(delta) {
    var list = $("res");
    var hits = list._hits || [];
    if (!hits.length) return;
    list._sel = Math.max(0, Math.min(hits.length - 1, (list._sel || 0) + delta));
    var items = list.querySelectorAll("li[role='option']");
    for (var i = 0; i < items.length; i++) items[i].setAttribute("aria-selected", i === list._sel ? "true" : "false");
  }

  function searchNow() {
    var query = $("q").value;
    var local = decoded ? W.localHits(query, decoded, 8) : [];
    if (String(query || "").trim().length < 2) {
      if (local.length) paintResults(local);
      else $("res").classList.remove("open");
      return;
    }
    if (local.length) paintResults(local);
    var stamp = query;
    fetchJson(API + "/people/search?names=" + encodeURIComponent(query.trim())).then(function (data) {
      if ($("q").value !== stamp) return;
      var merged = W.mergeHits(decoded ? W.localHits(query, decoded, 8) : local, (data && data.people) || []);
      paintResults(merged, "No players matched that name.");
    }).catch(function () {
      if ($("q").value !== stamp) return;
      if (local.length) paintResults(local);
      else paintResults([], "Search couldn't reach the public feed. Try a demo.");
    });
  }

  function buildWheel() {
    var track = $("wheel");
    function add() {
      BADGES.forEach(function (pair) {
        var badge = el("b", "", pair[0]);
        badge.style.background = pair[1];
        track.appendChild(badge);
      });
    }
    add();
    add();
  }

  function shareLink() {
    var url = location.href;
    var title = (story && story.model.person.name ? story.model.person.name + " — " : "") + "Career Wrapped";
    if (navigator.share) {
      navigator.share({ title: title, url: url }).catch(function (error) {
        if (error && error.name === "AbortError") return;
        copyLink(url);
      });
      return;
    }
    copyLink(url);
  }

  function copyLink(url) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast("Link copied"); }, function () { toast(url); });
      return;
    }
    toast(url);
  }

  function saveCard() {
    if (!story) return;
    var card = cards[idx];
    var theme = W.THEMES[idx % W.THEMES.length];
    var canvas = document.createElement("canvas");
    Poster.drawCard(canvas, card, theme).then(function () {
      canvas.toBlob(function (blob) {
        if (!blob) { toast("Couldn't make the image. A screenshot works too."); return; }
        var link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = W.slugify(story.model.person.name) + "-career-wrapped.png";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
      }, "image/png");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    buildWheel();
    loadIndex().catch(function () { decoded = null; });
    var timer = null;
    $("q").addEventListener("input", function () {
      clearTimeout(timer);
      var local = decoded ? W.localHits($("q").value, decoded, 8) : [];
      if (local.length) paintResults(local);
      timer = setTimeout(searchNow, 220);
    });
    $("q").addEventListener("keydown", function (event) {
      var list = $("res");
      if (!list.classList.contains("open")) return;
      if (event.key === "ArrowDown") { event.preventDefault(); moveSel(1); }
      else if (event.key === "ArrowUp") { event.preventDefault(); moveSel(-1); }
      else if (event.key === "Enter") {
        event.preventDefault();
        var hits = list._hits || [];
        if (hits.length) choose(hits[list._sel || 0]);
      } else if (event.key === "Escape") list.classList.remove("open");
    });
    document.querySelectorAll(".demo").forEach(function (button) {
      button.addEventListener("click", function () { loadPlayer(Number(button.getAttribute("data-player"))); });
    });
    $("save").addEventListener("click", saveCard);
    $("share").addEventListener("click", shareLink);
    $("back").addEventListener("click", closeDeck);
    window.addEventListener("resize", fit);
    document.addEventListener("keydown", function (event) {
      if (!$("deck").classList.contains("open")) return;
      if (event.key === "ArrowRight") go(idx + 1);
      else if (event.key === "ArrowLeft") go(idx - 1);
      else if (event.key === "Escape") closeDeck();
    });
    var startX = null;
    $("stage").addEventListener("touchstart", function (event) {
      startX = event.touches[0].clientX;
    }, { passive: true });
    $("stage").addEventListener("touchend", function (event) {
      if (startX == null) return;
      var dx = event.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 48) {
        swiped = true;
        go(idx + (dx < 0 ? 1 : -1));
      }
    });
    var id = W.playerIdFromSearch(location.search);
    if (id) loadPlayer(id);
  });
})();
