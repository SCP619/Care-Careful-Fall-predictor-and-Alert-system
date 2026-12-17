/*
 * SafeStep 7 — deterministic fictional seed (schema v2, 05_backend_schema_v2.md).
 * Every name, value and event here is invented for the demo. Values are NOT
 * clinical thresholds and nothing is predicted from them.
 *
 * Schema extensions (documented in README): fratAssessments, fratTriggers,
 * staff, Patient.medicationChange.
 */
(function (global) {
  "use strict";

  var NOW = "2026-12-17T12:00:00Z";
  var H = 3600 * 1000;
  var D = 24 * H;
  var t = function (iso) { return Date.parse(iso); };
  var iso = function (ms) { return new Date(ms).toISOString().replace(".000Z", "Z"); };

  // Metric catalogue: unit + default source/mode per phase. null = not measured in that phase.
  var METRICS = [
    { key: "RR", label: "Respiratory rate", unit: "breaths/min", BASELINE: ["WEARABLE", "SUMMARY"], PRE: ["HOSPITAL", "SPOT"], POST: ["WEARABLE", "SUMMARY"] },
    { key: "SPO2", label: "SpO₂", unit: "%", BASELINE: ["OXIMETER", "SPOT"], PRE: ["HOSPITAL", "SPOT"], POST: ["OXIMETER", "SPOT"] },
    { key: "SBP", label: "Systolic BP", unit: "mmHg", BASELINE: ["BP_CUFF", "SPOT"], PRE: ["HOSPITAL", "SPOT"], POST: ["BP_CUFF", "SPOT"] },
    { key: "DBP", label: "Diastolic BP", unit: "mmHg", BASELINE: ["BP_CUFF", "SPOT"], PRE: ["HOSPITAL", "SPOT"], POST: ["BP_CUFF", "SPOT"] },
    { key: "PULSE", label: "Pulse rate", unit: "bpm", BASELINE: ["WEARABLE", "SUMMARY"], PRE: ["HOSPITAL", "SPOT"], POST: ["WEARABLE", "SUMMARY"] },
    { key: "SKIN_TEMP", label: "Skin temperature", unit: "°C", BASELINE: ["WEARABLE", "SUMMARY"], PRE: null, POST: ["WEARABLE", "SUMMARY"] },
    { key: "BODY_TEMP", label: "Body temperature", unit: "°C", BASELINE: null, PRE: ["HOSPITAL", "SPOT"], POST: null },
    { key: "SLEEP_HOURS", label: "Sleep duration (estimate)", unit: "h", BASELINE: ["WEARABLE", "ESTIMATE"], PRE: null, POST: ["WEARABLE", "ESTIMATE"] },
    { key: "WAKE_EPISODES", label: "Wake episodes (estimate)", unit: "count/night", BASELINE: ["WEARABLE", "ESTIMATE"], PRE: null, POST: ["WEARABLE", "ESTIMATE"] },
    { key: "STEPS", label: "Activity", unit: "steps/day", BASELINE: ["WEARABLE", "SUMMARY"], PRE: null, POST: ["WEARABLE", "SUMMARY"] }
  ];

  var METHOD = {
    WEARABLE: { SUMMARY: "Wrist wearable, daily summary of periodic readings", ESTIMATE: "Wrist wearable, nightly sleep/wake estimate (not polysomnography)" },
    HOSPITAL: { SPOT: "Ward observation, single spot reading" },
    BP_CUFF: { SPOT: "Paired validated upper-arm cuff, scheduled spot reading" },
    OXIMETER: { SPOT: "Paired fingertip oximeter, spot reading" }
  };

  var STAFF = [
    { id: "N01", name: "A. Rossi", role: "NURSE", title: "Home-care nurse" },
    { id: "N02", name: "G. Bianchi", role: "NURSE", title: "Home-care nurse" },
    { id: "D01", name: "Dr P. Conti", role: "NURSE", title: "Discharge clinician" },
    { id: "C001", name: "Giulia L.", role: "CAREGIVER", title: "Daughter of Sofia L. (consented)" }
  ];

  // Fictional values. Arrays for POST hold day 1..current day; null = no valid reading.
  var VALUES = {
    P001: {
      BASELINE: { RR: 15, SPO2: 97, SBP: 128, DBP: 78, PULSE: 70, SKIN_TEMP: 32.9, SLEEP_HOURS: 7.0, WAKE_EPISODES: 2, STEPS: 3100 },
      PRE: { RR: 16, SPO2: 96, SBP: 132, DBP: 80, PULSE: 76, BODY_TEMP: 36.8 },
      POST: { RR: [16, 15], SPO2: [96, 97], SBP: [130, 128], DBP: [78, 77], PULSE: [74, 72], SKIN_TEMP: [33.0, 32.9], SLEEP_HOURS: [6.6, 6.9], WAKE_EPISODES: [3, 2], STEPS: [1900, 2300] }
    },
    P002: {
      BASELINE: { RR: 16, SPO2: 97, SBP: 130, DBP: 76, PULSE: 72, SKIN_TEMP: 32.8, SLEEP_HOURS: 7.2, WAKE_EPISODES: 2, STEPS: 2400 },
      PRE: { RR: 18, SPO2: 96, SBP: 126, DBP: 74, PULSE: 80, BODY_TEMP: 36.7 },
      POST: { RR: [18, 18, 19], SPO2: [96, 96, 96], SBP: [126, 124, 122], DBP: [74, 73, 72], PULSE: [80, 82, 84], SKIN_TEMP: [33.0, 33.0, 33.1], SLEEP_HOURS: [6.5, 6.0, 5.5], WAKE_EPISODES: [3, 4, 5], STEPS: [1600, 1300, 980] }
    },
    P003: {
      BASELINE: { RR: 16, SPO2: 96, SBP: 134, DBP: 80, PULSE: 74, SKIN_TEMP: 32.6, SLEEP_HOURS: 6.8, WAKE_EPISODES: 3, STEPS: 2800 },
      PRE: { RR: 17, SPO2: 95, SBP: 128, DBP: 76, PULSE: 82, BODY_TEMP: 37.0 },
      POST: { RR: [17, 17, 16, 17], SPO2: [95, 96, 95, null], SBP: [126, 128, 127, null], DBP: [76, 77, 76, null], PULSE: [80, 78, 79, 81], SKIN_TEMP: [32.8, 32.7, 32.9, null], SLEEP_HOURS: [5.9, 6.2, 6.0, 6.1], WAKE_EPISODES: [4, 4, 3, 4], STEPS: [600, 750, 820, null] }
    },
    P004: {
      BASELINE: null, // no wearable history: baseline unavailable, never fabricated
      PRE: { RR: 18, SPO2: 95, SBP: 142, DBP: 84, PULSE: 88, BODY_TEMP: 36.9 },
      POST: { RR: [null, null], SPO2: [null, null], SBP: [null, null], DBP: [null, null], PULSE: [null, null], SKIN_TEMP: [null, null], SLEEP_HOURS: [null, null], WAKE_EPISODES: [null, null], STEPS: [null, null] }
    }
  };

  var PATIENTS = [
    {
      id: "P001", name: "Elena M.", age: 76, admissionAt: "2026-12-11T14:00:00Z", dischargeAt: "2026-12-16T09:00:00Z",
      reason: "Medical admission (community-acquired pneumonia), improving",
      baselineStatus: "AVAILABLE",
      assessmentSummary: "Comprehensive falls assessment completed before discharge. No falls in 12 months. Walks independently with stick.",
      medicationChange: null,
      mobilityPlan: "Independent indoors with walking stick; gradual increase in daily walking.",
      carePlan: "Daily wearable summaries, cuff/oximeter spot readings morning; nurse phone review day 3; day-7 review.",
      consentCaregiverId: null, assignedNurseId: "N01", priority: "LOW", quality: "GOOD", deviceStatus: "CONNECTED", lastSyncAt: "2026-12-17T11:40:00Z", monitoring: "ACTIVE"
    },
    {
      id: "P002", name: "Marco R.", age: 81, admissionAt: "2026-12-08T10:00:00Z", dischargeAt: "2026-12-15T10:00:00Z",
      reason: "Medical admission (acute heart failure decompensation)",
      baselineStatus: "AVAILABLE",
      assessmentSummary: "One fall in the last 3 months before admission. Mild anxiety about walking. AMTS 8/10.",
      medicationChange: "Diuretic dose increased; antihypertensive continued",
      mobilityPlan: "Frame indoors for first week; physiotherapy home visit requested.",
      carePlan: "Daily wearable summaries, cuff/oximeter spot readings twice daily; check-in each morning; day-7 review.",
      consentCaregiverId: null, assignedNurseId: "N01", priority: "MODERATE", quality: "GOOD", deviceStatus: "CONNECTED", lastSyncAt: "2026-12-17T11:52:00Z", monitoring: "ACTIVE"
    },
    {
      id: "P003", name: "Sofia L.", age: 78, admissionAt: "2026-12-05T16:00:00Z", dischargeAt: "2026-12-14T11:00:00Z",
      reason: "Orthopaedic admission (surgically repaired hip fracture after a fall at home)",
      baselineStatus: "AVAILABLE",
      assessmentSummary: "Fall at home caused this admission. Mobility reduced after surgery. AMTS 7/10.",
      medicationChange: "New hypnotic at night started in hospital",
      mobilityPlan: "Walking frame at all times; toilet transfers with rail; daughter visits daily.",
      carePlan: "Wearable + local motion classifier; cuff/oximeter spot readings morning; daughter (C001) consented for updates; day-7 review.",
      consentCaregiverId: "C001", assignedNurseId: "N02", priority: "HIGH", quality: "PARTIAL", deviceStatus: "CONNECTED", lastSyncAt: "2026-12-17T10:43:00Z", monitoring: "ACTIVE"
    },
    {
      id: "P004", name: "Luca B.", age: 84, admissionAt: "2026-12-09T09:00:00Z", dischargeAt: "2026-12-16T08:00:00Z",
      reason: "Medical admission (urinary tract infection with delirium, resolved)",
      baselineStatus: "MISSING",
      assessmentSummary: "Fell on the ward during this admission. AMTS 6/10. No wearable history before admission.",
      medicationChange: "Antihypertensive paused in hospital",
      mobilityPlan: "Supervised walking with frame; family support evenings only.",
      carePlan: "Wearable issued at discharge; provisional home reference only after clinician-reviewed stable data; day-7 review.",
      consentCaregiverId: null, assignedNurseId: "N02", priority: "UNKNOWN", quality: "MISSING", deviceStatus: "UNKNOWN", lastSyncAt: null, monitoring: "ACTIVE"
    }
  ];

  // FRAT Part 1 scores (fictional) — category is calculated in frat.js, never stored.
  var FRAT = {
    P001: { part1: { recentFalls: 2, medications: 2, psychological: 1, cognitive: 1 }, amts: 9, autoHigh: { functionalOrMedChange: false, dizziness: false }, checklist: { mobility: true } },
    P002: { part1: { recentFalls: 6, medications: 3, psychological: 2, cognitive: 2 }, amts: 8, autoHigh: { functionalOrMedChange: false, dizziness: false }, checklist: { mobility: true, continence: true } },
    P003: { part1: { recentFalls: 6, medications: 4, psychological: 3, cognitive: 2 }, amts: 7, autoHigh: { functionalOrMedChange: true, dizziness: false }, checklist: { mobility: true, transfers: true, adl: true, continence: true } },
    P004: { part1: { recentFalls: 8, medications: 3, psychological: 2, cognitive: 3 }, amts: 6, autoHigh: { functionalOrMedChange: true, dizziness: false }, checklist: { vision: true, mobility: true, behaviours: true, environment: true } }
  };

  function dayFor(p, nowIso) {
    return Math.floor((t(nowIso) - t(p.dischargeAt)) / D) + 1;
  }

  function postTime(p, day, nowIso) {
    var start = t(p.dischargeAt) + (day - 1) * D;
    var at = Math.min(start + 20 * H, t(nowIso) - H);
    return iso(at);
  }

  function makeObservations(nowIso) {
    var out = [];
    PATIENTS.forEach(function (p) {
      var v = VALUES[p.id];
      METRICS.forEach(function (m) {
        // BASELINE — historical median of 7–14 reviewed days (not a single date)
        if (m.BASELINE && v.BASELINE && v.BASELINE[m.key] !== undefined) {
          out.push(obs(p, "BASELINE", null, m, m.BASELINE, v.BASELINE[m.key], iso(t(p.admissionAt) - 2 * D), "GOOD", "Historical median of 14 reviewed stable days"));
        }
        if (m.PRE && v.PRE[m.key] !== undefined) {
          out.push(obs(p, "PRE", null, m, m.PRE, v.PRE[m.key], iso(t(p.dischargeAt) - 3 * H), "GOOD", null));
        }
        if (m.POST && v.POST[m.key]) {
          v.POST[m.key].forEach(function (val, i) {
            var day = i + 1;
            var q = val === null ? "MISSING" : (p.id === "P003" && day === 4 ? "PARTIAL" : "GOOD");
            out.push(obs(p, "POST", day, m, m.POST, val, postTime(p, day, nowIso), q, null));
          });
        }
      });
    });
    return out;
  }

  function obs(p, phase, day, m, srcMode, value, observedAt, quality, note) {
    var src = srcMode[0], mode = srcMode[1];
    return {
      id: ["O", p.id, phase, day === null ? "0" : "D" + day, m.key].join("-"),
      patientId: p.id, phase: phase, postDay: day, metric: m.key, value: value, unit: m.unit,
      source: src, mode: mode, observedAt: observedAt,
      receivedAt: value === null ? null : (phase === "POST" ? iso(t(observedAt) + 4 * 60 * 1000) : observedAt),
      quality: quality, deviceId: src === "HOSPITAL" ? null : src + "-" + p.id,
      method: (METHOD[src] && METHOD[src][mode]) + (note ? " — " + note : ""), simulated: true
    };
  }

  function buildSeed() {
    var now = NOW;
    var patients = PATIENTS.map(function (p) { var c = JSON.parse(JSON.stringify(p)); c.day = dayFor(c, now); return c; });
    var phases = [];
    patients.forEach(function (p) {
      phases.push({ id: "PH-" + p.id + "-BASELINE", patientId: p.id, phase: "BASELINE", startAt: iso(t(p.admissionAt) - 15 * D), endAt: iso(t(p.admissionAt) - D),
        coverage: p.baselineStatus === "MISSING" ? null : 0.9, assessmentContext: p.baselineStatus === "MISSING" ? "Baseline unavailable — no wearable history before admission" : "Clinician-confirmed stable period at home" });
      phases.push({ id: "PH-" + p.id + "-PRE", patientId: p.id, phase: "PRE", startAt: p.admissionAt, endAt: p.dischargeAt, coverage: null, assessmentContext: p.assessmentSummary });
      phases.push({ id: "PH-" + p.id + "-POST", patientId: p.id, phase: "POST", startAt: p.dischargeAt, endAt: iso(t(p.dischargeAt) + 7 * D),
        coverage: p.id === "P004" ? 0 : (p.id === "P003" ? 0.8 : 0.95), assessmentContext: "Days 1–7 at home; review on day 7" });
    });

    var motionEvents = [
      { id: "ME-P003-0001", patientId: "P003", incidentId: "INC-P003-0001", kind: "ORDINARY_MOTION", observedAt: "2026-12-15T15:10:00Z", receivedAt: "2026-12-15T15:10:30Z", source: "EDGE_IMU", modelVersion: "SIMULATED", quality: "GOOD", delivery: "RECEIVED", simulated: true },
      { id: "ME-P003-0002", patientId: "P003", incidentId: "INC-P003-0002", kind: "POSSIBLE_FALL", observedAt: "2026-12-17T10:42:00Z", receivedAt: "2026-12-17T10:42:20Z", source: "EDGE_IMU", modelVersion: "SIMULATED", quality: "PARTIAL", delivery: "RECEIVED", simulated: true }
    ];

    var checkIns = [
      { id: "CI-P002-0001", patientId: "P002", time: "2026-12-17T08:30:00Z", symptoms: ["Unsteady on feet", "Tired"], nearFall: false, reportedFall: false, helpRequest: false, note: "Felt unsteady getting out of bed.", simulated: true },
      { id: "CI-P001-0001", patientId: "P001", time: "2026-12-17T09:05:00Z", symptoms: [], nearFall: false, reportedFall: false, helpRequest: false, note: "Feeling better today.", simulated: true }
    ];

    var alerts = [
      { id: "AL-P002-0001", patientId: "P002", incidentId: "INC-P002-0001", type: "TREND_CONCERN", priority: "MODERATE", quality: "GOOD", status: "NEW",
        reasons: ["Steps/day falling D1→D3 (1600 → 1300 → 980) vs baseline 2400 (same wearable method)", "Estimated wake episodes rising (3 → 4 → 5) vs baseline 2", "Sleep estimate shorter (6.5 → 6.0 → 5.5 h) vs baseline 7.2 h", "Patient reported feeling unsteady (check-in D3 08:30)"],
        evidenceIds: ["O-P002-POST-D3-STEPS", "O-P002-POST-D3-WAKE_EPISODES", "O-P002-POST-D3-SLEEP_HOURS", "CI-P002-0001"],
        createdAt: "2026-12-17T08:35:00Z", updatedAt: "2026-12-17T08:35:00Z", owner: null,
        reviewAction: "Review against baseline, discharge context and care plan; contact patient per local policy.", disposition: null, simulated: true },
      { id: "AL-P003-0001", patientId: "P003", incidentId: "INC-P003-0002", type: "POSSIBLE_FALL", priority: "HIGH", quality: "PARTIAL", status: "NEW",
        reasons: ["Simulated edge classifier: possible fall-like motion event (local IMU)", "Wearable motion is not direct confirmation of a fall", "Data quality PARTIAL: some day-4 readings not yet received"],
        evidenceIds: ["ME-P003-0002"], createdAt: "2026-12-17T10:42:20Z", updatedAt: "2026-12-17T10:42:20Z", owner: null,
        reviewAction: "Direct clinical review now: contact patient, escalate under local protocol. Emergency services are contacted directly by patient/family.", disposition: null, simulated: true },
      { id: "AL-P004-0001", patientId: "P004", incidentId: "INC-P004-0001", type: "DATA_VERIFICATION", priority: "UNKNOWN", quality: "MISSING", status: "NEW",
        reasons: ["No reliable current data received since discharge", "Baseline unavailable (no wearable history) — no normal assumed", "No urgent signal known, but absence of data is not reassurance"],
        evidenceIds: [], createdAt: "2026-12-16T20:00:00Z", updatedAt: "2026-12-16T20:00:00Z", owner: null,
        reviewAction: "Verify device connection and contact patient/home support.", disposition: null, simulated: true }
    ];

    var fratAssessments = Object.keys(FRAT).map(function (pid) {
      var f = FRAT[pid];
      var p = patients.filter(function (x) { return x.id === pid; })[0];
      return { id: "FRAT-" + pid + "-PRE", patientId: pid, phase: "PRE", part1: f.part1, amts: f.amts, autoHigh: f.autoHigh, checklist: f.checklist,
        assessedAt: new Date(t(p.dischargeAt) - 5 * H).toISOString().replace(".000Z", "Z"), clinicianId: "D01", note: "Pre-discharge FRAT (fictional)", simulated: true };
    });

    var audit = [
      { id: "AU-0001", actorId: "D01", role: "NURSE", patientId: "P003", alertId: null, action: "ENROLLED", before: null, after: { monitoring: "ACTIVE", caregiverConsent: "C001" }, reason: "Selected for enhanced fall-prevention follow-up; daughter consented to updates", time: "2026-12-14T09:00:00Z", simulated: true },
      { id: "AU-0002", actorId: "D01", role: "NURSE", patientId: "P004", alertId: null, action: "ENROLLED", before: null, after: { monitoring: "ACTIVE", baselineStatus: "MISSING" }, reason: "Selected for follow-up; no wearable history, baseline unavailable", time: "2026-12-16T07:00:00Z", simulated: true }
    ];

    return {
      schemaVersion: 2, now: now, patients: patients, phases: phases, observations: makeObservations(now), motionEvents: motionEvents,
      alerts: alerts, checkIns: checkIns, requests: [], audit: audit, reviews: [],
      fratAssessments: fratAssessments, fratTriggers: [], staff: STAFF, seq: 100
    };
  }

  global.SS7 = global.SS7 || {};
  global.SS7.seed = { NOW: NOW, METRICS: METRICS, METHOD: METHOD, buildSeed: buildSeed, dayFor: dayFor, iso: iso, H: H, D: D };
})(typeof window !== "undefined" ? window : globalThis);
