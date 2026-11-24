/*
  Stoneward "Can I build an ADU on my lot?" checker.
  City rules come from adu-checker-data.js, generated from citydata.py by
  ~/ops-scripts/stoneward-site-gen/mkchecker.py. The lead form below the result is the
  site's standard lead form ([data-lead-form] in main.js); this file only fills in the
  city and a short summary (data-lead-context) before the visitor sends it.
*/
(function () {
  "use strict";

  var form = document.querySelector("[data-checker]");
  if (!form || !window.ADU_CITIES) {
    return;
  }
  var out = document.querySelector("[data-checker-result]");
  var lead = document.querySelector("[data-checker-lead]");
  var leadForm = lead ? lead.querySelector("[data-lead-form]") : null;
  var error = document.querySelector("[data-checker-error]");
  var FLOOR = window.ADU_STATE_FLOOR || 11000;
  var ACRE = 43560;
  var cities = {};
  window.ADU_CITIES.forEach(function (c) { cities[c.slug] = c; });

  var LEVELS = {
    3: { label: "Looks possible", short: "looks possible", status: "status--adopted", head: "Good news: a detached ADU looks possible on your lot." },
    2: { label: "Needs a closer look", short: "closer look", status: "status--pending", head: "Maybe. A few things need a closer look." },
    1: { label: "Looks unlikely", short: "unlikely", status: "status--check", head: "A detached ADU looks unlikely under these rules." }
  };

  function esc(value) {
    return String(value).replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }
  function num(value) {
    var n = parseFloat(String(value || "").replace(/[,\s]/g, "").replace(/sq\.?ft|sqft|acres?/gi, ""));
    return isFinite(n) && n > 0 ? n : 0;
  }
  function fmt(n) {
    return Math.round(n).toLocaleString("en-US");
  }

  var preset = new URLSearchParams(window.location.search).get("city");
  if (preset && (cities[preset] || preset === "other")) {
    form.elements.city.value = preset;
  }

  function readForm() {
    var raw = num(form.elements.lot.value);
    var unit = form.elements.unit.value;
    var guessedAcres = unit === "sqft" && raw > 0 && raw <= 10;
    var lot = unit === "acres" || guessedAcres ? raw * ACRE : raw;
    return {
      city: form.elements.city.value,
      lot: lot,
      guessedAcres: guessedAcres ? raw : 0,
      home: form.elements.home.value,
      owner: form.elements.owner.value,
      size: num(form.elements.size.value),
      house: num(form.elements.house.value)
    };
  }

  function sizeNote(c, v, name) {
    var s = c.size || {};
    if (!v.size || (!s.cap && !s.pct && !s.min)) {
      return "";
    }
    var share = s.pct ? (s.pct === 100 ? "the size of " + s.of : s.pct + " percent of " + s.of) : "";
    var rule = s.cap && share ? fmt(s.cap) + " sq ft or " + share + ", whichever is smaller" : (s.cap ? fmt(s.cap) + " sq ft" : share);
    if (s.min && v.size < s.min) {
      return name + " requires at least " + fmt(s.min) + " sq ft for a detached ADU.";
    }
    if (s.pct && !v.house) {
      if (s.cap && v.size > s.cap) {
        return "A " + fmt(v.size) + " sq ft unit is over " + name + "'s cap of " + rule + ". A smaller plan would fit.";
      }
      return name + " limits the unit to " + rule + ". Add your home's footprint above to check your size.";
    }
    var max = s.cap || 0;
    if (s.pct && v.house) {
      var byHome = v.house * s.pct / 100;
      max = max ? Math.min(max, byHome) : byHome;
    }
    if (v.size > max) {
      return "A " + fmt(v.size) + " sq ft unit is over " + name + "'s limit of about " + fmt(max) + " sq ft for your lot (" + rule + "). A smaller plan would fit.";
    }
    return "A " + fmt(v.size) + " sq ft unit is within " + name + "'s size limit (" + rule + ").";
  }

  function assess(v) {
    var c = cities[v.city] || null;
    var name = c ? c.name : "your city";
    var level = 3;
    var notes = [];
    function down(to) { if (to < level) { level = to; } }

    if (v.guessedAcres) {
      notes.push("We read " + v.guessedAcres + " as acres, which is about " + fmt(v.lot) + " sq ft.");
    }
    if (!c) {
      down(2);
      notes.push(v.lot >= FLOOR
        ? "Your lot is " + fmt(v.lot) + " sq ft. Utah's SB 284 requires covered cities to allow a detached ADU on lots of 11,000 sq ft or more with a single-family home, so a lot this size usually qualifies if your city is covered."
        : "Your lot is " + fmt(v.lot) + " sq ft, under the 11,000 sq ft state floor. Some cities allow smaller lots, so we would need to check your city's code.");
    } else if (c.minLot === null) {
      if (v.lot >= FLOOR) {
        notes.push("Your lot is " + fmt(v.lot) + " sq ft. State law requires " + name + " to allow a detached ADU on lots of 11,000 sq ft or more with a single-family home.");
      } else {
        down(2);
        notes.push("Your lot is " + fmt(v.lot) + " sq ft, under the 11,000 sq ft state floor. We have not confirmed whether " + name + " allows a detached ADU on a smaller lot. An internal or attached ADU may still work.");
      }
    } else if (c.minLot === 0) {
      notes.push((c.lotNote || name + " has no minimum lot size for a detached ADU.") + " Setbacks and lot coverage decide what fits.");
    } else if (v.lot >= c.minLot) {
      notes.push("Your lot is " + fmt(v.lot) + " sq ft, which meets " + name + "'s " + fmt(c.minLot) + " sq ft minimum for a detached ADU.");
    } else if (c.minLot > FLOOR && v.lot >= FLOOR) {
      down(2);
      notes.push(name + "'s published minimum is " + fmt(c.minLot) + " sq ft, but state law says a covered city cannot require more than 11,000 sq ft. Your " + fmt(v.lot) + " sq ft lot likely qualifies once the city's code catches up, and we would confirm it with the city.");
    } else {
      down(1);
      notes.push("Your lot is " + fmt(v.lot) + " sq ft, under " + name + "'s " + fmt(c.minLot) + " sq ft minimum for a detached ADU. An internal or attached ADU may still be possible.");
    }

    if (v.home === "no") {
      down(2);
      notes.push("These rules are for lots that have a single-family home. If you plan to build the home and the ADU together, ask us how " + name + " handles it.");
    }
    if (c && c.owner === "yes" && v.owner !== "yes") {
      down(v.owner === "no" ? 1 : 2);
      notes.push(name + " requires the owner to live on the property, in the main home or the ADU.");
    } else if (c && c.owner === "may" && v.owner !== "yes") {
      down(2);
      notes.push(name + " may require the owner to live on the property.");
    }
    if (c) {
      var sn = sizeNote(c, v, name);
      if (sn) { notes.push(sn); }
      if (c.status !== "adopted") {
        down(2);
        notes.push(name + "'s rules are not final or not confirmed yet: " + c.st + ".");
      }
    }
    return { c: c, name: name, level: level, notes: notes };
  }

  function render(r, v) {
    var L = LEVELS[r.level];
    var html = '<div class="law-callout">' +
      '<p class="status ' + L.status + '" style="margin-top:0">' + L.label + "</p>" +
      "<h2 tabindex=\"-1\" data-checker-head>" + esc(L.head) + "</h2>" +
      '<ul class="check-list">' + r.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
    if (r.c) {
      html += "<h3>" + esc(r.c.name) + " rules we have on file</h3>" +
        '<dl class="rule-grid">' + r.c.facts.map(function (f) {
          return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd></div>";
        }).join("") + "</dl>" +
        '<p class="plans-note"><strong>Not confirmed:</strong> ' + esc(r.c.unc) + "</p>" +
        '<p class="law-callout__note">Status: ' + esc(r.c.st) + ". This is a first look, not a permit decision. Confirm with " + esc(r.c.name) +
        ' before you design. <a class="link-arrow" href="' + esc(r.c.page) + '">Full ' + esc(r.c.name) + " ADU rules</a></p>";
    } else {
      html += '<p class="law-callout__note">This is a first look, not a permit decision. <a class="link-arrow" href="utah-adu-cities">See the cities we cover</a></p>';
    }
    html += "</div>";
    out.innerHTML = html;
    out.hidden = false;

    if (leadForm) {
      leadForm.elements.city.value = r.c ? r.c.name : "Another Utah city";
      var ctx = "lot " + fmt(v.lot) + " sq ft";
      if (v.size) { ctx += ", ADU " + fmt(v.size); }
      if (v.owner !== "yes") { ctx += ", owner " + v.owner; }
      leadForm.setAttribute("data-lead-context", ctx + ": " + L.short);
      lead.hidden = false;
    }
    var head = out.querySelector("[data-checker-head]");
    if (head) { head.focus({ preventScroll: true }); }
    out.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var v = readForm();
    if (!v.city || !v.lot) {
      error.textContent = "Choose your city and enter your lot size.";
      error.hidden = false;
      return;
    }
    error.hidden = true;
    render(assess(v), v);
  });
})();
