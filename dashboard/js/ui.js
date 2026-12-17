/*
 * SafeStep 7 — UI (vanilla JS, no dependencies, no network).
 */
(function (global) {
  "use strict";
  var SS7 = global.SS7, E = SS7.engine, F = SS7.frat, S = SS7.seed;
  var storage = global.localStorage;

  var loaded = E.load(storage);
  var state = loaded.state;
  var ui = {
    role: "NURSE", view: "overview", patientId: "P002", metric: "STEPS", phaseTab: "ALL", filter: "ALL", search: "", sort: "priority",
    drawer: false, simPatient: "P003", modal: null, toast: null,
    patientIdentity: "P002", patientScreen: "home", patientDraft: null,
    caregiverId: "C001", fratPatient: "P003", fratDraft: null, nurseId: "N01"
  };

  // ---------- helpers ----------
  function esc(v) { return String(v === null || v === undefined ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(isoStr) { if (!isoStr) return "—"; var d = new Date(isoStr); return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }) + " " + isoStr.slice(11, 16) + " UTC"; }
  function fmtShort(isoStr) { return isoStr ? isoStr.slice(5, 10).replace("-", "/") + " " + isoStr.slice(11, 16) : "—"; }
  function pt(id) { return E.byId(state.patients, id); }
  function metricMeta(k) { return S.METRICS.filter(function (m) { return m.key === k; })[0]; }
  function srcLabel(s) { return { WEARABLE: "Wearable", HOSPITAL: "Hospital", BP_CUFF: "BP cuff", OXIMETER: "Oximeter", PATIENT_REPORT: "Patient report", EDGE_IMU: "Edge IMU", CLINICIAN: "Clinician" }[s] || s; }
  var PRI_TEXT = { HIGH: "HIGH", MODERATE: "MODERATE", LOW: "LOW · routine", UNKNOWN: "UNKNOWN · verify" };
  var ICON = {
    HIGH: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 11 10H1z" fill="currentColor"/></svg>',
    MODERATE: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="1.5" y="1.5" width="9" height="9" transform="rotate(45 6 6)" fill="currentColor"/></svg>',
    LOW: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="currentColor"/></svg>',
    UNKNOWN: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  };
  function priBadge(p) { return '<span class="badge p-' + p + '">' + ICON[p] + PRI_TEXT[p] + '<span class="sr-only"> priority</span></span>'; }
  function qBadge(q) { return '<span class="badge q q-' + q + '" title="Data quality (independent of priority)">Data: ' + q + "</span>"; }
  function fratBadge(pid, withScore) {
    var r = E.fratFor(state, pid).result;
    if (!r.category) return '<span class="badge frat frat-none" title="FRAT not completed">FRAT: not done</span>';
    return '<span class="badge frat frat-' + r.category + '" title="Peninsula Health FRAT fall-risk status (clinician-completed)">FRAT ' + r.category + (withScore !== false && r.score !== null ? " · " + r.score + "/20" : "") + (r.autoHigh ? " · auto" : "") + "</span>";
  }
  function actor() {
    if (ui.role === "NURSE") return { id: ui.nurseId, role: "NURSE" };
    if (ui.role === "CAREGIVER") return { id: ui.caregiverId, role: "CAREGIVER" };
    return { id: ui.patientIdentity, role: "PATIENT" };
  }
  function dispatch(action, okMsg) {
    try {
      action.actor = action.actor || actor();
      state = E.reduce(state, action);
      E.save(storage, state);
      if (okMsg) toast(okMsg);
      render();
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    }
  }
  function toast(msg, isErr) {
    ui.toast = { msg: msg, err: !!isErr };
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { ui.toast = null; renderToast(); }, 4200);
    renderToast();
  }
  function renderToast() {
    var el = document.getElementById("toast");
    el.innerHTML = ui.toast ? '<div class="toast' + (ui.toast.err ? " error" : "") + '" role="' + (ui.toast.err ? "alert" : "status") + '">' + esc(ui.toast.msg) + "</div>" : "";
  }

  // ---------- top bar ----------
  function topbar() {
    var roles = [["NURSE", "Nurse"], ["PATIENT", "Patient"], ["CAREGIVER", "Caregiver"]];
    return '<header class="topbar">' +
      '<div class="brand"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="8" fill="#087F83"/><path d="M8 24h5v-5h5v-5h5V9h3" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="26" cy="9" r="2.4" fill="#F2B705"/></svg>' +
      '<div>SafeStep 7<small>First-week fall monitoring after discharge</small></div></div>' +
      '<span class="demo-pill" title="All data, events and messages are simulated">DEMO · FICTIONAL DATA</span>' +
      '<span class="spacer"></span>' +
      '<span class="clock" title="Fixed simulated clock">Demo clock ' + esc(fmt(state.now)) + "</span>" +
      '<div class="seg" role="group" aria-label="Demo role">' + roles.map(function (r) { return '<button data-act="role" data-v="' + r[0] + '" aria-pressed="' + (ui.role === r[0]) + '">' + r[1] + "</button>"; }).join("") + "</div>" +
      (ui.role === "NURSE" ? '<button class="btn ghost-dark" data-act="drawer">▶ Simulate event</button>' : "") +
      '<button class="btn ghost-dark" data-act="reset" title="Restore the seed fixtures">Reset demo</button>' +
      "</header>";
  }

  function rail() {
    var c = E.counts(state);
    var pending = state.fratTriggers.filter(function (t) { return t.status === "PENDING"; }).length;
    var dueReviews = state.patients.filter(function (p) { return p.day >= 7 && p.monitoring === "ACTIVE"; }).length;
    var items = [["overview", "Overview", c.HIGH ? c.HIGH : null], ["patient", "Patient detail", null], ["alerts", "Alerts", c.openAlerts], ["frat", "FRAT & enrolment", pending || null], ["reviews", "Day-7 reviews", dueReviews || null], ["audit", "Audit", null]];
    return '<nav class="rail" aria-label="Sections">' + items.map(function (it) {
      return '<button data-act="view" data-v="' + it[0] + '"' + (ui.view === it[0] ? ' aria-current="page"' : "") + ">" + it[1] + (it[2] ? '<span class="count">' + it[2] + "</span>" : "") + "</button>";
    }).join("") + '<div class="note"><b>Decision support only.</b> No diagnosis, no risk prediction, no emergency dispatch. A clinician owns every decision.</div></nav>';
  }

  // ---------- overview ----------
  function mainReason(p) {
    var a = E.activeAlerts(state, p.id)[0];
    if (a) return a.reasons[0];
    if (p.quality === "MISSING") return "No reliable current data";
    return "Stable / expected recovery in available data — routine monitoring";
  }
  function dayDots(p) {
    var h = '<span class="days" aria-label="Day ' + p.day + ' of 7">';
    for (var d = 1; d <= 7; d++) h += '<i class="' + (d < p.day ? "done" : d === p.day ? "today" : "") + '"></i>';
    return h + "</span>";
  }
  function sources(p) {
    var set = {};
    state.observations.forEach(function (o) { if (o.patientId === p.id && o.phase === "POST" && o.value !== null) set[o.source] = 1; });
    state.motionEvents.forEach(function (e) { if (e.patientId === p.id) set.EDGE_IMU = 1; });
    state.checkIns.forEach(function (c) { if (c.patientId === p.id) set.PATIENT_REPORT = 1; });
    var keys = Object.keys(set);
    return '<span class="src">' + (keys.length ? keys.map(function (k) { return "<span>" + esc(srcLabel(k)) + "</span>"; }).join("") : '<span>no current source</span>') + "</span>";
  }
  function overview() {
    var c = E.counts(state);
    var tiles = [["HIGH", "High priority", c.HIGH, "t-HIGH"], ["MODERATE", "Moderate", c.MODERATE, "t-MODERATE"], ["UNKNOWN", "Needs verification", c.UNKNOWN, "t-UNKNOWN"], ["LOW", "Routine", c.LOW, "t-LOW"], ["GAPS", "Data gaps", c.dataGaps, "t-GAPS"], ["FRATHIGH", "FRAT high risk", c.fratHigh, "t-FRAT"]];
    var rows = E.queue(state).filter(function (p) {
      if (ui.filter === "GAPS") return p.quality !== "GOOD";
      if (ui.filter === "FRATHIGH") return E.fratFor(state, p.id).result.category === "HIGH";
      if (ui.filter !== "ALL" && p.priority !== ui.filter) return false;
      return true;
    }).filter(function (p) {
      var q = ui.search.trim().toLowerCase();
      return !q || (p.name + " " + p.id + " " + p.reason).toLowerCase().indexOf(q) >= 0;
    });
    if (ui.sort === "day") rows.sort(function (a, b) { return b.day - a.day; });
    if (ui.sort === "sync") rows.sort(function (a, b) { return (a.lastSyncAt || "") < (b.lastSyncAt || "") ? -1 : 1; });
    if (ui.sort === "name") rows.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    return '<h1>Care queue</h1><p class="sub">Older adults in their first 7 days at home after discharge. Sorted HIGH → MODERATE → UNKNOWN → routine, then by FRAT fall-risk status. Counts are derived from the fictional records.</p>' +
      '<div class="tiles" role="group" aria-label="Filter by summary">' + tiles.map(function (t) {
        return '<button class="tile ' + t[3] + '" data-act="filter" data-v="' + t[0] + '" aria-pressed="' + (ui.filter === t[0]) + '"><span class="lbl">' + (ICON[t[0]] || "") + t[1] + '</span><div class="num">' + t[2] + "</div></button>";
      }).join("") + "</div>" +
      '<div class="card"><div class="toolbar"><input type="search" placeholder="Search patient, ID or reason" aria-label="Search patients" data-input="search" value="' + esc(ui.search) + '">' +
      '<label class="small muted">Sort <select data-input="sort" aria-label="Sort queue">' + [["priority", "Priority (default)"], ["day", "Day since discharge"], ["sync", "Oldest sync first"], ["name", "Name"]].map(function (o) { return '<option value="' + o[0] + '"' + (ui.sort === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>" +
      (ui.filter !== "ALL" ? '<button class="btn sm" data-act="filter" data-v="ALL">Clear filter</button>' : "") +
      '<span class="spacer" style="flex:1"></span><span class="chip sim">Simulated data</span></div>' +
      '<table class="queue"><thead><tr><th>Patient</th><th>Day</th><th>Priority</th><th>Data quality</th><th>Fall risk (FRAT)</th><th>Main reason</th><th>Last sync</th><th>Assigned</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (p) {
        return '<tr class="rowlink r-' + p.priority + '" data-act="open" data-v="' + p.id + '" tabindex="0" aria-label="Open ' + esc(p.name) + '">' +
          '<td data-label="Patient"><div><div class="pname">' + esc(p.name) + '</div><div class="small muted">' + p.id + " · " + p.age + " y · " + esc(p.reason.split("(")[0]) + "</div>" + sources(p) + "</div></td>" +
          '<td data-label="Day"><div><b>D' + p.day + "</b>/7<br>" + dayDots(p) + (p.monitoring !== "ACTIVE" ? '<div class="tiny muted">' + p.monitoring + "</div>" : "") + "</div></td>" +
          '<td data-label="Priority">' + priBadge(p.priority) + "</td>" +
          '<td data-label="Quality"><div>' + qBadge(p.quality) + '<div class="tiny muted mt-s">' + (p.deviceStatus === "CONNECTED" ? "Device connected" : p.deviceStatus === "OFFLINE" ? "Device offline" : "Device status unknown") + "</div></div></td>" +
          '<td data-label="FRAT">' + fratBadge(p.id) + "</td>" +
          '<td data-label="Reason" class="small">' + esc(mainReason(p)) + "</td>" +
          '<td data-label="Last sync" class="small">' + (p.lastSyncAt ? esc(fmtShort(p.lastSyncAt)) : '<span class="na">Never</span>') + "</td>" +
          '<td data-label="Assigned" class="small">' + esc(E.staffName(state, p.assignedNurseId)) + "</td></tr>";
      }).join("") : '<tr><td colspan="8" class="muted">No patients match this filter.</td></tr>') +
      "</tbody></table></div>" +
      '<div class="limitation mt"><b>Demo limitation.</b> Priorities are scripted examples, not clinical thresholds or predictions. The FRAT column is the clinician-completed Peninsula Health Falls Risk Assessment Tool (Stapleton et al. 2009) and is shown separately from alert priority.</div>';
  }

  // ---------- patient detail ----------
  function cell(o, phase, hl, dim) {
    var cls = (hl ? " hl" : "") + (dim ? " dim" : "") + (o && o.quality !== "GOOD" && o.value !== null ? " qcell" : "");
    if (!o || o.value === null) {
      var why = !o ? (phase === "BASELINE" && pt(ui.patientId).baselineStatus === "MISSING" ? "Baseline unavailable" : "Not measured in this phase") : "No data received";
      return '<td class="' + cls + '"><span class="na">— Unavailable</span><div class="src-line">' + why + (o ? " · expected " + esc(srcLabel(o.source)) : "") + "</div></td>";
    }
    return '<td class="' + cls + '"><span class="val">' + esc(o.value) + ' <span class="unit">' + esc(o.unit) + "</span></span>" +
      '<div class="src-line">' + esc(srcLabel(o.source)) + " · " + o.mode.toLowerCase() + (o.postDay ? " · D" + o.postDay : "") + " · " + esc(fmtShort(o.observedAt)) + (o.quality !== "GOOD" ? " · quality " + o.quality : "") + "</div></td>";
  }
  function compareTable(p) {
    var tab = ui.phaseTab;
    var rows = S.METRICS.map(function (m) {
      var b = E.phaseObs(state, p.id, m.key, "BASELINE")[0];
      var pr = E.phaseObs(state, p.id, m.key, "PRE")[0];
      var po = E.latestPost(state, p.id, m.key);
      var cb = E.comparability(b, po), cp = E.comparability(pr, po);
      var note = '<div class="cmpnote ' + cb.level + '">vs baseline: ' + esc(cb.text) + '</div><div class="cmpnote ' + cp.level + '">vs PRE: ' + esc(cp.text) + "</div>";
      if (m.key === "SKIN_TEMP") note += '<div class="cmpnote NONE">Skin ≠ body temperature; never converted</div>';
      if (m.key === "BODY_TEMP") note += '<div class="cmpnote NONE">Hospital body temperature only; not compared with skin temperature</div>';
      return '<tr><th scope="row" style="text-align:left;font-size:13px;color:var(--navy);padding:8px">' + esc(m.label) + '<div class="tiny muted" style="font-weight:400">' + esc(m.unit) + "</div></th>" +
        cell(b, "BASELINE", tab === "BASELINE", tab !== "ALL" && tab !== "BASELINE") + cell(pr, "PRE", tab === "PRE", tab !== "ALL" && tab !== "PRE") + cell(po, "POST", tab === "POST", tab !== "ALL" && tab !== "POST") + "<td>" + note + "</td></tr>";
    }).join("");
    var ph = function (k) { return state.phases.filter(function (x) { return x.patientId === p.id && x.phase === k; })[0]; };
    var pb = ph("BASELINE"), pp = ph("PRE"), po = ph("POST");
    var tabs = [["ALL", "All phases"], ["BASELINE", "Baseline · at home before admission"], ["PRE", "PRE · hospital before discharge"], ["POST", "POST · day " + p.day + " at home"]];
    var phaseInfo = {
      ALL: "Values are shown with source, mode and time. Hospital spot readings and wearable summaries are not directly equivalent.",
      BASELINE: (pb.coverage === null ? "Baseline unavailable. " : "Historical median of reviewed stable days, coverage " + Math.round(pb.coverage * 100) + "%. ") + esc(pb.assessmentContext) + " (" + fmtShort(pb.startAt) + " → " + fmtShort(pb.endAt) + ")",
      PRE: "Latest pre-discharge hospital record (spot readings, " + fmtShort(pp.startAt) + " → " + fmtShort(pp.endAt) + "). Ward measurements do not equal usual home behaviour.",
      POST: "Latest valid POST value per metric (day " + p.day + "). Expected usable-data coverage so far: " + Math.round((po.coverage || 0) * 100) + "%. BP and SpO₂ are paired-device spot readings, not continuous."
    };
    return '<div class="card"><h2>Three-phase comparison — BASELINE · PRE · POST</h2>' +
      '<div class="tabs" role="tablist">' + tabs.map(function (t) { return '<button role="tab" data-act="phasetab" data-v="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<p class="small muted" style="margin-top:0">' + phaseInfo[tab] + "</p>" +
      '<div style="overflow-x:auto"><table class="cmp"><thead><tr><th>Metric</th><th class="ph">Baseline</th><th class="ph">PRE (hospital)</th><th class="ph">POST (latest)</th><th>Comparability</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<p class="tiny muted">Motion (3-axis accelerometer m/s², gyroscope °/s) is processed on the wearable; only events are shown below. No raw IMU is uploaded in this concept.</p></div>';
  }

  function chart(p) {
    var m = metricMeta(ui.metric);
    var base = E.phaseObs(state, p.id, m.key, "BASELINE")[0];
    var pre = E.phaseObs(state, p.id, m.key, "PRE")[0];
    var post = E.phaseObs(state, p.id, m.key, "POST");
    var byDay = {};
    post.forEach(function (o) { byDay[o.postDay] = o; }); // latest per day wins (array sorted)
    var W = 620, Hh = 220, L = 46, R = 16, T = 18, B = 40;
    var slots = ["PRE", 1, 2, 3, 4, 5, 6, 7];
    var x = function (i) { return L + i * ((W - L - R) / (slots.length - 1)); };
    var vals = [];
    if (base && base.value !== null) vals.push(base.value);
    if (pre && pre.value !== null) vals.push(pre.value);
    Object.keys(byDay).forEach(function (d) { if (byDay[d].value !== null && +d <= p.day) vals.push(byDay[d].value); });
    var svg = '<svg class="chart" viewBox="0 0 ' + W + " " + Hh + '" width="100%" role="img" aria-label="' + esc(m.label) + ' by day after discharge">';
    if (!vals.length) {
      svg += '<text x="' + W / 2 + '" y="' + Hh / 2 + '" text-anchor="middle" fill="#46525C" font-size="14">No ' + esc(m.label.toLowerCase()) + " data available for this patient — nothing is drawn or assumed.</text></svg>";
      return svg;
    }
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var pad = (hi - lo) * 0.2 || Math.max(1, Math.abs(hi) * 0.05);
    lo -= pad; hi += pad;
    var y = function (v) { return T + (Hh - T - B) * (1 - (v - lo) / (hi - lo)); };
    // axes / grid
    for (var g = 0; g <= 3; g++) {
      var gv = lo + (hi - lo) * g / 3, gy = y(gv);
      svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + gy + '" y2="' + gy + '" stroke="#EBF1F3"/><text x="' + (L - 6) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="10.5" fill="#52636E">' + (Math.abs(gv) >= 100 ? Math.round(gv) : gv.toFixed(1)) + "</text>";
    }
    // discharge boundary
    var dx = (x(0) + x(1)) / 2;
    svg += '<line x1="' + dx + '" x2="' + dx + '" y1="' + T + '" y2="' + (Hh - B) + '" stroke="#087F83" stroke-dasharray="3 3"/><text x="' + (dx + 4) + '" y="' + (T + 8) + '" font-size="10.5" fill="#087F83">discharge</text>';
    // baseline reference (only when compatible with POST method)
    var refPost = post.filter(function (o) { return o.value !== null; })[0];
    if (base && base.value !== null) {
      var cmp = E.comparability(base, refPost);
      if (cmp.level !== "NONE" || !refPost) {
        svg += '<line x1="' + x(1) + '" x2="' + (W - R) + '" y1="' + y(base.value) + '" y2="' + y(base.value) + '" stroke="#12313E" stroke-dasharray="6 4" stroke-width="1.4"/>' +
          '<text x="' + (W - R) + '" y="' + (y(base.value) - 5) + '" text-anchor="end" font-size="10.5" fill="#12313E">baseline median ' + base.value + "</text>";
      }
    }
    // PRE hospital spot (distinct marker)
    if (pre && pre.value !== null) {
      var px = x(0), py = y(pre.value);
      svg += '<path d="M' + px + " " + (py - 7) + " L" + (px + 7) + " " + py + " L" + px + " " + (py + 7) + " L" + (px - 7) + " " + py + 'Z" fill="#fff" stroke="#5B4C9A" stroke-width="2"/><text x="' + (px + 10) + '" y="' + (py - 8) + '" font-size="10.5" fill="#5B4C9A">hospital spot ' + pre.value + "</text>";
    }
    // POST series — no line across gaps, nothing after current day
    var prev = null, path = "";
    for (var d = 1; d <= 7; d++) {
      var o = byDay[d];
      var cx = x(d);
      if (d > p.day) { prev = null; continue; }
      if (!o || o.value === null) {
        svg += '<text x="' + cx + '" y="' + (Hh - B - 6) + '" text-anchor="middle" font-size="10" fill="#46525C">gap</text>';
        prev = null; continue;
      }
      var cy = y(o.value);
      if (prev) path += '<line x1="' + prev[0] + '" y1="' + prev[1] + '" x2="' + cx + '" y2="' + cy + '" stroke="#087F83" stroke-width="2.4"/>';
      prev = [cx, cy];
      svg += '<circle cx="' + cx + '" cy="' + cy + '" r="4.5" fill="' + (o.quality === "GOOD" ? "#087F83" : "#fff") + '" stroke="#087F83" stroke-width="2"><title>D' + d + ": " + o.value + " " + o.unit + " (" + srcLabel(o.source) + ", " + o.mode.toLowerCase() + ", quality " + o.quality + ")</title></circle>" +
        '<text x="' + cx + '" y="' + (cy - 9) + '" text-anchor="middle" font-size="10.5" fill="#10242D">' + o.value + "</text>";
    }
    svg = svg.replace("</svg>", "") + path;
    slots.forEach(function (sl, i) {
      var future = typeof sl === "number" && sl > p.day;
      svg += '<text x="' + x(i) + '" y="' + (Hh - B + 18) + '" text-anchor="middle" font-size="11" fill="' + (future ? "#A7B3BA" : "#12313E") + '" font-weight="' + (sl === p.day ? 700 : 400) + '">' + (sl === "PRE" ? "PRE" : "D" + sl) + "</text>";
    });
    svg += '<text x="' + L + '" y="' + (Hh - 6) + '" font-size="10.5" fill="#52636E">' + esc(m.unit) + " · no threshold lines; no values invented after D" + p.day + "</text></svg>";
    return svg;
  }

  function chartCard(p) {
    var opts = S.METRICS.map(function (m) { return '<option value="' + m.key + '"' + (ui.metric === m.key ? " selected" : "") + ">" + esc(m.label) + "</option>"; }).join("");
    var note = { BODY_TEMP: "Body temperature is a hospital spot measurement only. Skin temperature is a separate wearable metric.", SKIN_TEMP: "Wearable skin temperature — not body temperature.", SPO2: "Paired oximeter spot readings (not from the wearable).", SBP: "Validated cuff spot readings — not continuous BP.", DBP: "Validated cuff spot readings — not continuous BP.", WAKE_EPISODES: "Estimated from wearable movement — not polysomnography.", SLEEP_HOURS: "Wearable estimate — not polysomnography." }[ui.metric] || "Wearable daily summary.";
    return '<div class="card mt"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Day 1–7 trend</h2><label class="small">Metric <select class="in" style="width:auto;display:inline-block" data-input="metric" aria-label="Trend metric">' + opts + "</select></label></div>" +
      '<p class="small muted">' + note + ' Filled dot = good quality; hollow = impaired quality. Dashed line = baseline median, drawn only for a comparable method.</p><div class="chart-wrap">' + chart(p) + "</div></div>";
  }

  function timelineStrip(p) {
    var h = '<div class="timeline" aria-label="Recovery timeline">';
    var base = state.phases.filter(function (x) { return x.patientId === p.id && x.phase === "BASELINE"; })[0];
    h += '<div class="tl base"><b>BASELINE</b>' + (p.baselineStatus === "MISSING" ? '<span class="na">unavailable</span>' : "home, " + (base.coverage !== null ? Math.round(base.coverage * 100) + "% cover" : "")) + "</div>";
    h += '<div class="tl pre"><b>PRE</b>hospital<br><span class="tiny">' + fmtShort(p.dischargeAt).split(" ")[0] + "</span></div>";
    for (var d = 1; d <= 7; d++) {
      var cls = d < p.day ? "past" : d === p.day ? "today" : "future";
      var dayStart = Date.parse(p.dischargeAt) + (d - 1) * S.D, dayEnd = dayStart + S.D;
      var marks = "";
      state.motionEvents.forEach(function (e) { var t = Date.parse(e.observedAt); if (e.patientId === p.id && e.kind === "POSSIBLE_FALL" && t >= dayStart && t < dayEnd) marks += '<span class="mk ' + (e.delivery === "BUFFERED" ? "buf" : "fall") + '" title="' + (e.delivery === "BUFFERED" ? "Buffered on device, not yet received" : "Possible fall event") + '">' + (e.delivery === "BUFFERED" ? "buffered" : "IMU") + "</span>"; });
      state.checkIns.forEach(function (c) { var t = Date.parse(c.time); if (c.patientId === p.id && t >= dayStart && t < dayEnd) marks += '<span class="mk ci" title="Patient check-in">CI</span>'; });
      var any = state.observations.some(function (o) { return o.patientId === p.id && o.phase === "POST" && o.postDay === d && o.value !== null; });
      if (d <= p.day && !any) marks += '<span class="mk gap">no data</span>';
      h += '<div class="tl ' + cls + (d === 1 ? " discharge" : "") + '"><b>D' + d + (d === p.day ? " · today" : "") + (d === 7 ? " · review" : "") + '</b><div class="marks">' + marks + "</div></div>";
    }
    return h + "</div>";
  }

  function alertCard(a, compact) {
    var p = pt(a.patientId);
    var evid = a.evidenceIds.map(function (id) {
      var o = E.byId(state.observations, id), me = E.byId(state.motionEvents, id), ci = E.byId(state.checkIns, id);
      if (o) return "<li>" + esc(metricMeta(o.metric).label) + " " + esc(o.value) + " " + esc(o.unit) + " — " + esc(srcLabel(o.source)) + ", observed " + esc(fmtShort(o.observedAt)) + ", received " + esc(fmtShort(o.receivedAt)) + "</li>";
      if (me) return '<li><span class="chip sim">Simulated edge event</span> ' + esc(me.kind.replace("_", " ").toLowerCase()) + " · model " + me.modelVersion + " · observed " + esc(fmtShort(me.observedAt)) + " · received " + (me.receivedAt ? esc(fmtShort(me.receivedAt)) : "<b>not yet (buffered)</b>") + " · quality " + me.quality + "</li>";
      if (ci) return "<li>Patient check-in " + esc(fmtShort(ci.time)) + ": " + esc(ci.symptoms.join(", ") || (ci.reportedFall ? "reported fall" : ci.helpRequest ? "help request" : "no symptoms")) + (ci.note ? " — “" + esc(ci.note) + "”" : "") + "</li>";
      return "<li>" + esc(id) + "</li>";
    }).join("");
    var kindLabel = { POSSIBLE_FALL: "Simulated edge event · possible fall", TREND_CONCERN: "Simulated trend review · concern", HELP_REQUEST: "Patient report · help / fall", DATA_VERIFICATION: "Data verification" }[a.type];
    var reqs = state.requests.filter(function (r) { return r.alertId === a.id; });
    var resolved = a.status === "RESOLVED";
    var nurse = ui.role === "NURSE";
    var b = '<article class="alert-card a-' + a.priority + (resolved ? " resolved" : "") + '" aria-label="' + a.priority + ' alert for ' + esc(p.name) + '">' +
      '<div class="row" style="justify-content:space-between"><div class="row">' + priBadge(a.priority) + qBadge(a.quality) + '<span class="status">' + a.status + "</span></div>" +
      '<span class="chip sim">' + kindLabel + "</span></div>" +
      (compact ? '<div class="mt-s"><b>' + esc(p.name) + "</b> · " + p.id + " · D" + p.day + "</div>" : "") +
      '<h3 class="mt-s">Why flagged</h3><ul>' + a.reasons.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>" +
      (evid ? '<details><summary class="small"><b>Evidence & provenance</b> (' + a.evidenceIds.length + ")</summary><ul>" + evid + "</ul></details>" : '<p class="small muted">No sensor evidence — absence of data is shown, not assumed normal.</p>') +
      '<dl class="kv mt-s"><dt>Suggested review</dt><dd>' + esc(a.reviewAction) + "</dd><dt>Owner</dt><dd>" + (a.owner ? esc(E.staffName(state, a.owner)) : "Unassigned") + "</dd><dt>Incident</dt><dd>" + esc(a.incidentId) + " · created " + esc(fmtShort(a.createdAt)) + " · updated " + esc(fmtShort(a.updatedAt)) + "</dd>" +
      (a.disposition ? "<dt>Disposition</dt><dd>" + esc(a.disposition) + "</dd>" : "") + "</dl>" +
      (reqs.length ? '<div class="mt-s small">' + reqs.map(function (r) { return "Caregiver request → " + esc(E.staffName(state, r.caregiverId)) + ": <b>" + r.status + "</b>" + (r.response ? " — “" + esc(r.response) + "”" : "") + ' <span class="muted">(not a safety clearance)</span>'; }).join("<br>") + "</div>" : "") +
      (nurse && !resolved ? '<div class="actions">' +
        (a.status === "NEW" ? '<button class="btn primary sm" data-act="ack" data-v="' + a.id + '">Acknowledge</button>' : "") +
        '<button class="btn sm" data-act="modal" data-kind="ASSIGN" data-v="' + a.id + '">Assign</button>' +
        '<button class="btn sm" data-act="modal" data-kind="CONTACT" data-v="' + a.id + '">Log contact</button>' +
        '<button class="btn sm" data-act="modal" data-kind="ESCALATE" data-v="' + a.id + '">Escalate</button>' +
        '<button class="btn sm" data-act="modal" data-kind="OVERRIDE" data-v="' + a.id + '">Override priority</button>' +
        (p.consentCaregiverId ? '<button class="btn sm" data-act="modal" data-kind="REQUEST_CAREGIVER" data-v="' + a.id + '">Ask caregiver</button>' : '<button class="btn sm" disabled title="No caregiver consent recorded">Ask caregiver (no consent)</button>') +
        '<button class="btn sm" data-act="modal" data-kind="RESOLVE" data-v="' + a.id + '">Resolve…</button></div>' : "") +
      "</article>";
    return b;
  }

  function fratCard(p) {
    var f = E.fratFor(state, p.id), r = f.result, a = f.assessment;
    var trig = state.fratTriggers.filter(function (t) { return t.patientId === p.id && t.status === "PENDING"; });
    return '<div class="card mt"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Fall-risk status (FRAT)</h2>' + fratBadge(p.id) + "</div>" +
      (a ? '<p class="small muted">' + esc(a.phase === "PRE" ? "Pre-discharge" : "Post-discharge re-assessment") + " by " + esc(E.staffName(state, a.clinicianId)) + ", " + esc(fmtShort(a.assessedAt)) + "</p>" +
        '<ul class="small" style="margin:4px 0 0 18px;padding:0">' + F.ITEMS.map(function (it) {
          var opt = it.options.filter(function (o) { return o.score === a.part1[it.key]; })[0];
          return "<li>" + esc(it.label) + ": " + esc(opt ? opt.text : "—") + " (<b>" + (opt ? opt.score : "—") + "</b>)</li>";
        }).join("") + "</ul>" +
        '<p class="small" style="margin:6px 0 0">' + r.reasons.map(esc).join("<br>") + "</p>" : '<p class="small">No FRAT recorded.</p>') +
      (trig.length ? '<div class="limitation mt-s"><div><b>FRAT automatic-high criterion reported:</b> dizziness (patient check-in ' + esc(fmtShort(trig[0].time)) + "). A clinician must confirm before the FRAT status changes." +
        (ui.role === "NURSE" ? '<div class="actions"><button class="btn sm primary" data-act="modal" data-kind="FRAT_CONFIRM" data-v="' + trig[0].id + '">Confirm criterion</button><button class="btn sm" data-act="modal" data-kind="FRAT_DISMISS" data-v="' + trig[0].id + '">Not confirmed</button></div>' : "") + "</div></div>" : "") +
      '<div class="actions"><button class="btn sm" data-act="gofrat" data-v="' + p.id + '">Open FRAT form</button></div>' +
      '<p class="tiny muted">FRAT category supports care planning; it is not the alert priority and not a prediction for this individual.</p></div>';
  }

  function contextCard(p) {
    var cg = p.consentCaregiverId ? E.staffName(state, p.consentCaregiverId) + " (consented)" : "No caregiver consent";
    var pb = state.phases.filter(function (x) { return x.patientId === p.id && x.phase === "BASELINE"; })[0];
    return '<div class="card mt"><h2>Discharge context & plan</h2><dl class="kv">' +
      "<dt>Admission</dt><dd>" + esc(p.reason) + "</dd><dt>Discharged</dt><dd>" + esc(fmt(p.dischargeAt)) + "</dd>" +
      "<dt>Assessment</dt><dd>" + esc(p.assessmentSummary) + "</dd>" +
      "<dt>Medication change</dt><dd>" + (p.medicationChange ? "⚑ " + esc(p.medicationChange) : "None recorded") + "</dd>" +
      "<dt>Mobility plan</dt><dd>" + esc(p.mobilityPlan) + "</dd><dt>Care plan</dt><dd>" + esc(p.carePlan) + "</dd>" +
      "<dt>Baseline</dt><dd>" + (p.baselineStatus === "MISSING" ? '<b>Baseline unavailable</b> — use discharge context and clinician review; provisional home reference only from reviewed stable data.' : esc(p.baselineStatus) + " · coverage " + (pb.coverage !== null ? Math.round(pb.coverage * 100) + "%" : "—")) + "</dd>" +
      "<dt>Caregiver</dt><dd>" + esc(cg) + "</dd><dt>Monitoring</dt><dd>" + esc(p.monitoring) + "</dd></dl></div>";
  }

  function connectivityCard(p) {
    var buffered = state.motionEvents.filter(function (e) { return e.patientId === p.id && e.delivery === "BUFFERED"; });
    var posts = state.observations.filter(function (o) { return o.patientId === p.id && o.phase === "POST" && (o.postDay || 0) <= p.day; });
    var valid = posts.filter(function (o) { return o.value !== null; }).length;
    return '<div class="card mt"><h2>Connectivity & data quality</h2><dl class="kv">' +
      "<dt>Device</dt><dd>" + esc(p.deviceStatus) + "</dd><dt>Quality</dt><dd>" + qBadge(p.quality) + "</dd>" +
      "<dt>Last sync</dt><dd>" + (p.lastSyncAt ? esc(fmt(p.lastSyncAt)) : "Never received") + "</dd>" +
      "<dt>Valid / expected</dt><dd>" + valid + " / " + posts.length + " POST readings received so far</dd>" +
      "<dt>Local buffer</dt><dd>" + (buffered.length ? "<b>" + buffered.length + " event(s) held on device (concept) — not received by the care service</b>" : p.deviceStatus === "OFFLINE" ? "Unknown while offline — events may be held locally" : "Nothing pending") + "</dd></dl>" +
      '<p class="tiny muted">Not “always connected”: gaps are shown, never filled. Urgent alerts stay active when the device goes offline.</p></div>';
  }

  function eventsCard(p) {
    var evs = state.motionEvents.filter(function (e) { return e.patientId === p.id; }).map(function (e) { return { t: e.observedAt, h: '<span class="chip sim">Edge IMU</span> ' + (e.kind === "POSSIBLE_FALL" ? "<b>Possible fall (simulated)</b>" : "Ordinary motion") + '<div class="tiny muted">observed ' + fmtShort(e.observedAt) + " · received " + (e.receivedAt ? fmtShort(e.receivedAt) : "— buffered") + " · " + e.delivery + " · id " + e.id + "</div>" }; })
      .concat(state.checkIns.filter(function (c) { return c.patientId === p.id; }).map(function (c) { return { t: c.time, h: '<span class="chip">Check-in</span> ' + esc(c.reportedFall ? "Reported a fall" : c.helpRequest ? "Asked for help" : (c.symptoms.join(", ") || "No symptoms")) + (c.note ? " — “" + esc(c.note) + "”" : "") + '<div class="tiny muted">' + fmtShort(c.time) + "</div>" }; }))
      .sort(function (a, b) { return a.t < b.t ? 1 : -1; });
    return '<div class="card mt"><h2>Motion events & check-ins</h2>' + (evs.length ? evs.map(function (e) { return '<div class="evt"><div>' + e.h + "</div></div>"; }).join("") : '<p class="small muted">None recorded.</p>') + "</div>";
  }

  function patientDetail() {
    var p = pt(ui.patientId);
    var active = E.activeAlerts(state, p.id);
    var resolved = state.alerts.filter(function (a) { return a.patientId === p.id && a.status === "RESOLVED"; });
    return '<button class="back" data-act="view" data-v="overview">← Back to queue</button>' +
      '<div class="card"><div class="phead"><div><h1>' + esc(p.name) + ' <span class="muted" style="font-weight:400;font-size:16px">' + p.id + " · " + p.age + " y</span></h1>" +
      '<div class="small muted">' + esc(p.reason) + "</div>" +
      '<div class="meta">' + priBadge(p.priority) + qBadge(p.quality) + fratBadge(p.id) + '<span class="status">Day ' + p.day + " of 7</span>" + '<span class="chip">Device ' + p.deviceStatus.toLowerCase() + "</span>" + '<span class="chip">Last sync ' + (p.lastSyncAt ? fmtShort(p.lastSyncAt) : "never") + "</span>" + '<span class="chip">Nurse ' + esc(E.staffName(state, p.assignedNurseId)) + "</span></div></div>" +
      '<label class="small">Patient <select class="in" style="width:auto" data-input="patient" aria-label="Choose patient">' + state.patients.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.id ? " selected" : "") + ">" + x.id + " " + esc(x.name) + "</option>"; }).join("") + "</select></label></div>" +
      timelineStrip(p) + "</div>" +
      '<div class="grid cols-2 mt"><div>' + compareTable(p) + chartCard(p) + eventsCard(p) + "</div>" +
      "<div><h2>Alerts</h2>" + (active.length ? active.map(function (a) { return alertCard(a); }).join("") : '<div class="card small">No active alert. Routine monitoring — no interruptive alert. ' + (p.quality !== "GOOD" ? "<b>Data quality is " + p.quality + "; verify.</b>" : "") + "</div>") +
      (resolved.length ? '<details class="mt-s"><summary class="small">Resolved (' + resolved.length + ")</summary>" + resolved.map(function (a) { return alertCard(a); }).join("") + "</details>" : "") +
      fratCard(p) + connectivityCard(p) + contextCard(p) + "</div></div>";
  }

  // ---------- alerts list ----------
  function alertsView() {
    var list = state.alerts.slice().sort(function (a, b) {
      var ra = a.status === "RESOLVED" ? 9 : E.RANK[a.priority], rb = b.status === "RESOLVED" ? 9 : E.RANK[b.priority];
      return ra - rb || (a.updatedAt < b.updatedAt ? 1 : -1);
    });
    return "<h1>Alerts</h1><p class=\"sub\">Grouped by incident. HIGH alerts stay visible until a clinician resolves them with a disposition — never auto-closed or silently downgraded.</p>" +
      '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(380px,100%),1fr))">' + list.map(function (a) { return alertCard(a, true); }).join("") + "</div>";
  }

  // ---------- FRAT / enrolment ----------
  function fratDraftFor(pid) {
    if (ui.fratDraft && ui.fratDraft.patientId === pid) return ui.fratDraft;
    var a = E.fratFor(state, pid).assessment;
    ui.fratDraft = { patientId: pid, part1: a ? Object.assign({}, a.part1) : {}, amts: a ? a.amts : "", autoHigh: a ? Object.assign({}, a.autoHigh) : {}, checklist: a ? Object.assign({}, a.checklist) : {} };
    return ui.fratDraft;
  }
  function fratView() {
    var p = pt(ui.fratPatient), d = fratDraftFor(p.id), r = F.scoreFrat(d.part1, d.autoHigh);
    var hist = state.fratAssessments.filter(function (f) { return f.patientId === p.id; }).sort(function (a, b) { return a.assessedAt < b.assessedAt ? 1 : -1; });
    var trig = state.fratTriggers.filter(function (t) { return t.patientId === p.id; });
    var sources = {};
    state.observations.forEach(function (o) { if (o.patientId === p.id) sources[srcLabel(o.source) + " (" + o.mode.toLowerCase() + ")"] = 1; });
    return "<h1>FRAT & enrolment</h1><p class=\"sub\">Fall-risk categorisation follows the Peninsula Health Falls Risk Assessment Tool (FRAT): Part 1 score → Low 5–11 · Medium 12–15 · High 16–20; any automatic-high criterion → HIGH. The clinician completes the form; SafeStep 7 only adds up the printed scores.</p>" +
      '<div class="row" style="margin-bottom:12px"><label class="small">Patient <select class="in" style="width:auto" data-input="fratpatient">' + state.patients.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.id ? " selected" : "") + ">" + x.id + " " + esc(x.name) + "</option>"; }).join("") + "</select></label>" + fratBadge(p.id) + '<span class="muted small">saved status</span></div>' +
      '<div class="grid cols-2"><form class="card frat-form" data-form="frat" onsubmit="return false"><h2>Part 1 — Fall risk status</h2>' +
      F.ITEMS.map(function (it) {
        return '<fieldset><legend>' + esc(it.label) + '</legend><div class="tiny muted" style="margin-bottom:4px">' + esc(it.hint) + "</div>" +
          (it.key === "cognitive" ? '<label class="small" style="display:flex;gap:8px;align-items:center;margin-bottom:4px">AMTS (/10) <input class="in" style="width:80px" type="number" min="0" max="10" data-frat="amts" value="' + esc(d.amts === null ? "" : d.amts) + '"> <span class="tiny muted">sets the level below</span></label>' : "") +
          it.options.map(function (o) { return '<label class="opt"><input type="radio" name="' + it.key + '" data-frat="part1" data-key="' + it.key + '" value="' + o.score + '"' + (d.part1[it.key] === o.score ? " checked" : "") + "> " + esc(o.text) + '<span class="score">' + o.score + "</span></label>"; }).join("") + "</fieldset>";
      }).join("") +
      '<fieldset><legend>Automatic high risk status</legend><div class="tiny muted">If ticked, status is HIGH regardless of score.</div>' + F.AUTO_HIGH.map(function (a) { return '<label class="opt"><input type="checkbox" data-frat="auto" data-key="' + a.key + '"' + (d.autoHigh[a.key] ? " checked" : "") + "> " + esc(a.text) + "</label>"; }).join("") + "</fieldset>" +
      '<div class="frat-total" aria-live="polite"><div><div class="tiny" style="color:#A9CFD2">RISK SCORE</div><div class="big">' + (r.score === null ? "—" : r.score) + '<span style="font-size:15px">/20</span></div></div><div><div class="bands">' +
      F.BANDS.map(function (b) { return '<span class="' + (r.band === b.category ? "on" : "") + '">' + b.category + " " + b.min + "–" + b.max + "</span>"; }).join("") + '</div><div class="mt-s">Fall risk status: <b style="font-size:18px">' + (r.category || "incomplete") + "</b>" + (r.autoHigh ? " (automatic high)" : "") + (r.category === "HIGH" ? ' <span class="tiny">→ commence falls alert / care-plan flag</span>' : "") + "</div>" + (r.complete ? "" : '<div class="tiny">Missing: ' + esc(r.missing.join(", ")) + "</div>") + "</div></div>" +
      '<h2 class="mt">Part 2 — Risk factor checklist</h2><div class="check-grid">' + F.CHECKLIST.map(function (c) { return '<label><input type="checkbox" data-frat="check" data-key="' + c.key + '"' + (d.checklist[c.key] ? " checked" : "") + "> <span><b>" + esc(c.label) + "</b> — " + esc(c.text) + "</span></label>"; }).join("") + "</div>" +
      '<label class="f" for="frat-reason">Reason / context (required)</label><textarea class="in" id="frat-reason" data-frat="reason" placeholder="e.g. Re-assessed at home visit day 3">' + esc(d.reason || "") + "</textarea>" +
      '<div class="actions"><button class="btn primary" data-act="fratsave"' + (ui.role !== "NURSE" ? " disabled" : "") + ">Record FRAT (clinician)</button><button class=\"btn\" data-act=\"fratrevert\">Revert to saved</button></div></form>" +
      '<div><div class="card"><h2>Enrolment record</h2><dl class="kv"><dt>Eligibility</dt><dd>Older adult (65+) selected by discharge clinician for enhanced first-week fall-prevention follow-up</dd>' +
      "<dt>Consent</dt><dd>Monitoring consent recorded (simulated)" + (p.consentCaregiverId ? "; caregiver " + esc(E.staffName(state, p.consentCaregiverId)) + " consented for updates" : "; no caregiver sharing") + "</dd>" +
      "<dt>Baseline</dt><dd>" + (p.baselineStatus === "MISSING" ? "<b>Unavailable</b> — no fabricated baseline" : esc(p.baselineStatus)) + "</dd>" +
      "<dt>Data sources</dt><dd>" + (Object.keys(sources).map(esc).join(", ") || "None yet") + "</dd>" +
      "<dt>Response pathway</dt><dd>Home-care nurse queue (daytime, per local protocol). Emergencies: patient/family contact emergency services directly.</dd><dt>Review</dt><dd>Day 7 — extend, finish or hand over</dd></dl></div>" +
      '<div class="card mt"><h2>FRAT history</h2>' + (hist.length ? hist.map(function (h) { var rr = F.scoreFrat(h.part1, h.autoHigh); return '<div class="evt"><div><b>' + rr.category + "</b> · score " + rr.score + "/20" + (rr.autoHigh ? " · automatic high" : "") + '<div class="tiny muted">' + h.phase + " · " + esc(E.staffName(state, h.clinicianId)) + " · " + fmtShort(h.assessedAt) + " · " + esc(h.note) + "</div></div></div>"; }).join("") : '<p class="small">None</p>') + "</div>" +
      '<div class="card mt"><h2>Triggers from home</h2>' + (trig.length ? trig.map(function (t) { return '<div class="evt"><div>Dizziness reported (' + t.source.replace("_", " ").toLowerCase() + ") · <b>" + t.status + '</b><div class="tiny muted">' + fmtShort(t.time) + "</div>" + (t.status === "PENDING" && ui.role === "NURSE" ? '<div class="actions"><button class="btn sm primary" data-act="modal" data-kind="FRAT_CONFIRM" data-v="' + t.id + '">Confirm</button><button class="btn sm" data-act="modal" data-kind="FRAT_DISMISS" data-v="' + t.id + '">Not confirmed</button></div>' : "") + "</div></div>"; }).join("") : '<p class="small muted">A patient-reported dizziness check-in creates a FRAT automatic-high trigger for clinician confirmation.</p>') + "</div>" +
      '<div class="card mt small"><b>Source.</b> Peninsula Health FRAT; Stapleton C, et al. Four-item fall risk screening tool for subacute and residential aged care. <i>Australas J Ageing</i> 2009;28(3):139–143. AMTS: Hodkinson HM. <i>Age Ageing</i> 1972;1(4):233–238.</div></div></div>';
  }

  // ---------- day-7 reviews ----------
  function reviewsView() {
    return "<h1>Day-7 reviews</h1><p class=\"sub\">The clinician decides to extend, finish or hand over. Monitoring never stops automatically and unresolved alerts stay open.</p>" +
      '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr))">' + state.patients.map(function (p) {
        var act = E.activeAlerts(state, p.id);
        var revs = state.reviews.filter(function (r) { return r.patientId === p.id; });
        return '<div class="card"><div class="row" style="justify-content:space-between"><b>' + esc(p.name) + " · " + p.id + '</b><span class="status">D' + p.day + "/7 · " + p.monitoring + "</span></div>" +
          '<div class="row mt-s">' + priBadge(p.priority) + qBadge(p.quality) + fratBadge(p.id) + "</div>" +
          '<p class="small">' + (p.day >= 7 ? "<b>Review due.</b> " : "Review on day 7 (" + (7 - p.day) + " day(s) left). ") + act.length + " open alert(s)" + (act.some(function (a) { return a.priority === "HIGH"; }) ? " — <b>including HIGH; it stays open after any decision</b>" : "") + ".</p>" +
          (revs.length ? revs.map(function (r) { return '<div class="tiny muted">' + r.decision + " by " + esc(r.clinicianId) + " · " + fmtShort(r.time) + " — " + esc(r.reason) + "</div>"; }).join("") : "") +
          '<div class="actions"><button class="btn sm' + (p.day >= 7 ? " primary" : "") + '" data-act="modal" data-kind="REVIEW" data-v="' + p.id + '"' + (ui.role !== "NURSE" ? " disabled" : "") + ">Record decision</button>" +
          (p.day < 7 ? '<button class="btn sm" data-act="sim" data-scn="DAY7" data-v="' + p.id + '">Presenter: jump to day 7</button>' : "") + "</div></div>";
      }).join("") + "</div>";
  }

  // ---------- audit ----------
  function auditView() {
    var rows = state.audit.slice().reverse();
    return "<h1>Audit</h1><p class=\"sub\">Chronology of clinical actions, overrides, simulations and resets. All entries are simulated; no notification was sent anywhere.</p>" +
      '<div class="card" style="overflow-x:auto"><table class="queue"><thead><tr><th>Time</th><th>Actor</th><th>Patient</th><th>Action</th><th>Before → after</th><th>Reason</th></tr></thead><tbody>' +
      rows.map(function (a) {
        return '<tr><td data-label="Time" class="small">' + fmtShort(a.time) + '</td><td data-label="Actor" class="small">' + esc(E.staffName(state, a.actorId)) + '<div class="tiny muted">' + a.role + '</div></td><td data-label="Patient" class="small">' + esc(a.patientId) + (a.alertId ? '<div class="tiny muted">' + esc(a.alertId) + "</div>" : "") +
          '</td><td data-label="Action"><span class="status">' + esc(a.action) + '</span></td><td data-label="Change" class="tiny"><code>' + esc(JSON.stringify(a.before)) + "</code> → <code>" + esc(JSON.stringify(a.after)) + '</code></td><td data-label="Reason" class="small">' + esc(a.reason || "—") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  // ---------- patient mobile ----------
  var EMERGENCY = "This simulation does not contact a care team or emergency service. In an emergency, contact local emergency services directly.";
  function patientView() {
    var p = pt(ui.patientIdentity);
    var scr = ui.patientScreen, body = "";
    if (scr === "home") {
      body = '<div class="status-line"><span class="dot ' + (p.deviceStatus === "CONNECTED" ? "on" : "off") + '"></span>Wristband ' + (p.deviceStatus === "CONNECTED" ? "connected" : p.deviceStatus === "OFFLINE" ? "not connected" : "status unknown") + "</div>" +
        '<button class="big-btn" data-act="pscreen" data-v="checkin"><span class="ico">✓</span>How are you feeling?<br></button>' +
        '<button class="big-btn help" data-act="pconfirm" data-v="help"><span class="ico">☎</span>I need help</button>' +
        '<button class="big-btn fall" data-act="pconfirm" data-v="fall"><span class="ico">!</span>I have fallen</button>' +
        '<button class="big-btn" data-act="pscreen" data-v="reading"><span class="ico">♥</span>BP / oximeter reading</button>' +
        '<button class="big-btn" data-act="pscreen" data-v="device"><span class="ico">⌁</span>Device status</button>' +
        '<button class="big-btn" data-act="pscreen" data-v="plan"><span class="ico">☰</span>My care plan & contacts</button>';
    } else if (scr === "checkin") {
      var opts = ["Dizzy", "Unsteady on feet", "Nearly fell", "Very tired", "Other symptom"];
      body = "<h2>How are you feeling today?</h2><p>Tick anything that applies.</p>" + opts.map(function (o, i) { return '<label class="check-opt"><input type="checkbox" data-ck="' + i + '" value="' + esc(o) + '"> ' + esc(o) + "</label>"; }).join("") +
        '<label class="f" for="ck-note" style="font-size:16px">Anything else? (optional)</label><textarea class="in" id="ck-note" style="font-size:16px"></textarea>' +
        '<button class="big-btn mt" style="background:var(--teal);color:#fff;border-color:var(--teal)" data-act="pconfirm" data-v="checkin">Send check-in</button><button class="btn" data-act="pscreen" data-v="home">← Back</button>';
    } else if (scr === "reading") {
      body = "<h2>Enter a reading (simulated)</h2><p class=\"small\">From your paired upper-arm cuff or finger oximeter. No advice is given on the numbers.</p>" +
        '<label class="f">Device<select class="in" id="rd-src" style="font-size:17px"><option value="BP_CUFF">Blood pressure cuff</option><option value="OXIMETER">Finger oximeter</option></select></label>' +
        '<label class="f">Systolic (mmHg)<input class="in" id="rd-sbp" inputmode="numeric" style="font-size:17px"></label><label class="f">Diastolic (mmHg)<input class="in" id="rd-dbp" inputmode="numeric" style="font-size:17px"></label>' +
        '<label class="f">SpO₂ (%) — oximeter only<input class="in" id="rd-spo2" inputmode="numeric" style="font-size:17px"></label><label class="f">Pulse (bpm)<input class="in" id="rd-pulse" inputmode="numeric" style="font-size:17px"></label>' +
        '<button class="big-btn mt" style="background:var(--teal);color:#fff;border-color:var(--teal)" data-act="pconfirm" data-v="reading">Save reading</button><button class="btn" data-act="pscreen" data-v="home">← Back</button>';
    } else if (scr === "device") {
      body = "<h2>Device status</h2>" + '<div class="status-line"><span class="dot ' + (p.deviceStatus === "CONNECTED" ? "on" : "off") + '"></span>Wristband: ' + p.deviceStatus.toLowerCase() + "</div>" +
        "<p>Last sent: " + (p.lastSyncAt ? fmt(p.lastSyncAt) : "nothing received yet") + "</p><p>Please wear the band day and night and keep your phone/hub nearby and charged.</p>" + '<button class="btn" data-act="pscreen" data-v="home">← Back</button>';
    } else if (scr === "plan") {
      body = "<h2>My care plan</h2><p>" + esc(p.mobilityPlan) + "</p><p class=\"small\">" + esc(p.carePlan) + "</p><p><b>Home-care nurse:</b> " + esc(E.staffName(state, p.assignedNurseId)) + " (demo contact, daytime)</p>" + '<button class="btn" data-act="pscreen" data-v="home">← Back</button>';
    } else if (scr === "confirm") {
      var d = ui.patientDraft;
      var label = { help: "Send “I need help”?", fall: "Report that you have fallen?", checkin: "Send your check-in?", reading: "Save this reading?" }[d.kind];
      body = "<h2>" + label + '</h2><p>Please confirm.</p><button class="big-btn" style="background:var(--teal);color:#fff;border-color:var(--teal)" data-act="psubmit">Yes, send</button><button class="big-btn" data-act="pscreen" data-v="home">No, go back</button>';
    } else if (scr === "done") {
      body = '<div class="ok-box" role="status"><b>Recorded in demo.</b><br>No real assistance dispatched.</div><p>' + esc(ui.patientDraft && ui.patientDraft.msg || "") + '</p><button class="big-btn" data-act="pscreen" data-v="home">Back to start</button>';
    }
    return '<h1>Patient app</h1><p class="sub">Elderly-friendly check-in (≥48 px controls). Choose which fictional patient is using it.</p>' +
      '<label class="small">Demo identity <select class="in" style="width:auto" data-input="pident">' + state.patients.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.id ? " selected" : "") + ">" + x.id + " " + esc(x.name) + "</option>"; }).join("") + "</select></label>" +
      '<div class="mobile-stage"><div class="phone"><div class="ph-top"><div class="tiny" style="color:#A9CFD2">SafeStep 7 · DEMO</div><h2>Hello, ' + esc(p.name.split(" ")[0]) + '</h2><div class="small">Day ' + p.day + " at home</div></div>" +
      '<div class="ph-body">' + body + '<div class="emerg mt" role="note">' + EMERGENCY + "</div></div></div>" +
      '<div class="side-note card small"><h3>What this screen does</h3><p>Check-ins, help requests, fall reports and readings flow straight into the nurse queue (try it, then switch to <b>Nurse</b>).</p><p>No risk score, probability, diagnosis or medical instruction is ever shown to the patient.</p></div></div>';
  }

  // ---------- caregiver mobile ----------
  function caregiverView() {
    var cg = E.byId(state.staff, ui.caregiverId);
    var reqs = state.requests.filter(function (r) { return r.caregiverId === ui.caregiverId; });
    var shared = state.patients.filter(function (p) { return p.consentCaregiverId === ui.caregiverId; });
    return '<h1>Caregiver app</h1><p class="sub">Consent-scoped view. Only Sofia L. (P003) has shared updates with C001; no other patient, no diagnosis, no alert closure.</p>' +
      '<div class="mobile-stage"><div class="phone"><div class="ph-top"><div class="tiny" style="color:#A9CFD2">SafeStep 7 · DEMO · family</div><h2>Hello, ' + esc(cg.name) + '</h2><div class="small">Sharing with you: ' + shared.map(function (p) { return esc(p.name); }).join(", ") + "</div></div>" +
      '<div class="ph-body">' + (reqs.length ? reqs.slice().reverse().map(function (r) {
        return '<div class="card" style="margin-bottom:12px"><div class="small muted">' + fmt(r.time) + " · from home-care nurse</div><p><b>" + esc(r.message) + "</b></p>" +
          (r.status === "PENDING" ? '<label class="f" for="cg-' + r.id + '" style="font-size:15px">Note to nurse (optional)</label><textarea class="in" id="cg-' + r.id + '"></textarea><button class="big-btn mt" style="background:var(--teal);color:#fff;border-color:var(--teal)" data-act="cgrespond" data-v="' + r.id + '" data-acc="1">I can help</button><button class="big-btn" data-act="cgrespond" data-v="' + r.id + '" data-acc="0">I can’t right now</button>'
            : '<div class="ok-box">You answered: <b>' + (r.status === "ACCEPTED" ? "I can help" : "I can’t right now") + "</b>" + (r.response ? "<br>“" + esc(r.response) + "”" : "") + "<br><span class=\"small\">Shared with the nurse. The nurse remains responsible for care.</span></div>") + "</div>";
      }).join("") : '<p>No requests right now.</p><p class="small muted">Requests appear when the nurse asks for your help with a consented update.</p>') +
      '<div class="emerg mt">Your reply is not a safety check or clinical clearance. ' + EMERGENCY + "</div></div></div></div>";
  }

  // ---------- drawer & modal ----------
  function drawer() {
    if (!ui.drawer || ui.role !== "NURSE") return "";
    var scn = [["STABLE", "Simulate stable", "Routine data; no interruptive alert; existing alerts untouched"], ["CONCERN", "Simulate concern", "Scripted trend review → MODERATE"], ["FALL", "Simulate possible fall", "Edge IMU event → HIGH (buffered if offline)"], ["OFFLINE", "Simulate offline", "Quality MISSING; UNKNOWN only if no HIGH"],
      ["FALL_OFFLINE", "Fall, then offline", "HIGH is retained with MISSING quality"], ["MISSING_BASELINE", "Missing baseline", "Baseline nulled — never substituted"], ["DELAYED_EVENT", "Replay delayed event", "Deliver buffered event (original time kept) or dedupe a replay"], ["RECONNECT", "Reconnect device", "Restores connection; alerts stay open"], ["DAY7", "Jump to day 7", "Day-7 review due"]];
    return '<div class="backdrop" data-act="closedrawer" style="background:rgba(16,36,45,.25);z-index:45;padding:0"></div><aside class="drawer" role="dialog" aria-label="Simulation controls"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Presenter simulation</h2><button class="btn sm" data-act="closedrawer">Close</button></div>' +
      '<p class="small muted">Scripted, deterministic events. No model, hardware or network is used.</p><label class="f">Patient<select class="in" data-input="simpatient">' + state.patients.map(function (x) { return '<option value="' + x.id + '"' + (x.id === ui.simPatient ? " selected" : "") + ">" + x.id + " " + esc(x.name) + " · " + x.priority + " · " + x.quality + "</option>"; }).join("") + "</select></label>" +
      '<div class="scn">' + scn.map(function (s) { return '<button class="btn" data-act="sim" data-scn="' + s[0] + '"><span>' + s[1] + "<small>" + s[2] + "</small></span></button>"; }).join("") + "</div>" +
      '<p class="tiny muted mt">Demo story: P002 concern → P003 fall then offline (stays HIGH) → P004 unknown → resolve with disposition → day 7.</p></aside>';
  }

  function modal() {
    var m = ui.modal;
    if (!m) return "";
    var title = "", fields = "", info = "";
    var staffOpts = state.staff.filter(function (s) { return s.role === "NURSE"; }).map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + " — " + esc(s.title) + "</option>"; }).join("");
    switch (m.kind) {
      case "ASSIGN": title = "Assign alert"; fields = '<label class="f">Clinician<select class="in" name="ownerId">' + staffOpts + "</select></label>"; break;
      case "CONTACT": title = "Log contact"; fields = '<label class="f">Contact note (required)<textarea class="in" name="note" placeholder="e.g. Phoned patient: reports sitting on floor, uninjured, daughter on the way"></textarea></label>'; break;
      case "ESCALATE": title = "Escalate"; info = "Escalation follows local protocol. This demo does not contact anyone."; fields = '<label class="f">Escalation reason (required)<textarea class="in" name="reason"></textarea></label>'; break;
      case "OVERRIDE": title = "Override priority"; info = "Clinical override requires justification and is audited. There is no automatic downgrade."; fields = '<label class="f">New priority<select class="in" name="priority"><option>HIGH</option><option>MODERATE</option><option>UNKNOWN</option><option>LOW</option></select></label><label class="f">Justification (required)<textarea class="in" name="reason"></textarea></label>'; break;
      case "RESOLVE": title = "Resolve alert"; info = "Only a clinician can resolve, with a disposition and reason."; fields = '<label class="f">Disposition (required)<select class="in" name="disposition"><option value="">Choose…</option><option>Fall confirmed — managed per protocol</option><option>No fall — false alert after contact</option><option>Symptoms reviewed — care plan updated</option><option>Device issue resolved — data restored</option><option>Transferred to other service</option></select></label><label class="f">Reason (required)<textarea class="in" name="reason"></textarea></label>'; break;
      case "REQUEST_CAREGIVER": title = "Ask consented caregiver"; info = "The caregiver sees only this message. Their reply is not a safety clearance."; fields = '<label class="f">Message (required)<textarea class="in" name="message">Could you check on Sofia now and let us know you are there?</textarea></label>'; break;
      case "FRAT_CONFIRM": title = "Confirm FRAT automatic-high criterion"; info = "Confirms “Dizziness / postural hypotension”. The FRAT status becomes HIGH (FRAT rule). Alert priority is not changed by this."; fields = '<label class="f">Clinical reason (required)<textarea class="in" name="reason" placeholder="e.g. Phone review: dizzy on standing since diuretic increase"></textarea></label>'; break;
      case "FRAT_DISMISS": title = "Criterion not confirmed"; fields = '<label class="f">Reason (required)<textarea class="in" name="reason"></textarea></label>'; break;
      case "REVIEW": var rp = pt(m.id); title = "Day-7 decision — " + rp.name; info = E.activeAlerts(state, rp.id).length ? "Open alerts stay open whatever you decide." : ""; fields = '<label class="f">Decision<select class="in" name="decision"><option value="">Choose…</option><option value="EXTEND">Extend monitoring</option><option value="FINISH">Finish monitoring</option><option value="HANDOVER">Hand over to another service</option></select></label><label class="f">Responsible clinician<select class="in" name="clinicianId">' + staffOpts + '</select></label><label class="f">Reason (required)<textarea class="in" name="reason"></textarea></label>'; break;
    }
    return '<div class="backdrop" data-act="closemodal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-title" data-stop="1"><h2 id="m-title">' + esc(title) + "</h2>" + (info ? '<p class="small muted">' + esc(info) + "</p>" : "") +
      '<form data-form="modal" onsubmit="return false">' + fields + (m.err ? '<div class="err" role="alert">' + esc(m.err) + "</div>" : "") +
      '<div class="actions" style="justify-content:flex-end"><button type="button" class="btn" data-act="closemodal">Cancel</button><button type="submit" class="btn primary" data-act="modalok">Save</button></div></form></div></div>';
  }

  function submitModal() {
    var m = ui.modal, form = document.querySelector('[data-form="modal"]');
    var v = {}; Array.prototype.forEach.call(form.elements, function (el) { if (el.name) v[el.name] = el.value; });
    var a;
    switch (m.kind) {
      case "ASSIGN": a = { type: "ASSIGN", alertId: m.id, ownerId: v.ownerId }; break;
      case "CONTACT": a = { type: "CONTACT", alertId: m.id, note: v.note }; break;
      case "ESCALATE": a = { type: "ESCALATE", alertId: m.id, reason: v.reason }; break;
      case "OVERRIDE": a = { type: "OVERRIDE", alertId: m.id, priority: v.priority, reason: v.reason }; break;
      case "RESOLVE": a = { type: "RESOLVE", alertId: m.id, disposition: v.disposition, reason: v.reason }; break;
      case "REQUEST_CAREGIVER": a = { type: "REQUEST_CAREGIVER", alertId: m.id, message: v.message }; break;
      case "FRAT_CONFIRM": a = { type: "FRAT_TRIGGER", triggerId: m.id, confirm: true, reason: v.reason }; break;
      case "FRAT_DISMISS": a = { type: "FRAT_TRIGGER", triggerId: m.id, confirm: false, reason: v.reason }; break;
      case "REVIEW": a = { type: "REVIEW", patientId: m.id, decision: v.decision, clinicianId: v.clinicianId, reason: v.reason }; break;
    }
    try {
      a.actor = actor();
      state = E.reduce(state, a);
      E.save(storage, state);
      ui.modal = null;
      if (m.kind.indexOf("FRAT") === 0) ui.fratDraft = null;
      toast("Saved (simulated) and added to the audit log.");
      render();
    } catch (e) { ui.modal.err = e.message; render(); }
  }

  // ---------- render ----------
  function render() {
    var main;
    if (ui.role === "PATIENT") main = '<main id="main">' + patientView() + "</main>";
    else if (ui.role === "CAREGIVER") main = '<main id="main">' + caregiverView() + "</main>";
    else {
      var v = { overview: overview, patient: patientDetail, alerts: alertsView, frat: fratView, reviews: reviewsView, audit: auditView }[ui.view] || overview;
      main = '<div class="shell">' + rail() + '<main id="main">' + v() + "</main></div>";
    }
    var focusSel = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute("data-input");
    document.getElementById("app").innerHTML = topbar() + (ui.role === "NURSE" ? main : '<div class="role-wrap" style="padding:22px 26px">' + main + "</div>") + drawer() + modal();
    if (focusSel) { var el = document.querySelector('[data-input="' + focusSel + '"]'); if (el) { el.focus(); if (el.setSelectionRange && el.type === "search") el.setSelectionRange(el.value.length, el.value.length); } }
    if (ui.modal) { var first = document.querySelector(".modal select, .modal textarea, .modal input"); if (first) first.focus(); }
    renderToast();
  }

  // ---------- events ----------
  function readFratForm() {
    var d = ui.fratDraft;
    document.querySelectorAll('[data-frat="part1"]').forEach(function (el) { if (el.checked) d.part1[el.dataset.key] = Number(el.value); });
    document.querySelectorAll('[data-frat="auto"]').forEach(function (el) { d.autoHigh[el.dataset.key] = el.checked; });
    document.querySelectorAll('[data-frat="check"]').forEach(function (el) { d.checklist[el.dataset.key] = el.checked; });
    var am = document.querySelector('[data-frat="amts"]'); d.amts = am && am.value !== "" ? Number(am.value) : "";
    var rs = document.querySelector('[data-frat="reason"]'); d.reason = rs ? rs.value : "";
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-act]");
    if (!t) return;
    if (t.dataset.stop && ev.target.closest("[data-act]") === t) return;
    var act = t.dataset.act, v = t.dataset.v;
    if (act === "closemodal" && ev.target.closest(".modal") && !ev.target.closest('[data-act="closemodal"].btn')) return;
    switch (act) {
      case "role": ui.role = v; ui.patientScreen = "home"; ui.drawer = false; render(); break;
      case "view": ui.view = v; render(); window.scrollTo(0, 0); break;
      case "filter": ui.filter = ui.filter === v && v !== "ALL" ? "ALL" : v; render(); break;
      case "open": ui.patientId = v; ui.view = "patient"; render(); window.scrollTo(0, 0); break;
      case "phasetab": ui.phaseTab = v; render(); break;
      case "drawer": ui.drawer = true; render(); break;
      case "closedrawer": ui.drawer = false; render(); break;
      case "reset":
        if (window.confirm("Reset the demo to the seed fixtures? Local changes in this browser will be cleared.")) { state = E.reset(storage, actor()); ui.fratDraft = null; ui.modal = null; ui.patientScreen = "home"; toast("Demo reset to seed data (local only)."); render(); }
        break;
      case "sim": {
        var pid = v || ui.simPatient;
        if (dispatch({ type: "SCENARIO", patientId: pid, scenario: t.dataset.scn, actor: { id: ui.nurseId, role: "NURSE" } }, "Simulated: " + t.dataset.scn.replace("_", " ").toLowerCase() + " for " + pt(pid).name)) {
          if (t.dataset.scn !== "DAY7" || v === undefined) { ui.patientId = pid; }
        }
        break;
      }
      case "ack": dispatch({ type: "ACK", alertId: v }, "Acknowledged."); break;
      case "modal": ui.modal = { kind: t.dataset.kind, id: v }; render(); break;
      case "closemodal": ui.modal = null; render(); break;
      case "modalok": submitModal(); break;
      case "gofrat": ui.fratPatient = v; ui.fratDraft = null; ui.view = "frat"; render(); window.scrollTo(0, 0); break;
      case "fratsave": {
        readFratForm();
        var d = ui.fratDraft;
        if (dispatch({ type: "FRAT_SAVE", patientId: d.patientId, part1: d.part1, amts: d.amts, autoHigh: d.autoHigh, checklist: d.checklist, reason: d.reason, phase: "POST" }, "FRAT recorded and audited.")) { ui.fratDraft = null; render(); }
        break;
      }
      case "fratrevert": ui.fratDraft = null; render(); break;
      case "pscreen": ui.patientScreen = v; render(); break;
      case "pconfirm": {
        var draft = { kind: v };
        if (v === "checkin") {
          draft.symptoms = []; document.querySelectorAll("[data-ck]").forEach(function (el) { if (el.checked) draft.symptoms.push(el.value); });
          draft.nearFall = draft.symptoms.indexOf("Nearly fell") >= 0;
          draft.symptoms = draft.symptoms.filter(function (s) { return s !== "Nearly fell"; });
          draft.note = (document.getElementById("ck-note") || {}).value || "";
        }
        if (v === "reading") {
          var src = document.getElementById("rd-src").value;
          draft.source = src;
          draft.values = src === "BP_CUFF" ? { SBP: document.getElementById("rd-sbp").value, DBP: document.getElementById("rd-dbp").value, PULSE: document.getElementById("rd-pulse").value } : { SPO2: document.getElementById("rd-spo2").value, PULSE: document.getElementById("rd-pulse").value };
        }
        ui.patientDraft = draft; ui.patientScreen = "confirm"; render(); break;
      }
      case "psubmit": {
        var dr = ui.patientDraft, a, msg;
        if (dr.kind === "help") { a = { type: "CHECKIN", patientId: ui.patientIdentity, checkIn: { helpRequest: true, symptoms: [], note: "" } }; msg = "Your request is shown to your home-care nurse in this demo."; }
        if (dr.kind === "fall") { a = { type: "CHECKIN", patientId: ui.patientIdentity, checkIn: { reportedFall: true, symptoms: [], note: "" } }; msg = "Your fall report is shown to your home-care nurse in this demo."; }
        if (dr.kind === "checkin") { a = { type: "CHECKIN", patientId: ui.patientIdentity, checkIn: { symptoms: dr.symptoms, nearFall: dr.nearFall, note: dr.note } }; msg = "Thank you. Your check-in was recorded."; }
        if (dr.kind === "reading") { a = { type: "READING", patientId: ui.patientIdentity, source: dr.source, values: dr.values }; msg = "Reading saved with device, time and source."; }
        a.actor = { id: ui.patientIdentity, role: "PATIENT" };
        try { state = E.reduce(state, a); E.save(storage, state); dr.msg = msg; ui.patientScreen = "done"; render(); }
        catch (e) { toast(e.message, true); ui.patientScreen = dr.kind === "reading" ? "reading" : "home"; render(); }
        break;
      }
      case "cgrespond": {
        var note = (document.getElementById("cg-" + v) || {}).value || "";
        dispatch({ type: "CAREGIVER_RESPOND", requestId: v, accept: t.dataset.acc === "1", note: note, actor: { id: ui.caregiverId, role: "CAREGIVER" } }, "Reply shared with the nurse (simulated).");
        break;
      }
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { if (ui.modal) { ui.modal = null; render(); } else if (ui.drawer) { ui.drawer = false; render(); } }
    if (ev.key === "Enter" && ev.target.matches && ev.target.matches("tr.rowlink")) { ui.patientId = ev.target.dataset.v; ui.view = "patient"; render(); }
  });

  document.addEventListener("input", function (ev) {
    var k = ev.target.dataset && ev.target.dataset.input;
    if (k === "search") { ui.search = ev.target.value; render(); }
    if (ev.target.dataset && ev.target.dataset.frat && ui.fratDraft) {
      if (ev.target.dataset.frat === "amts") {
        var sc = F.amtsToScore(ev.target.value === "" ? null : Number(ev.target.value));
        readFratForm();
        if (sc) ui.fratDraft.part1.cognitive = sc;
        render();
        var el = document.querySelector('[data-frat="amts"]'); if (el) { el.focus(); }
      }
    }
  });
  document.addEventListener("change", function (ev) {
    var k = ev.target.dataset && ev.target.dataset.input;
    if (k === "sort") { ui.sort = ev.target.value; render(); }
    if (k === "metric") { ui.metric = ev.target.value; render(); }
    if (k === "patient") { ui.patientId = ev.target.value; render(); }
    if (k === "simpatient") { ui.simPatient = ev.target.value; }
    if (k === "pident") { ui.patientIdentity = ev.target.value; ui.patientScreen = "home"; render(); }
    if (k === "fratpatient") { ui.fratPatient = ev.target.value; ui.fratDraft = null; render(); }
    var f = ev.target.dataset && ev.target.dataset.frat;
    if (f && f !== "reason" && f !== "amts" && ui.fratDraft) { readFratForm(); render(); }
  });

  // deep links for screenshots/tests: #view=patient&p=P003&role=NURSE
  (function applyHash() {
    var h = (location.hash || "").replace(/^#/, "");
    h.split("&").forEach(function (kv) {
      var p = kv.split("="); if (!p[1]) return;
      if (p[0] === "view") ui.view = p[1];
      if (p[0] === "p") { ui.patientId = p[1]; ui.fratPatient = p[1]; ui.patientIdentity = p[1]; }
      if (p[0] === "role") ui.role = p[1];
      if (p[0] === "metric") ui.metric = p[1];
    });
  })();

  if (!loaded.restored) E.save(storage, state);
  render();
  global.SS7.ui = { getState: function () { return state; }, render: render };
})(window);
