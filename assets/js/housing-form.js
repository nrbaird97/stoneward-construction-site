/*
  Feasibility-review form on modular-workforce-housing.html.
  The form is the site's standard lead form ([data-lead-form] in main.js, Apps Script endpoint,
  magnet "housing"). The lead endpoint stores first name, email, phone, city and a "page" field,
  so this file keeps data-lead-context up to date with the other answers; main.js appends it to
  the page field, which shows in the leads sheet, the alert email and the Pipeline note.
*/
(function () {
  "use strict";
  var form = document.querySelector("[data-housing-form]");
  if (!form) {
    return;
  }
  function val(name) {
    var el = form.elements[name];
    return el ? String(el.value || "").trim() : "";
  }
  function update() {
    var parts = [val("type") || "type not chosen", val("units") || "size not chosen"];
    if (val("org")) { parts.push(val("org")); }
    if (val("when")) { parts.push(val("when")); }
    var ctx = parts.join(", ");
    if (val("notes")) { ctx += ": " + val("notes").slice(0, 300); }
    form.setAttribute("data-lead-context", ctx);
  }
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  update();
})();
