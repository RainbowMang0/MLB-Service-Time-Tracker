/*
 * Draws one Career Wrapped card to a canvas for the PNG download.
 * The picture uses the same words as the on-screen card.
 */
(function (factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CareerPoster = api;
})(function () {
  function wrap(ctx, text, max) {
    var words = String(text || "").split(/\s+/).filter(Boolean);
    var lines = [];
    var line = "";
    words.forEach(function (word) {
      var trial = line ? line + " " + word : word;
      if (ctx.measureText(trial).width > max && line) {
        lines.push(line);
        line = word;
      } else line = trial;
    });
    if (line) lines.push(line);
    return lines;
  }

  function fontsReady() {
    if (typeof document === "undefined" || !document.fonts || !document.fonts.load) {
      return Promise.resolve();
    }
    return Promise.all([
      document.fonts.load("400 96px 'Alfa Slab One'"),
      document.fonts.load("800 32px Archivo"),
    ]).catch(function () { return null; });
  }

  function drawCard(canvas, card, theme) {
    return fontsReady().then(function () {
      var w = 1080;
      var h = 1920;
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      var bg = theme[0];
      var ink = theme[1];
      var accent = theme[2];
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.08;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(w + 40, -20, 520, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = "#B3192B";
      ctx.setLineDash([22, 16]);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(w + 10, -10, 400, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      var x = 72;
      var max = w - 144;
      var y = 130;
      var floor = h - 140;
      function block(text, font, size, gap, color) {
        if (!text || y > floor) return;
        ctx.font = font;
        ctx.fillStyle = color || ink;
        wrap(ctx, text, max).forEach(function (line) {
          if (y > floor) return;
          ctx.fillText(line, x, y);
          y += size;
        });
        y += gap;
      }

      ctx.textBaseline = "alphabetic";
      block(card.kicker, "800 34px Archivo, sans-serif", 42, 18, accent);
      if (card.hero) {
        ctx.font = "400 " + (String(card.hero).length > 3 ? 150 : 200) + "px 'Alfa Slab One', serif";
        ctx.fillStyle = ink;
        ctx.fillText(String(card.hero), x, y + 40);
        y += String(card.hero).length > 3 ? 180 : 220;
        block(card.heroLabel, "800 40px Archivo, sans-serif", 48, 12);
      }
      block(card.title, "400 92px 'Alfa Slab One', serif", 100, 16);
      (card.lines || []).forEach(function (line) {
        block(line, "600 36px Archivo, sans-serif", 46, 8);
      });
      if (card.tags && card.tags.length) block(card.tags.join("  ·  "), "800 30px Archivo, sans-serif", 40, 12);
      if (card.ladder && card.ladder.length) {
        block(card.ladder.map(function (step) { return (step.on ? step.label : "·"); }).join("   "), "400 36px 'Alfa Slab One', serif", 48, 10, accent);
      }
      (card.sections || []).forEach(function (section) {
        block(section.badge, "800 28px Archivo, sans-serif", 36, 6, accent);
        if (section.heading) block(section.heading, "400 48px 'Alfa Slab One', serif", 58, 6);
        if (section.hero) block(section.hero + (section.heroLabel ? " " + section.heroLabel : ""), "400 72px 'Alfa Slab One', serif", 80, 6);
        if (section.line) block(section.line, "700 32px Archivo, sans-serif", 42, 8);
        var tiles = section.tiles || [];
        for (var i = 0; i < tiles.length; i += 3) {
          var row = tiles.slice(i, i + 3).map(function (tile) { return tile.value + " " + tile.label; }).join("    ");
          block(row, "800 32px Archivo, sans-serif", 42, 6);
        }
        y += 12;
      });
      if (card.tiles && card.tiles.length) {
        for (var j = 0; j < card.tiles.length; j += 3) {
          var grow = card.tiles.slice(j, j + 3).map(function (tile) { return tile.value + " " + tile.label; }).join("    ");
          block(grow, "800 32px Archivo, sans-serif", 42, 6);
        }
      }
      (card.steps || []).forEach(function (step) {
        block(step.season + "  " + step.team + "  " + step.level, "600 32px Archivo, sans-serif", 42, 4);
      });
      if (card.more) block("+" + card.more + " more stops", "700 30px Archivo, sans-serif", 40, 8);
      (card.milestones || []).forEach(function (line) { block(line, "700 34px Archivo, sans-serif", 44, 6); });
      if (card.teammateNote) block(card.teammateNote, "800 30px Archivo, sans-serif", 40, 8, accent);
      (card.teammates || []).forEach(function (mate) {
        block(mate.name + (mate.position ? "  " + mate.position : ""), "700 34px Archivo, sans-serif", 44, 4);
      });

      ctx.globalAlpha = 0.9;
      ctx.fillStyle = ink;
      ctx.font = "800 32px Archivo, sans-serif";
      var mark = card.mark || "bigleagueservicetime.com";
      var markWidth = ctx.measureText(mark).width;
      ctx.fillText(mark, (w - markWidth) / 2, h - 64);
      ctx.globalAlpha = 1;
    });
  }

  return { drawCard: drawCard };
});
