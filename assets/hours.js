// Live open/closed status for the hours board, always in clinic time (Central).
(function () {
  // [open, close] in decimal hours; null = closed. Index 0 = Sunday.
  var HOURS = [null, [8, 17], [8, 17], [8, 12], [8, 17], [8, 17], [8, 12]];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function clinicNow() {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23"
    }).formatToParts(new Date());
    var get = function (t) { return parts.find(function (p) { return p.type === t; }).value; };
    var day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
    return { day: day, time: Number(get("hour")) + Number(get("minute")) / 60 };
  }

  function fmt(h) {
    if (h === 12) return "noon";
    var hr = h % 12 || 12;
    return hr + (h < 12 ? " AM" : " PM");
  }

  function render() {
    var now = clinicNow();
    var el = document.getElementById("status");
    if (!el) return;
    var today = HOURS[now.day];

    document.querySelectorAll(".board__table tr").forEach(function (tr) {
      var isToday = Number(tr.dataset.day) === now.day;
      tr.classList.toggle("is-today", isToday);
      if (isToday) tr.setAttribute("aria-current", "date"); else tr.removeAttribute("aria-current");
    });

    if (today && now.time >= today[0] && now.time < today[1]) {
      el.textContent = "Open now until " + fmt(today[1]);
      el.className = "board__status is-open";
      return;
    }

    // Find the next opening time.
    var msg;
    for (var i = 0; i < 8; i++) {
      var d = (now.day + i) % 7;
      var h = HOURS[d];
      if (!h || (i === 0 && now.time >= h[0])) continue;
      var when = i === 0 ? "today" : i === 1 ? "tomorrow" : DAYS[d];
      msg = "Closed now. Opens " + when + " at " + fmt(h[0]);
      break;
    }
    el.textContent = msg;
    el.className = "board__status is-closed";
  }

  render();
  setInterval(render, 60 * 1000);
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
