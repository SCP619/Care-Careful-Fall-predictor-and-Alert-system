/*
 * SafeStep 7 — Falls Risk Assessment Tool (FRAT) scoring.
 *
 * Implements Part 1 (fall risk status), the "automatic high risk" rules and the
 * Part 2 risk-factor checklist of the Peninsula Health FRAT exactly as printed on
 * the FRAT form (Peninsula Health, Victoria, Australia; FRAT PACK falls resource).
 * Validation: Stapleton C et al. Australas J Ageing 2009;28(3):139-143.
 *   doi:10.1111/j.1741-6612.2009.00375.x
 * Cognitive item uses the Hodkinson Abbreviated Mental Test Score (AMTS):
 *   Hodkinson HM. Age Ageing 1972;1(4):233-238. doi:10.1093/ageing/1.4.233
 *
 * The FRAT is a clinician-completed screening tool. SafeStep 7 only calculates the
 * printed score bands; a clinician completes and signs every assessment. The FRAT
 * category is shown separately from the alert priority (HIGH/MODERATE/LOW/UNKNOWN).
 */
(function (global) {
  "use strict";

  // Part 1 — each item lists the levels and the score printed on the form.
  var ITEMS = [
    {
      key: "recentFalls",
      label: "Recent falls",
      hint: "To score this, complete history of falls, overleaf",
      options: [
        { score: 2, text: "None in last 12 months" },
        { score: 4, text: "One or more between 3 and 12 months ago" },
        { score: 6, text: "One or more in last 3 months" },
        { score: 8, text: "One or more in last 3 months whilst inpatient / resident" }
      ]
    },
    {
      key: "medications",
      label: "Medications",
      hint: "Sedatives, anti-depressants, anti-Parkinson's, diuretics, anti-hypertensives, hypnotics",
      options: [
        { score: 1, text: "Not taking any of these" },
        { score: 2, text: "Taking one" },
        { score: 3, text: "Taking two" },
        { score: 4, text: "Taking more than two" }
      ]
    },
    {
      key: "psychological",
      label: "Psychological",
      hint: "Anxiety, depression, decreased cooperation, insight or judgement (esp. re mobility)",
      options: [
        { score: 1, text: "Does not appear to have any of these" },
        { score: 2, text: "Appears mildly affected by one or more" },
        { score: 3, text: "Appears moderately affected by one or more" },
        { score: 4, text: "Appears severely affected by one or more" }
      ]
    },
    {
      key: "cognitive",
      label: "Cognitive status",
      hint: "AMTS: Hodkinson Abbreviated Mental Test Score (/10)",
      options: [
        { score: 1, text: "AMTS 9 or 10/10 OR intact" },
        { score: 2, text: "AMTS 7–8 (mildly impaired)" },
        { score: 3, text: "AMTS 5–6 (moderately impaired)" },
        { score: 4, text: "AMTS 4 or less (severely impaired)" }
      ]
    }
  ];

  var AUTO_HIGH = [
    { key: "functionalOrMedChange", text: "Recent change in functional status and/or medications affecting safe mobility (or anticipated)" },
    { key: "dizziness", text: "Dizziness / postural hypotension" }
  ];

  // Part 2 — risk factor checklist (Y/N), wording from the FRAT form.
  var CHECKLIST = [
    { key: "vision", label: "Vision", text: "Reports / observed difficulty seeing – objects / signs / finding way around" },
    { key: "mobility", label: "Mobility", text: "Mobility status unknown or appears unsafe / impulsive / forgets gait aid" },
    { key: "transfers", label: "Transfers", text: "Transfer status unknown or appears unsafe, i.e. over-reaches, impulsive" },
    { key: "behaviours", label: "Behaviours", text: "Observed or reported agitation, confusion, disorientation; difficulty following instructions or non-compliant" },
    { key: "adl", label: "Activities of daily living", text: "Risk-taking behaviours; unsafe use of equipment; unsafe footwear / inappropriate clothing" },
    { key: "environment", label: "Environment", text: "Difficulties with orientation to environment, e.g. areas between bed / bathroom / dining room" },
    { key: "nutrition", label: "Nutrition", text: "Underweight / low appetite" },
    { key: "continence", label: "Continence", text: "Reported or known urgency / nocturia / accidents" },
    { key: "other", label: "Other", text: "Other risk factor noted by clinician" }
  ];

  // Score bands printed on the form: Low 5–11, Medium 12–15, High 16–20.
  var BANDS = [
    { category: "LOW", min: 5, max: 11 },
    { category: "MEDIUM", min: 12, max: 15 },
    { category: "HIGH", min: 16, max: 20 }
  ];

  /** Map an AMTS (0–10) to the FRAT cognitive score. */
  function amtsToScore(amts) {
    if (amts === null || amts === undefined || isNaN(amts)) return null;
    if (amts >= 9) return 1;
    if (amts >= 7) return 2;
    if (amts >= 5) return 3;
    return 4;
  }

  function validScore(item, value) {
    return item.options.some(function (o) { return o.score === value; });
  }

  /**
   * Score a FRAT. Returns {complete, score, band, category, autoHigh, reasons}.
   * category is null when Part 1 is incomplete: an incomplete FRAT is never shown
   * as LOW.
   */
  function scoreFrat(part1, autoHigh) {
    part1 = part1 || {};
    autoHigh = autoHigh || {};
    var missing = ITEMS.filter(function (it) { return !validScore(it, part1[it.key]); });
    var ticked = AUTO_HIGH.filter(function (a) { return autoHigh[a.key] === true; });
    var reasons = ticked.map(function (a) { return "Automatic high risk: " + a.text; });
    if (missing.length) {
      return {
        complete: false,
        score: null,
        band: null,
        // FRAT: "if ticked then circle HIGH" — automatic HIGH applies even if Part 1 is incomplete.
        category: ticked.length ? "HIGH" : null,
        autoHigh: ticked.length > 0,
        missing: missing.map(function (m) { return m.label; }),
        reasons: reasons
      };
    }
    var score = ITEMS.reduce(function (sum, it) { return sum + part1[it.key]; }, 0);
    var band = BANDS.filter(function (b) { return score >= b.min && score <= b.max; })[0].category;
    return {
      complete: true,
      score: score,
      band: band,
      category: ticked.length ? "HIGH" : band,
      autoHigh: ticked.length > 0,
      missing: [],
      reasons: ["Part 1 score " + score + "/20 → " + band + " band (Low 5–11, Medium 12–15, High 16–20)"].concat(reasons)
    };
  }

  var api = {
    ITEMS: ITEMS,
    AUTO_HIGH: AUTO_HIGH,
    CHECKLIST: CHECKLIST,
    BANDS: BANDS,
    amtsToScore: amtsToScore,
    scoreFrat: scoreFrat,
    REFERENCE: "Peninsula Health FRAT; Stapleton et al., Australas J Ageing 2009;28(3):139-143"
  };
  global.SS7 = global.SS7 || {};
  global.SS7.frat = api;
})(typeof window !== "undefined" ? window : globalThis);
