// Live open/closed status for the hours board, always in clinic time (Central).
// Hours come from /hours.json, which a daily GitHub Action fills from Google Business Profile.
(function () {
  var TZ = "America/Chicago";
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  // Used only if hours.json can't be loaded. Index 0 = Sunday.
  var FALLBACK = { weekly: { "0": [], "1": [["08:00", "17:00"]], "2": [["08:00", "17:00"]], "3": [["08:00", "12:00"]],
    "4": [["08:00", "17:00"]], "5": [["08:00", "17:00"]], "6": [["08:00", "12:00"]] }, special: {} };
  var H = null;

  function clinicNow() {
    var p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { date: p.year + "-" + p.month + "-" + p.day, day: SHORT.indexOf(p.weekday),
      min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  function toMin(t) { var a = t.split(":"); return Number(a[0]) * 60 + Number(a[1]); }
  function fmt(t) {
    var m = toMin(t), h = Math.floor(m / 60) % 24, mm = m % 60;
    if (h === 12 && mm === 0) return "noon";
    return (h % 12 || 12) + (mm ? ":" + (mm < 10 ? "0" : "") + mm : "") + (h < 12 ? " AM" : " PM");
  }
  function range(ps) { return ps.length ? ps.map(function (p) { return fmt(p[0]) + " – " + fmt(p[1]); }).join(", ") : "Closed"; }
  function addDays(ds, n) { var d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function dowOf(ds) { return new Date(ds + "T12:00:00Z").getUTCDay(); }
  function isSpecial(ds) { return !!(H.special && Object.prototype.hasOwnProperty.call(H.special, ds)); }
  function periods(ds) { return isSpecial(ds) ? H.special[ds] : (H.weekly[String(dowOf(ds))] || []); }

  function renderTable(now) {
    document.querySelectorAll(".board__table tbody tr[data-day]").forEach(function (tr) {
      var d = Number(tr.dataset.day), td = tr.querySelector("td");
      var isToday = d === now.day;
      tr.classList.toggle("is-today", isToday);
      if (isToday) tr.setAttribute("aria-current", "date"); else tr.removeAttribute("aria-current");
      if (!td) return;
      var todaySpecial = isToday && isSpecial(now.date);
      td.textContent = todaySpecial ? range(H.special[now.date]) + " (holiday)" : range(H.weekly[String(d)] || []);
      td.classList.toggle("is-special", todaySpecial);
    });

    var table = document.querySelector(".board__table");
    if (!table) return;
    var box = document.querySelector(".board__holidays");
    var rows = "", end = addDays(now.date, 14);
    Object.keys(H.special || {}).sort().forEach(function (ds) {
      if (ds < now.date || ds > end) return;
      var label = new Date(ds + "T12:00:00Z").toLocaleDateString("en-US",
        { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
      rows += "<tr><th scope=\"row\">" + label + "</th><td class=\"is-special\">" + range(H.special[ds]) + "</td></tr>";
    });
    if (!rows) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement("div");
      box.className = "board__holidays";
      table.parentNode.insertBefore(box, table.nextSibling);
    }
    box.innerHTML = "<h3>Holiday hours</h3><table class=\"board__table\"><caption class=\"sr-only\">Upcoming holiday hours</caption><tbody>" + rows + "</tbody></table>";
  }

  function renderStatus(now) {
    var el = document.getElementById("status");
    if (!el) return;
    if (H.businessStatus && H.businessStatus !== "OPERATIONAL") {
      el.textContent = "Temporarily closed"; el.className = "board__status is-closed"; return;
    }
    var today = periods(now.date);
    for (var i = 0; i < today.length; i++) {
      if (now.min >= toMin(today[i][0]) && now.min < toMin(today[i][1])) {
        el.textContent = "Open now until " + fmt(today[i][1]);
        el.className = "board__status is-open";
        return;
      }
    }
    var msg = "";
    for (var k = 0; k < 15 && !msg; k++) {
      var ds = addDays(now.date, k), ps = periods(ds);
      for (var j = 0; j < ps.length; j++) {
        if (k > 0 || toMin(ps[j][0]) > now.min) {
          var when = k === 0 ? "today" : k === 1 ? "tomorrow" : DAYS[dowOf(ds)];
          msg = "Opens " + when + " at " + fmt(ps[j][0]);
          break;
        }
      }
    }
    var lead = isSpecial(now.date) && !H.special[now.date].length ? "Closed today for the holiday." : "Closed now.";
    el.textContent = lead + (msg ? " " + msg : "");
    el.className = "board__status is-closed";
  }

  function render() { if (!H) return; var now = clinicNow(); try { renderTable(now); } catch (e) {} renderStatus(now); }

  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  if (!document.getElementById("status") && !document.querySelector(".board__table")) return;
  fetch("/hours.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { H = d; })
    .catch(function () { H = FALLBACK; })
    .then(function () { render(); setInterval(render, 60 * 1000); });
})();
