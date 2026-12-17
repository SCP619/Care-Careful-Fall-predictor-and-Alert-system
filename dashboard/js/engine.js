/*
 * SafeStep 7 — deterministic mock state engine (no network, no real model).
 * reduce(state, action) returns a NEW state; invalid actions throw an Error
 * with a user-readable message and leave the old state untouched.
 */
(function (global) {
  "use strict";
  var SS7 = global.SS7;
  var seedMod = SS7.seed, fratMod = SS7.frat;
  var iso = seedMod.iso;

  var STORAGE_KEY = "safestep7-demo-v2";
  var RANK = { HIGH: 0, MODERATE: 1, UNKNOWN: 2, LOW: 3 };
  var FRAT_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  var SCENARIOS = ["STABLE", "CONCERN", "FALL", "OFFLINE", "FALL_OFFLINE", "MISSING_BASELINE", "DELAYED_EVENT", "DAY7", "RECONNECT"];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function fail(msg) { throw new Error(msg); }
  function byId(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function patient(s, pid) { return byId(s.patients, pid) || fail("Unknown patient " + pid); }
  function isActive(a) { return a.status !== "RESOLVED"; }
  function activeAlerts(s, pid) {
    return s.alerts.filter(function (a) { return a.patientId === pid && isActive(a); })
      .sort(function (a, b) { return RANK[a.priority] - RANK[b.priority] || (a.createdAt < b.createdAt ? 1 : -1); });
  }
  function nextId(s, prefix) { s.seq += 1; return prefix + "-" + String(s.seq).padStart(4, "0"); }
  function tick(s) { s.now = iso(Date.parse(s.now) + 60 * 1000); return s.now; }
  function staffName(s, id) { var m = byId(s.staff || [], id); return m ? m.name : id; }

  function log(s, actor, pid, alertId, action, before, after, reason) {
    s.audit.push({ id: nextId(s, "AU"), actorId: actor.id, role: actor.role, patientId: pid, alertId: alertId || null, action: action,
      before: before === undefined ? null : before, after: after === undefined ? null : after, reason: reason || null, time: s.now, simulated: true });
  }

  function requireNurse(actor) {
    if (!actor || actor.role !== "NURSE") fail("Only a clinical (nurse/clinician) role can do this.");
  }
  function requireText(v, what) {
    if (!v || !String(v).trim()) fail(what + " is required.");
    return String(v).trim();
  }

  /** Patient priority = highest active alert. No alert → LOW only if data is usable, else UNKNOWN. */
  function derive(s) {
    s.patients.forEach(function (p) {
      // p.day only moves via the DAY7 presenter control (the demo clock is fixed)
      var act = activeAlerts(s, p.id);
      if (act.length) p.priority = act[0].priority;
      else p.priority = (p.quality === "MISSING" || p.quality === "STALE") ? "UNKNOWN" : "LOW";
    });
    return s;
  }

  function fratFor(s, pid) {
    var list = (s.fratAssessments || []).filter(function (f) { return f.patientId === pid; })
      .sort(function (a, b) { return a.assessedAt < b.assessedAt ? 1 : -1; });
    if (!list.length) return { assessment: null, result: { complete: false, category: null, score: null, band: null, reasons: ["No FRAT recorded"], missing: [] } };
    return { assessment: list[0], result: fratMod.scoreFrat(list[0].part1, list[0].autoHigh) };
  }

  /** Nurse queue: alert priority first (HIGH>MODERATE>UNKNOWN>LOW), then FRAT category, then most recent activity. */
  function queue(s) {
    return s.patients.slice().sort(function (a, b) {
      var r = RANK[a.priority] - RANK[b.priority];
      if (r) return r;
      var fa = fratFor(s, a.id).result.category, fb = fratFor(s, b.id).result.category;
      var fr = (fa ? FRAT_RANK[fa] : 3) - (fb ? FRAT_RANK[fb] : 3);
      if (fr) return fr;
      return a.id < b.id ? -1 : 1;
    });
  }

  function counts(s) {
    var c = { total: s.patients.length, HIGH: 0, MODERATE: 0, UNKNOWN: 0, LOW: 0, dataGaps: 0, openAlerts: 0, fratHigh: 0 };
    s.patients.forEach(function (p) {
      c[p.priority] += 1;
      if (p.quality !== "GOOD") c.dataGaps += 1;
      if (fratFor(s, p.id).result.category === "HIGH") c.fratHigh += 1;
    });
    c.openAlerts = s.alerts.filter(isActive).length;
    return c;
  }

  // ---------- comparisons ----------
  function phaseObs(s, pid, metric, phase) {
    return s.observations.filter(function (o) { return o.patientId === pid && o.metric === metric && o.phase === phase; })
      .sort(function (a, b) { return (a.postDay || 0) - (b.postDay || 0); });
  }
  function latestPost(s, pid, metric) {
    var list = phaseObs(s, pid, metric, "POST");
    return list.length ? list[list.length - 1] : null;
  }
  /** Whether two observations can be compared directly. Never compares skin vs body temperature. */
  function comparability(a, b) {
    if (!a || !b || a.value === null || b.value === null) return { level: "NONE", text: "Not comparable — value unavailable" };
    if (a.metric !== b.metric) return { level: "NONE", text: "Different metrics" };
    if (a.source === b.source && a.mode === b.mode) return { level: "SAME", text: "Same source and method" };
    if (a.mode === b.mode) return { level: "CAUTION", text: "Same mode (" + a.mode.toLowerCase() + "), different device — compare with caution" };
    return { level: "NONE", text: "Not directly comparable: " + a.mode.toLowerCase() + " (" + a.source.toLowerCase().replace("_", " ") + ") vs " + b.mode.toLowerCase() + " (" + b.source.toLowerCase().replace("_", " ") + ")" };
  }

  // ---------- alert helpers ----------
  function openAlert(s, pid, fields) {
    var a = Object.assign({ id: nextId(s, "AL"), patientId: pid, incidentId: fields.incidentId || nextId(s, "INC"), status: "NEW",
      createdAt: s.now, updatedAt: s.now, owner: null, disposition: null, simulated: true, evidenceIds: [] }, fields);
    s.alerts.push(a);
    return a;
  }
  function findActive(s, pid, type) {
    return s.alerts.filter(function (a) { return a.patientId === pid && a.type === type && isActive(a); })[0];
  }
  function mergeReasons(a, reasons, evidence) {
    reasons.forEach(function (r) { if (a.reasons.indexOf(r) < 0) a.reasons.push(r); });
    (evidence || []).forEach(function (e) { if (a.evidenceIds.indexOf(e) < 0) a.evidenceIds.push(e); });
  }

  function trendEvidence(s, pid) {
    var reasons = [], ev = [];
    ["STEPS", "SLEEP_HOURS", "WAKE_EPISODES"].forEach(function (m) {
      var base = phaseObs(s, pid, m, "BASELINE")[0];
      var post = phaseObs(s, pid, m, "POST").filter(function (o) { return o.value !== null; });
      if (!post.length) return;
      var last = post[post.length - 1];
      var series = post.map(function (o) { return o.value; }).join(" → ");
      var meta = seedMod.METRICS.filter(function (x) { return x.key === m; })[0];
      var cmp = comparability(base, last);
      reasons.push(meta.label + ": " + series + " " + meta.unit + (base && base.value !== null ? " vs baseline " + base.value + " (" + cmp.text.toLowerCase() + ")" : " — baseline unavailable"));
      ev.push(last.id);
    });
    return { reasons: reasons, evidence: ev };
  }

  function addMotion(s, pid, kind, delivered) {
    var ev = { id: nextId(s, "ME-" + pid), patientId: pid, incidentId: nextId(s, "INC-" + pid), kind: kind, observedAt: s.now,
      receivedAt: delivered ? iso(Date.parse(s.now) + 20 * 1000) : null, source: "EDGE_IMU", modelVersion: "SIMULATED",
      quality: delivered ? "GOOD" : "STALE", delivery: delivered ? "RECEIVED" : "BUFFERED", simulated: true };
    s.motionEvents.push(ev);
    return ev;
  }

  function fallAlertFor(s, ev, extraReason) {
    var p = patient(s, ev.patientId);
    // group: same incident & kind already open → update, never duplicate
    var existing = s.alerts.filter(function (a) { return a.incidentId === ev.incidentId && a.type === "POSSIBLE_FALL"; })[0];
    if (existing) { existing.updatedAt = s.now; return existing; }
    var reasons = ["Simulated edge classifier: possible fall-like motion event (local IMU, observed " + ev.observedAt.slice(11, 16) + " UTC)", "Wearable motion is not direct confirmation of a fall"];
    if (extraReason) reasons.push(extraReason);
    return openAlert(s, p.id, { incidentId: ev.incidentId, type: "POSSIBLE_FALL", priority: "HIGH", quality: p.quality, reasons: reasons, evidenceIds: [ev.id],
      reviewAction: "Direct clinical review now: contact patient, escalate under local protocol. Emergency services are contacted directly by patient/family." });
  }

  function goOffline(s, p, actor) {
    var before = { deviceStatus: p.deviceStatus, quality: p.quality };
    p.deviceStatus = "OFFLINE"; p.quality = "MISSING";
    // HIGH is never suppressed by missing data: keep priority, mark quality on open alerts
    activeAlerts(s, p.id).forEach(function (a) { a.quality = "MISSING"; a.updatedAt = s.now; mergeReasons(a, ["Device offline since " + s.now.slice(11, 16) + " UTC — last valid data shown; missing data is not reassurance"]); });
    var hasHigh = activeAlerts(s, p.id).some(function (a) { return a.priority === "HIGH"; });
    if (!hasHigh && !findActive(s, p.id, "DATA_VERIFICATION")) {
      openAlert(s, p.id, { type: "DATA_VERIFICATION", priority: "UNKNOWN", quality: "MISSING", reasons: ["Wearable connection lost (simulated) — no reliable current data", "Last valid sync " + (p.lastSyncAt ? p.lastSyncAt.replace("T", " ").slice(0, 16) + " UTC" : "never")],
        reviewAction: "Verify device connection and contact patient/home support." });
    }
    log(s, actor, p.id, null, "SIM_OFFLINE", before, { deviceStatus: p.deviceStatus, quality: p.quality }, "Simulation control");
  }

  // ---------- scenario engine ----------
  function scenario(s, pid, name, actor) {
    var p = patient(s, pid);
    if (SCENARIOS.indexOf(name) < 0) fail("Unknown scenario " + name);
    switch (name) {
      case "STABLE": {
        // no interruptive alert; does not close existing alerts
        var b = { quality: p.quality, deviceStatus: p.deviceStatus };
        if (p.deviceStatus !== "OFFLINE") { p.lastSyncAt = s.now; }
        log(s, actor, pid, null, "SIM_STABLE", b, { quality: p.quality }, "Stable/expected recovery data received; existing alerts unchanged");
        break;
      }
      case "CONCERN": {
        var tr = trendEvidence(s, pid);
        var ci = s.checkIns.filter(function (c) { return c.patientId === pid && c.symptoms.length; }).slice(-1)[0];
        var reasons = tr.reasons.slice();
        if (ci) { reasons.push("Patient reported: " + ci.symptoms.join(", ") + " (" + ci.time.slice(11, 16) + " UTC)"); tr.evidence.push(ci.id); }
        if (!reasons.length) reasons.push("Simulated trend review flagged a change — no POST data available to show; verify");
        var a = findActive(s, pid, "TREND_CONCERN");
        if (a) { mergeReasons(a, reasons, tr.evidence); a.updatedAt = s.now; }
        else a = openAlert(s, pid, { type: "TREND_CONCERN", priority: "MODERATE", quality: p.quality, reasons: reasons, evidenceIds: tr.evidence,
          reviewAction: "Review against baseline, discharge context and care plan; contact patient per local policy." });
        log(s, actor, pid, a.id, "SIM_CONCERN", null, { alert: a.id, priority: a.priority }, "Simulated trend review (scripted, no model)");
        break;
      }
      case "FALL": {
        var delivered = p.deviceStatus !== "OFFLINE";
        var ev = addMotion(s, pid, "POSSIBLE_FALL", delivered);
        if (delivered) {
          p.lastSyncAt = ev.receivedAt;
          var fa = fallAlertFor(s, ev);
          log(s, actor, pid, fa.id, "SIM_FALL", null, { event: ev.id, alert: fa.id }, "Simulated edge event received");
        } else {
          log(s, actor, pid, null, "SIM_FALL_BUFFERED", null, { event: ev.id, delivery: "BUFFERED" }, "Device offline: event held in local buffer (concept). Not received by care service yet.");
        }
        break;
      }
      case "OFFLINE": goOffline(s, p, actor); break;
      case "FALL_OFFLINE": {
        if (p.deviceStatus === "OFFLINE") fail("Device is already offline. Use Reconnect first, or Replay delayed event.");
        var ev2 = addMotion(s, pid, "POSSIBLE_FALL", true);
        p.lastSyncAt = ev2.receivedAt;
        var fa2 = fallAlertFor(s, ev2);
        log(s, actor, pid, fa2.id, "SIM_FALL", null, { event: ev2.id, alert: fa2.id }, "Simulated edge event received");
        tick(s);
        goOffline(s, p, actor);
        break;
      }
      case "RECONNECT": {
        var b2 = { deviceStatus: p.deviceStatus, quality: p.quality };
        p.deviceStatus = "CONNECTED"; p.quality = "GOOD"; p.lastSyncAt = s.now;
        log(s, actor, pid, null, "SIM_RECONNECT", b2, { deviceStatus: "CONNECTED", quality: "GOOD" }, "Connection restored (simulated). Open alerts are not closed automatically.");
        break;
      }
      case "MISSING_BASELINE": {
        var removed = s.observations.filter(function (o) { return o.patientId === pid && o.phase === "BASELINE"; }).length;
        s.observations = s.observations.filter(function (o) { return !(o.patientId === pid && o.phase === "BASELINE"); });
        var ph = s.phases.filter(function (x) { return x.patientId === pid && x.phase === "BASELINE"; })[0];
        if (ph) { ph.coverage = null; ph.assessmentContext = "Baseline unavailable — no wearable history (simulated). Use discharge context + clinician review."; }
        var b3 = p.baselineStatus; p.baselineStatus = "MISSING";
        log(s, actor, pid, null, "SIM_MISSING_BASELINE", { baselineStatus: b3, observations: removed }, { baselineStatus: "MISSING" }, "Baseline nulled; never substituted");
        break;
      }
      case "DELAYED_EVENT": {
        var buffered = s.motionEvents.filter(function (e) { return e.patientId === pid && e.delivery === "BUFFERED"; });
        if (buffered.length) {
          buffered.forEach(function (e) {
            e.delivery = "RECEIVED"; e.receivedAt = s.now; e.quality = "PARTIAL";
            var al = e.kind === "POSSIBLE_FALL" ? fallAlertFor(s, e, "Delayed delivery: observed " + e.observedAt.slice(11, 16) + " UTC, received " + s.now.slice(11, 16) + " UTC") : null;
            log(s, actor, pid, al ? al.id : null, "SIM_DELAYED_DELIVERED", { event: e.id, delivery: "BUFFERED" }, { event: e.id, delivery: "RECEIVED", observedAt: e.observedAt, receivedAt: e.receivedAt }, "Buffered event delivered; original observation time kept");
          });
        } else {
          var last = s.motionEvents.filter(function (e) { return e.patientId === pid && e.kind === "POSSIBLE_FALL"; }).slice(-1)[0];
          if (!last) fail("No buffered or previous motion event to replay for " + p.name + ". Try “Fall” while offline first.");
          // replay of an already-received event id → deduplicated, nothing new created
          log(s, actor, pid, null, "SIM_DUPLICATE_IGNORED", { event: last.id }, { event: last.id, duplicates: 1 }, "Replay of event " + last.id + " deduplicated by event ID; no new alert");
        }
        break;
      }
      case "DAY7": {
        var b4 = p.day; p.day = 7;
        log(s, actor, pid, null, "SIM_DAY7", { day: b4 }, { day: 7 }, "Presenter control: day-7 review due. Monitoring does not stop automatically.");
        break;
      }
    }
  }

  // ---------- reducer ----------
  function reduce(state, action) {
    var s = clone(state);
    var actor = action.actor || { id: "N01", role: "NURSE" };
    tick(s);
    switch (action.type) {
      case "SCENARIO": requireNurse(actor); scenario(s, action.patientId, action.scenario, actor); break;

      case "ACK": case "ASSIGN": case "CONTACT": case "ESCALATE": case "OVERRIDE": case "RESOLVE": {
        requireNurse(actor);
        var a = byId(s.alerts, action.alertId) || fail("Unknown alert");
        if (a.status === "RESOLVED") fail("This alert is already resolved.");
        var before = { status: a.status, priority: a.priority, owner: a.owner };
        var reason = null;
        if (action.type === "ACK") { if (a.status !== "NEW") fail("Alert already acknowledged."); a.status = "ACKNOWLEDGED"; if (!a.owner) a.owner = actor.id; }
        if (action.type === "ASSIGN") { byId(s.staff, action.ownerId) || fail("Choose a clinician"); a.owner = action.ownerId; }
        if (action.type === "CONTACT") { reason = requireText(action.note, "Contact note"); a.status = "IN_REVIEW"; }
        if (action.type === "ESCALATE") { reason = requireText(action.reason, "Escalation reason"); a.status = "ESCALATED"; }
        if (action.type === "OVERRIDE") {
          reason = requireText(action.reason, "Override justification");
          if (!RANK.hasOwnProperty(action.priority)) fail("Choose a priority");
          if (action.priority === a.priority) fail("Priority unchanged.");
          a.priority = action.priority;
        }
        if (action.type === "RESOLVE") {
          var disp = requireText(action.disposition, "Disposition");
          reason = requireText(action.reason, "Reason");
          a.status = "RESOLVED"; a.disposition = disp;
        }
        a.updatedAt = s.now;
        log(s, actor, a.patientId, a.id, action.type, before, { status: a.status, priority: a.priority, owner: a.owner, disposition: a.disposition }, reason || action.note || null);
        break;
      }

      case "REQUEST_CAREGIVER": {
        requireNurse(actor);
        var al = byId(s.alerts, action.alertId) || fail("Unknown alert");
        var p = patient(s, al.patientId);
        if (!p.consentCaregiverId) fail("No caregiver consent recorded for " + p.name + ". Caregiver contact is not available.");
        var msg = requireText(action.message, "Message");
        var rq = { id: nextId(s, "RQ"), patientId: p.id, alertId: al.id, caregiverId: p.consentCaregiverId, message: msg, status: "PENDING", time: s.now, simulated: true };
        s.requests.push(rq);
        log(s, actor, p.id, al.id, "CAREGIVER_REQUEST", null, { request: rq.id, caregiver: rq.caregiverId }, msg);
        break;
      }

      case "CAREGIVER_RESPOND": {
        if (actor.role !== "CAREGIVER") fail("Only the consented caregiver can respond.");
        var r = byId(s.requests, action.requestId) || fail("Unknown request");
        if (r.caregiverId !== actor.id) fail("This request is not shared with you.");
        if (r.status !== "PENDING") fail("Already answered.");
        var b = r.status;
        r.status = action.accept ? "ACCEPTED" : "DECLINED";
        r.response = (action.note || "").trim();
        r.respondedAt = s.now;
        log(s, actor, r.patientId, r.alertId, "CAREGIVER_" + r.status, { status: b }, { status: r.status }, r.response || null);
        break;
      }

      case "CHECKIN": {
        var pt = patient(s, action.patientId);
        if (actor.role !== "PATIENT" && actor.role !== "NURSE") fail("Not allowed");
        var c = action.checkIn || {};
        var ci = { id: nextId(s, "CI-" + pt.id), patientId: pt.id, time: s.now, symptoms: c.symptoms || [], nearFall: c.nearFall === undefined ? null : !!c.nearFall,
          reportedFall: !!c.reportedFall, helpRequest: !!c.helpRequest, note: (c.note || "").trim(), simulated: true };
        s.checkIns.push(ci);
        var alertId = null;
        if (ci.reportedFall || ci.helpRequest) {
          // group with an open HIGH fall incident for this patient rather than creating a duplicate
          var openFall = s.alerts.filter(function (x) { return x.patientId === pt.id && isActive(x) && (x.type === "POSSIBLE_FALL" || x.type === "HELP_REQUEST"); })[0];
          var why = ci.reportedFall ? "Patient reported a fall (check-in " + s.now.slice(11, 16) + " UTC)" : "Patient pressed “I need help” (" + s.now.slice(11, 16) + " UTC)";
          if (openFall) { mergeReasons(openFall, [why], [ci.id]); openFall.updatedAt = s.now; alertId = openFall.id; }
          else alertId = openAlert(s, pt.id, { type: "HELP_REQUEST", priority: "HIGH", quality: pt.quality, reasons: [why, "Patient report — not verified by sensor"], evidenceIds: [ci.id],
            reviewAction: "Direct clinical review now; contact patient. Patient accesses emergency services independently — no dispatch from this system." }).id;
        } else if (ci.nearFall || ci.symptoms.some(function (x) { return /dizz|unsteady/i.test(x); })) {
          var tc = findActive(s, pt.id, "TREND_CONCERN");
          var why2 = "Patient reported: " + ci.symptoms.concat(ci.nearFall ? ["near-fall"] : []).join(", ") + " (" + s.now.slice(11, 16) + " UTC)";
          if (tc) { mergeReasons(tc, [why2], [ci.id]); tc.updatedAt = s.now; alertId = tc.id; }
          else alertId = openAlert(s, pt.id, { type: "TREND_CONCERN", priority: "MODERATE", quality: pt.quality, reasons: [why2, "Review together with trends and discharge context"], evidenceIds: [ci.id],
            reviewAction: "Nurse review of reported symptom against baseline, discharge context and care plan." }).id;
        }
        // FRAT automatic-high criterion: dizziness / postural hypotension → clinician must confirm
        if (ci.symptoms.some(function (x) { return /dizz/i.test(x); })) {
          s.fratTriggers.push({ id: nextId(s, "FT"), patientId: pt.id, criterion: "dizziness", source: "PATIENT_REPORT", checkInId: ci.id, time: s.now, status: "PENDING" });
        }
        log(s, actor, pt.id, alertId, "CHECKIN", null, { checkIn: ci.id, symptoms: ci.symptoms, reportedFall: ci.reportedFall, helpRequest: ci.helpRequest }, ci.note || null);
        break;
      }

      case "READING": {
        var pr = patient(s, action.patientId);
        var src = action.source;
        if (src !== "BP_CUFF" && src !== "OXIMETER") fail("Unknown device");
        var vals = action.values || {};
        var metrics = src === "BP_CUFF" ? ["SBP", "DBP", "PULSE"] : ["SPO2", "PULSE"];
        var added = [];
        metrics.forEach(function (m) {
          var v = vals[m];
          if (v === undefined || v === null || v === "") return;
          v = Number(v);
          if (!isFinite(v)) fail("Enter numbers only");
          var meta = seedMod.METRICS.filter(function (x) { return x.key === m; })[0];
          var o = { id: nextId(s, "O-" + pr.id), patientId: pr.id, phase: "POST", postDay: pr.day, metric: m, value: v, unit: meta.unit, source: src, mode: "SPOT",
            observedAt: s.now, receivedAt: s.now, quality: "GOOD", deviceId: src + "-" + pr.id, method: seedMod.METHOD[src].SPOT + " (entered in demo)", simulated: true };
          // pulse from a cuff/oximeter is a spot value; keep it separate from the wearable summary
          if (m === "PULSE") o.method += " — spot pulse, not the wearable daily summary";
          s.observations.push(o); added.push(o.id);
        });
        if (!added.length) fail("Enter at least one value");
        log(s, actor, pr.id, null, "READING_" + src, null, { observations: added }, "Simulated paired-device spot reading");
        break;
      }

      case "FRAT_SAVE": {
        requireNurse(actor);
        var pf = patient(s, action.patientId);
        var res = fratMod.scoreFrat(action.part1, action.autoHigh);
        if (!res.complete) fail("Complete all four FRAT Part 1 items (missing: " + res.missing.join(", ") + ").");
        var reasonF = requireText(action.reason, "Reason / context");
        var prev = fratFor(s, pf.id).result;
        var fa3 = { id: nextId(s, "FRAT-" + pf.id), patientId: pf.id, phase: action.phase || "POST", part1: action.part1, amts: action.amts === "" ? null : action.amts,
          autoHigh: action.autoHigh, checklist: action.checklist || {}, assessedAt: s.now, clinicianId: actor.id, note: reasonF, simulated: true };
        s.fratAssessments.push(fa3);
        log(s, actor, pf.id, null, "FRAT_RECORDED", { category: prev.category, score: prev.score }, { category: res.category, score: res.score }, reasonF);
        break;
      }

      case "FRAT_TRIGGER": {
        requireNurse(actor);
        var tr = byId(s.fratTriggers, action.triggerId) || fail("Unknown trigger");
        if (tr.status !== "PENDING") fail("Already reviewed");
        var reasonT = requireText(action.reason, "Reason");
        tr.status = action.confirm ? "CONFIRMED" : "DISMISSED";
        tr.reviewedBy = actor.id; tr.reviewedAt = s.now;
        if (action.confirm) {
          var cur = fratFor(s, tr.patientId).assessment;
          var copy = clone(cur);
          copy.id = nextId(s, "FRAT-" + tr.patientId); copy.phase = "POST"; copy.assessedAt = s.now; copy.clinicianId = actor.id;
          copy.autoHigh = Object.assign({}, copy.autoHigh, { dizziness: true });
          copy.note = "Automatic HIGH criterion confirmed (dizziness / postural hypotension): " + reasonT;
          s.fratAssessments.push(copy);
        }
        log(s, actor, tr.patientId, null, "FRAT_TRIGGER_" + tr.status, { criterion: tr.criterion }, { status: tr.status }, reasonT);
        break;
      }

      case "REVIEW": {
        requireNurse(actor);
        var rp = patient(s, action.patientId);
        if (["EXTEND", "FINISH", "HANDOVER"].indexOf(action.decision) < 0) fail("Choose extend, finish or handover");
        var reasonR = requireText(action.reason, "Reason");
        var clin = requireText(action.clinicianId, "Responsible clinician");
        var rv = { id: nextId(s, "RV"), patientId: rp.id, day: rp.day, decision: action.decision, reason: reasonR, clinicianId: clin, time: s.now };
        s.reviews.push(rv);
        var bm = rp.monitoring;
        rp.monitoring = { EXTEND: "EXTENDED", FINISH: "FINISHED", HANDOVER: "HANDED_OVER" }[action.decision];
        // unresolved alerts persist: never auto-closed by the review
        log(s, actor, rp.id, null, "DAY7_" + action.decision, { monitoring: bm }, { monitoring: rp.monitoring, openAlerts: activeAlerts(s, rp.id).map(function (x) { return x.id; }) }, reasonR);
        break;
      }

      default: fail("Unknown action " + action.type);
    }
    return derive(s);
  }

  // ---------- persistence ----------
  function isValid(s) {
    return s && s.schemaVersion === 2 && ["patients", "phases", "observations", "motionEvents", "alerts", "checkIns", "requests", "audit", "reviews", "fratAssessments", "fratTriggers", "staff"]
      .every(function (k) { return Array.isArray(s[k]); }) && typeof s.now === "string";
  }
  function load(storage) {
    try {
      var raw = storage && storage.getItem(STORAGE_KEY);
      if (raw) { var s = JSON.parse(raw); if (isValid(s)) return { state: s, restored: true }; }
    } catch (e) { /* invalid JSON → reseed */ }
    return { state: derive(seedMod.buildSeed()), restored: false };
  }
  function save(storage, s) { try { storage && storage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable: demo still works in memory */ } }
  function reset(storage, actor) {
    var s = derive(seedMod.buildSeed());
    log(s, actor || { id: "N01", role: "NURSE" }, "ALL", null, "DEMO_RESET", null, { schemaVersion: 2 }, "Local reset to seed fixtures");
    save(storage, s);
    return s;
  }

  SS7.engine = {
    STORAGE_KEY: STORAGE_KEY, RANK: RANK, SCENARIOS: SCENARIOS,
    reduce: reduce, derive: derive, queue: queue, counts: counts, activeAlerts: activeAlerts, fratFor: fratFor,
    phaseObs: phaseObs, latestPost: latestPost, comparability: comparability, isValid: isValid, load: load, save: save, reset: reset,
    staffName: staffName, byId: byId
  };
})(typeof window !== "undefined" ? window : globalThis);
