/*
 * SafeStep 7 — acceptance tests T01–T10 (06_implementation_plan_v2.md) + FRAT tests.
 * Runs in the browser via tests.html. No framework, no network.
 */
(function () {
  "use strict";
  var E = SS7.engine, F = SS7.frat, S = SS7.seed;
  var results = [];
  var netCalls = 0;
  var origFetch = window.fetch, origXHR = window.XMLHttpRequest;
  window.fetch = function () { netCalls++; return Promise.reject(new Error("network disabled in demo")); };
  window.XMLHttpRequest = function () { netCalls++; throw new Error("network disabled in demo"); };

  function fresh() { return E.derive(S.buildSeed()); }
  var NURSE = { id: "N01", role: "NURSE" };
  function act(s, a) { a.actor = a.actor || NURSE; return E.reduce(s, a); }
  function p(s, id) { return E.byId(s.patients, id); }
  function throws(fn, re) { try { fn(); } catch (e) { return re ? re.test(e.message) : true; } return false; }

  function test(id, name, fn) {
    var checks = [];
    var ok = function (cond, msg) { checks.push({ pass: !!cond, msg: msg }); };
    try { fn(ok); } catch (e) { checks.push({ pass: false, msg: "Exception: " + e.message }); }
    results.push({ id: id, name: name, checks: checks, pass: checks.length > 0 && checks.every(function (c) { return c.pass; }) });
  }

  test("T01", "All four priorities and independent quality", function (ok) {
    var s = fresh();
    ok(p(s, "P001").priority === "LOW" && p(s, "P001").quality === "GOOD", "P001 LOW / GOOD");
    ok(p(s, "P002").priority === "MODERATE" && p(s, "P002").quality === "GOOD", "P002 MODERATE / GOOD");
    ok(p(s, "P003").priority === "HIGH" && p(s, "P003").quality === "PARTIAL", "P003 HIGH / PARTIAL");
    ok(p(s, "P004").priority === "UNKNOWN" && p(s, "P004").quality === "MISSING", "P004 UNKNOWN / MISSING");
    var q = E.queue(s).map(function (x) { return x.id; });
    ok(q.join(",") === "P003,P002,P004,P001", "Queue order HIGH > MODERATE > UNKNOWN > LOW (" + q.join(",") + ")");
    var c = E.counts(s);
    ok(c.HIGH === 1 && c.MODERATE === 1 && c.UNKNOWN === 1 && c.LOW === 1 && c.total === 4, "Counts derived from records");
    ok(p(s, "P001").day === 2 && p(s, "P002").day === 3 && p(s, "P003").day === 4 && p(s, "P004").day === 2, "Discharge day calculated from fixed clock");
  });

  test("T02", "All metrics with source/unit across phases", function (ok) {
    var s = fresh();
    var want = { RR: 16, SPO2: 97, SBP: 130, DBP: 76, PULSE: 72, SKIN_TEMP: 32.8, SLEEP_HOURS: 7.2, WAKE_EPISODES: 2, STEPS: 2400 };
    Object.keys(want).forEach(function (m) { ok(E.phaseObs(s, "P002", m, "BASELINE")[0].value === want[m], "P002 baseline " + m + " = " + want[m]); });
    var pre = { RR: 18, SPO2: 96, SBP: 126, DBP: 74, PULSE: 80, BODY_TEMP: 36.7 };
    Object.keys(pre).forEach(function (m) { ok(E.phaseObs(s, "P002", m, "PRE")[0].value === pre[m], "P002 PRE " + m + " = " + pre[m]); });
    var d3 = { RR: 19, SPO2: 96, SBP: 122, DBP: 72, PULSE: 84, SKIN_TEMP: 33.1, SLEEP_HOURS: 5.5, WAKE_EPISODES: 5, STEPS: 980 };
    Object.keys(d3).forEach(function (m) { ok(E.latestPost(s, "P002", m).value === d3[m] && E.latestPost(s, "P002", m).postDay === 3, "P002 POST D3 " + m + " = " + d3[m]); });
    ok(E.phaseObs(s, "P002", "STEPS", "POST").map(function (o) { return o.value; }).join("/") === "1600/1300/980", "P002 steps D1–D3 1600/1300/980");
    ok(s.observations.every(function (o) { return o.unit && o.source && o.mode && o.observedAt && o.simulated === true; }), "Every observation has unit, source, mode, time and simulated flag");
    ok(s.observations.filter(function (o) { return o.source === "BP_CUFF" || o.source === "OXIMETER"; }).every(function (o) { return o.mode === "SPOT"; }), "Cuff/oximeter readings are SPOT (BP not continuous)");
    ok(s.observations.filter(function (o) { return o.metric === "SLEEP_HOURS" || o.metric === "WAKE_EPISODES"; }).every(function (o) { return o.mode === "ESTIMATE"; }), "Sleep metrics are ESTIMATE");
    ok(!s.observations.some(function (o) { return o.metric === "BODY_TEMP" && o.source === "WEARABLE"; }), "Body temperature never from wearable skin sensor");
    ok(!s.observations.some(function (o) { return o.patientId === "P002" && o.phase === "POST" && o.postDay > 3; }), "No invented points after current day");
  });

  test("T03", "Missing baseline / PRE differences not fabricated", function (ok) {
    var s = fresh();
    ok(E.phaseObs(s, "P004", "STEPS", "BASELINE").length === 0 && p(s, "P004").baselineStatus === "MISSING", "P004 has no baseline rows and status MISSING");
    ok(E.phaseObs(s, "P004", "RR", "PRE")[0].value === 18, "P004 PRE exists");
    ok(E.phaseObs(s, "P004", "RR", "POST").every(function (o) { return o.value === null && o.quality === "MISSING"; }), "P004 current measures null, never zero");
    var cmp = E.comparability(E.phaseObs(s, "P002", "PULSE", "PRE")[0], E.latestPost(s, "P002", "PULSE"));
    ok(cmp.level === "NONE", "Hospital spot vs wearable summary flagged not directly comparable");
    ok(E.comparability(E.phaseObs(s, "P002", "SKIN_TEMP", "BASELINE")[0], E.phaseObs(s, "P002", "BODY_TEMP", "PRE")[0]).level === "NONE", "Skin temp never compared with body temp");
    var s2 = act(s, { type: "SCENARIO", patientId: "P001", scenario: "MISSING_BASELINE" });
    ok(E.phaseObs(s2, "P001", "RR", "BASELINE").length === 0 && p(s2, "P001").baselineStatus === "MISSING", "MISSING_BASELINE nulls baseline without substitution");
  });

  test("T04", "FALL_OFFLINE remains HIGH", function (ok) {
    var s = act(fresh(), { type: "SCENARIO", patientId: "P001", scenario: "FALL_OFFLINE" });
    ok(p(s, "P001").priority === "HIGH", "P001 HIGH after fall then offline");
    ok(p(s, "P001").quality === "MISSING" && p(s, "P001").deviceStatus === "OFFLINE", "Quality MISSING, device OFFLINE");
    ok(!E.activeAlerts(s, "P001").some(function (a) { return a.type === "DATA_VERIFICATION"; }), "No UNKNOWN verification alert replaces the HIGH");
    var s3 = act(fresh(), { type: "SCENARIO", patientId: "P003", scenario: "OFFLINE" });
    ok(p(s3, "P003").priority === "HIGH" && p(s3, "P003").quality === "MISSING", "P003 offline keeps HIGH with MISSING quality");
    var s4 = act(fresh(), { type: "SCENARIO", patientId: "P001", scenario: "OFFLINE" });
    ok(p(s4, "P001").priority === "UNKNOWN", "Offline without HIGH → UNKNOWN verification");
    var s5 = act(s3, { type: "SCENARIO", patientId: "P003", scenario: "RECONNECT" });
    ok(p(s5, "P003").priority === "HIGH", "Reconnect does not close HIGH");
    var s6 = act(fresh(), { type: "SCENARIO", patientId: "P002", scenario: "STABLE" });
    ok(p(s6, "P002").priority === "MODERATE" && E.activeAlerts(s6, "P002").length === 1, "STABLE does not close existing alerts");
  });

  test("T05", "Duplicate / delayed events deduplicated", function (ok) {
    var s = act(fresh(), { type: "SCENARIO", patientId: "P001", scenario: "OFFLINE" });
    s = act(s, { type: "SCENARIO", patientId: "P001", scenario: "FALL" });
    var buf = s.motionEvents.filter(function (e) { return e.patientId === "P001" && e.kind === "POSSIBLE_FALL"; })[0];
    ok(buf.delivery === "BUFFERED" && buf.receivedAt === null, "Fall while offline is BUFFERED, not received");
    ok(!E.activeAlerts(s, "P001").some(function (a) { return a.type === "POSSIBLE_FALL"; }), "No fall alert before delivery (no false delivery claim)");
    var observed = buf.observedAt;
    s = act(s, { type: "SCENARIO", patientId: "P001", scenario: "DELAYED_EVENT" });
    var del = E.byId(s.motionEvents, buf.id);
    ok(del.delivery === "RECEIVED" && del.observedAt === observed && del.receivedAt > observed, "Delivered with original observation time and later received time");
    ok(p(s, "P001").priority === "HIGH", "Delivered fall → HIGH");
    var nAlerts = s.alerts.length, nEvents = s.motionEvents.length;
    s = act(s, { type: "SCENARIO", patientId: "P001", scenario: "DELAYED_EVENT" });
    ok(s.alerts.length === nAlerts && s.motionEvents.length === nEvents, "Replay of same event ID creates nothing new");
    ok(s.audit.slice(-1)[0].action === "SIM_DUPLICATE_IGNORED", "Duplicate logged as ignored");
    var s2 = act(fresh(), { type: "CHECKIN", patientId: "P003", checkIn: { reportedFall: true, symptoms: [] }, actor: { id: "P003", role: "PATIENT" } });
    ok(s2.alerts.filter(function (a) { return a.patientId === "P003" && a.status !== "RESOLVED"; }).length === 1, "Patient fall report grouped into the open P003 fall incident");
  });

  test("T06", "Nurse actions and audit", function (ok) {
    var s = fresh(), id = "AL-P003-0001";
    s = act(s, { type: "ACK", alertId: id });
    ok(E.byId(s.alerts, id).status === "ACKNOWLEDGED", "Acknowledge");
    s = act(s, { type: "ASSIGN", alertId: id, ownerId: "N02" });
    ok(E.byId(s.alerts, id).owner === "N02", "Assign");
    ok(throws(function () { act(s, { type: "CONTACT", alertId: id, note: " " }); }, /required/), "Contact needs a note");
    s = act(s, { type: "CONTACT", alertId: id, note: "Phoned patient" });
    s = act(s, { type: "ESCALATE", alertId: id, reason: "Per protocol" });
    ok(E.byId(s.alerts, id).status === "ESCALATED", "Escalate");
    ok(throws(function () { act(s, { type: "OVERRIDE", alertId: id, priority: "LOW", reason: "" }); }), "Override needs justification");
    ok(throws(function () { act(s, { type: "RESOLVE", alertId: id, disposition: "", reason: "x" }); }), "Resolve needs disposition");
    ok(throws(function () { act(s, { type: "RESOLVE", alertId: id, disposition: "x", reason: "y", actor: { id: "C001", role: "CAREGIVER" } }); }, /clinical/), "Caregiver cannot resolve");
    s = act(s, { type: "RESOLVE", alertId: id, disposition: "No fall — false alert after contact", reason: "Patient fine" });
    ok(E.byId(s.alerts, id).status === "RESOLVED" && p(s, "P003").priority === "LOW", "Resolved with disposition; priority recalculated");
    var acts = s.audit.map(function (a) { return a.action; });
    ok(["ACK", "ASSIGN", "CONTACT", "ESCALATE", "RESOLVE"].every(function (x) { return acts.indexOf(x) >= 0; }), "All actions audited");
    ok(s.audit.every(function (a) { return a.actorId && a.time && a.simulated; }), "Audit has actor/time");
  });

  test("T07", "Patient report and caregiver consent", function (ok) {
    var s = act(fresh(), { type: "CHECKIN", patientId: "P001", checkIn: { symptoms: ["Dizzy"], note: "" }, actor: { id: "P001", role: "PATIENT" } });
    ok(p(s, "P001").priority === "MODERATE", "Patient dizziness check-in flows into queue (MODERATE)");
    ok(s.fratTriggers.some(function (t) { return t.patientId === "P001" && t.status === "PENDING"; }), "Dizziness creates a FRAT automatic-high trigger for clinician review");
    var s2 = act(fresh(), { type: "CHECKIN", patientId: "P001", checkIn: { helpRequest: true }, actor: { id: "P001", role: "PATIENT" } });
    ok(p(s2, "P001").priority === "HIGH", "Help request → HIGH");
    ok(throws(function () { act(fresh(), { type: "REQUEST_CAREGIVER", alertId: "AL-P004-0001", message: "x" }); }, /consent/i), "No caregiver request without consent (P004)");
    var s3 = act(fresh(), { type: "REQUEST_CAREGIVER", alertId: "AL-P003-0001", message: "Please check" });
    var rq = s3.requests[0];
    ok(rq.caregiverId === "C001" && rq.status === "PENDING", "Request to consented caregiver C001");
    ok(throws(function () { act(s3, { type: "CAREGIVER_RESPOND", requestId: rq.id, accept: true, actor: { id: "C999", role: "CAREGIVER" } }); }), "Other caregiver cannot answer");
    s3 = act(s3, { type: "CAREGIVER_RESPOND", requestId: rq.id, accept: true, note: "On my way", actor: { id: "C001", role: "CAREGIVER" } });
    ok(E.byId(s3.requests, rq.id).status === "ACCEPTED" && p(s3, "P003").priority === "HIGH", "Caregiver acceptance is not a clearance: alert stays HIGH");
    var s4 = act(fresh(), { type: "READING", patientId: "P002", source: "BP_CUFF", values: { SBP: 120, DBP: 70 }, actor: { id: "P002", role: "PATIENT" } });
    var lastBp = E.latestPost(s4, "P002", "SBP");
    ok(lastBp.value === 120 && lastBp.mode === "SPOT" && lastBp.source === "BP_CUFF", "Patient cuff reading stored as SPOT with source");
  });

  test("T08", "Day-7 clinician decision; active alert persists", function (ok) {
    var s = act(fresh(), { type: "SCENARIO", patientId: "P003", scenario: "DAY7" });
    ok(p(s, "P003").day === 7 && p(s, "P003").monitoring === "ACTIVE", "Day 7 due, monitoring not auto-stopped");
    ok(throws(function () { act(s, { type: "REVIEW", patientId: "P003", decision: "FINISH", clinicianId: "D01", reason: "" }); }), "Decision requires reason");
    s = act(s, { type: "REVIEW", patientId: "P003", decision: "FINISH", clinicianId: "D01", reason: "Recovery on track" });
    ok(p(s, "P003").monitoring === "FINISHED", "Decision recorded");
    ok(E.byId(s.alerts, "AL-P003-0001").status !== "RESOLVED" && p(s, "P003").priority === "HIGH", "Open HIGH alert persists after review");
  });

  test("T09", "Reset / persistence; no real network", function (ok) {
    var mem = {}; var store = { getItem: function (k) { return mem[k] || null; }, setItem: function (k, v) { mem[k] = v; } };
    var s = act(fresh(), { type: "ACK", alertId: "AL-P002-0001" });
    E.save(store, s);
    ok(Object.keys(mem)[0] === "safestep7-demo-v2", "Storage key safestep7-demo-v2");
    var l = E.load(store);
    ok(l.restored && E.byId(l.state.alerts, "AL-P002-0001").status === "ACKNOWLEDGED", "State persists across reload");
    mem["safestep7-demo-v2"] = JSON.stringify({ schemaVersion: 1 });
    ok(E.load(store).restored === false, "Invalid schema → reseed");
    mem["safestep7-demo-v2"] = "{not json";
    ok(E.load(store).state.patients.length === 4, "Corrupt JSON → reseed");
    var r = E.reset(store, NURSE);
    ok(E.byId(r.alerts, "AL-P002-0001").status === "NEW" && r.audit.slice(-1)[0].action === "DEMO_RESET", "Reset restores seed and is audited");
    ok(netCalls === 0, "No network calls made (fetch/XHR count " + netCalls + ")");
  });

  test("T10", "Desktop/mobile layout and emergency limitation", function (ok, done) {
    var sheets = Array.prototype.slice.call(document.styleSheets);
    var media = [];
    sheets.forEach(function (sh) { try { Array.prototype.forEach.call(sh.cssRules, function (r) { if (r.media) media.push(r.media.mediaText); }); } catch (e) {} });
    ok(media.some(function (m) { return /max-width:\s*860px/.test(m); }), "Mobile breakpoint present");
    ok(media.some(function (m) { return /max-width:\s*1180px/.test(m); }), "Tablet breakpoint present");
    var frame = document.getElementById("appframe");
    var doc = frame && frame.contentDocument;
    ok(doc && /DEMO/.test(doc.body.textContent), "App renders with persistent DEMO label");
  });

  test("FRAT", "Risk categorisation follows the Peninsula Health FRAT", function (ok) {
    ok(F.scoreFrat({ recentFalls: 2, medications: 1, psychological: 1, cognitive: 1 }).score === 5, "Minimum score 5");
    ok(F.scoreFrat({ recentFalls: 8, medications: 4, psychological: 4, cognitive: 4 }).score === 20, "Maximum score 20");
    ok(F.scoreFrat({ recentFalls: 4, medications: 3, psychological: 2, cognitive: 2 }).category === "LOW", "11 → LOW (5–11)");
    ok(F.scoreFrat({ recentFalls: 6, medications: 2, psychological: 2, cognitive: 2 }).category === "MEDIUM", "12 → MEDIUM (12–15)");
    ok(F.scoreFrat({ recentFalls: 6, medications: 4, psychological: 3, cognitive: 2 }).category === "MEDIUM", "15 → MEDIUM");
    ok(F.scoreFrat({ recentFalls: 8, medications: 3, psychological: 2, cognitive: 3 }).category === "HIGH", "16 → HIGH (16–20)");
    ok(F.scoreFrat({ recentFalls: 2, medications: 1, psychological: 1, cognitive: 1 }, { dizziness: true }).category === "HIGH", "Dizziness / postural hypotension → automatic HIGH");
    ok(F.scoreFrat({ recentFalls: 2, medications: 1, psychological: 1, cognitive: 1 }, { functionalOrMedChange: true }).category === "HIGH", "Recent functional/medication change → automatic HIGH");
    ok(F.scoreFrat({ recentFalls: 2 }).category === null, "Incomplete Part 1 is never shown as LOW");
    ok(F.scoreFrat({ recentFalls: 3, medications: 1, psychological: 1, cognitive: 1 }).complete === false, "Scores not on the form are rejected");
    ok([10, 9, 8, 7, 6, 5, 4, 0].map(F.amtsToScore).join("") === "11223344", "AMTS 9–10→1, 7–8→2, 5–6→3, ≤4→4");
    var s = fresh();
    var cats = ["P001", "P002", "P003", "P004"].map(function (id) { return E.fratFor(s, id).result.category; }).join(",");
    ok(cats === "LOW,MEDIUM,HIGH,HIGH", "Seed FRAT categories " + cats);
    s = act(s, { type: "CHECKIN", patientId: "P002", checkIn: { symptoms: ["Dizzy"] }, actor: { id: "P002", role: "PATIENT" } });
    ok(E.fratFor(s, "P002").result.category === "MEDIUM", "Patient report alone does not change FRAT (clinician must confirm)");
    var trig = s.fratTriggers[0];
    s = act(s, { type: "FRAT_TRIGGER", triggerId: trig.id, confirm: true, reason: "Dizzy on standing" });
    ok(E.fratFor(s, "P002").result.category === "HIGH" && E.fratFor(s, "P002").result.score === 13, "Confirmed criterion → FRAT HIGH (score kept 13)");
    ok(p(s, "P002").priority === "MODERATE", "FRAT change does not silently change alert priority");
    ok(throws(function () { act(s, { type: "FRAT_SAVE", patientId: "P001", part1: { recentFalls: 2 }, reason: "x" }); }, /Complete/), "Saving an incomplete FRAT is refused");
  });

  // ---------- report ----------
  function report() {
    var pass = results.filter(function (r) { return r.pass; }).length;
    var html = '<h1>SafeStep 7 — acceptance tests</h1><p class="sum ' + (pass === results.length ? "ok" : "bad") + '">' + pass + " / " + results.length + " test groups passed · " +
      results.reduce(function (n, r) { return n + r.checks.length; }, 0) + " checks</p>" +
      results.map(function (r) {
        return '<section class="' + (r.pass ? "ok" : "bad") + '"><h2>' + (r.pass ? "✔" : "✘") + " " + r.id + " — " + r.name + "</h2><ul>" +
          r.checks.map(function (c) { return '<li class="' + (c.pass ? "ok" : "bad") + '">' + (c.pass ? "✔ " : "✘ ") + c.msg.replace(/</g, "&lt;") + "</li>"; }).join("") + "</ul></section>";
      }).join("");
    document.getElementById("report").innerHTML = html;
    document.title = (pass === results.length ? "PASS" : "FAIL") + " " + pass + "/" + results.length + " — SafeStep 7 tests";
    window.__SS7_TESTS__ = { pass: pass, total: results.length, results: results };
  }
  // T10 needs the app iframe to load first
  var frame = document.getElementById("appframe");
  frame.addEventListener("load", function () {
    results = results.filter(function (r) { return r.id !== "T10"; });
    var t10 = { id: "T10", name: "Desktop/mobile layout and emergency limitation", checks: [] };
    var ok = function (c, m) { t10.checks.push({ pass: !!c, msg: m }); };
    var media = [];
    Array.prototype.forEach.call(document.styleSheets, function (sh) { try { Array.prototype.forEach.call(sh.cssRules, function (r) { if (r.media) media.push(r.media.mediaText); }); } catch (e) {} });
    ok(media.some(function (m) { return /860px/.test(m); }), "Mobile breakpoint (≤860px) present");
    ok(media.some(function (m) { return /1180px/.test(m); }), "Tablet breakpoint (≤1180px) present");
    var d = frame.contentDocument;
    ok(/DEMO/.test(d.body.textContent), "Persistent DEMO label rendered");
    var btn = d.querySelector('[data-act="role"][data-v="PATIENT"]');
    btn.click();
    var txt = d.body.textContent;
    ok(/does not contact a care team or emergency service/.test(txt) && /contact local emergency services directly/.test(txt), "Patient view states emergency limitation");
    var big = d.querySelector(".big-btn");
    ok(big && big.getBoundingClientRect().height >= 48, "Patient touch targets ≥ 48 px (" + (big ? Math.round(big.getBoundingClientRect().height) : 0) + "px)");
    ok(!/probabilit|risk score/i.test(d.querySelector(".phone").textContent), "No risk probability shown to patient");
    t10.pass = t10.checks.every(function (c) { return c.pass; });
    results.push(t10);
    results.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    report();
  });
})();
