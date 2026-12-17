# SafeStep 7 — first-week fall monitoring after hospital discharge

DIGI-ME Winter School 2026 · Güven Future Healthcare Technologies challenge · University of Pavia

SafeStep 7 is a **clickable demo** of a decision-support service for older adults (65+) in their first seven days at home after an acute hospital stay, the period with the highest observed home-fall rate after discharge (Adams et al. 2024). It joins three data phases — **BASELINE** (at home before admission), **PRE** (hospital, before discharge) and **POST** (days 1–7 at home) — and gives the home-care nurse one prioritised, explainable queue.

> **Demo only.** Every patient, value, event and message is fictional. There is no real device, model, network call, notification or emergency dispatch. Nothing here is a diagnosis or an individual risk prediction.

![Care queue](docs/screenshots/overview.png)

## What is in this repository

| Path | Contents |
|---|---|
| `dashboard/` | The demo web app (HTML/CSS/JavaScript, no dependencies, no build step) and its test page |
| `presentation/SafeStep7_final_pitch.pptx` / `.pdf` | Final 6-slide pitch: the team deck updated with the live dashboard, the FRAT slide and a references slide |
| `presentation/build/` | Script that rebuilds the deck from the team's original slides |
| `docs/references.md` | Full reference list (checked against PubMed) and how the FRAT is applied |
| `docs/spec/` | The six v2 requirement documents the demo implements |
| `docs/screenshots/` | Desktop and mobile screenshots |

## Run the dashboard

The app needs to be served (browsers block local scripts opened as `file://`). From the repository root:

```bash
python3 -m http.server 8077 --bind 127.0.0.1 --directory dashboard
```

Then open <http://127.0.0.1:8077/> for the app and <http://127.0.0.1:8077/tests.html> for the acceptance tests.

State is kept in the browser's `localStorage` (`safestep7-demo-v2`); **Reset demo** restores the seed data.

## Features

- **Nurse queue** — sorted HIGH → MODERATE → UNKNOWN → LOW, then by FRAT fall-risk category; summary counts, filters, search, sort; data quality, day 1–7 progress, last sync, sources and assigned nurse.
- **Patient detail** — three-phase comparison for respiratory rate, SpO₂, systolic/diastolic BP, pulse, skin temperature, body temperature (kept separate from skin temperature), sleep duration, estimated wake episodes and steps, each with unit, source, mode and time; comparability notes (for example, hospital spot vs wearable summary); day 1–7 trend chart with gaps, a baseline line only when the method matches, no threshold lines and no invented points.
- **Explainable alerts** — why it was flagged, evidence and provenance, simulated edge event vs simulated trend review, quality, owner and incident. Acknowledge, assign, log contact, escalate, override (with justification), ask the consented caregiver, and resolve (with disposition). Everything is audited.
- **FRAT fall-risk categorisation** — follows the Peninsula Health Falls Risk Assessment Tool exactly (see below).
- **Patient app** — large check-in, *I need help*, *I have fallen*, BP/oximeter entry, device status and care plan, each confirmed before sending, with the emergency limitation always shown.
- **Caregiver app** — consent-scoped: only C001 → P003; accept or decline with a note; a reply is never treated as a safety clearance.
- **Presenter simulation** — stable, concern, possible fall, offline, fall then offline, missing baseline, replay delayed event, reconnect, jump to day 7.
- **Day-7 review** — extend, finish or hand over, with a reason and a responsible clinician; open alerts stay open.
- **Audit log** — actor, role, before → after, reason and time for every action, simulation and reset.

### Alert priority vs FRAT fall-risk category

These are two separate things, shown in separate columns:

| | Source | Values | Changes when |
|---|---|---|---|
| **Alert priority** | scripted events (edge motion event, trend review, patient report, missing data) | HIGH · MODERATE · LOW · UNKNOWN | a new event arrives or a clinician overrides/resolves it; never downgraded automatically; HIGH is kept when data go missing |
| **FRAT category** | clinician-completed FRAT ([Stapleton et al. 2009](https://doi.org/10.1111/j.1741-6612.2009.00375.x)) | LOW 5–11 · MEDIUM 12–15 · HIGH 16–20, or automatic HIGH | a clinician records a FRAT or confirms an automatic-high criterion (for example, dizziness reported at home) |

Data quality (GOOD · PARTIAL · STALE · MISSING) is a third, independent badge.

## Seed patients (fictional)

| ID | Patient | Day | Alert priority | Data quality | FRAT |
|---|---|---|---|---|---|
| P001 | Elena M., 76 | 2 | LOW | GOOD | LOW 6/20 |
| P002 | Marco R., 81 | 3 | MODERATE (trend concern + unsteadiness) | GOOD | MEDIUM 13/20 |
| P003 | Sofia L., 78 | 4 | HIGH (possible fall) | PARTIAL | HIGH 15/20 (automatic) |
| P004 | Luca B., 84 | 2 | UNKNOWN (no current data, no baseline) | MISSING | HIGH 16/20 |

## Two-minute demo script

1. **Queue** — four patients; explain the priority, quality and FRAT columns.
2. **Marco (P002)** — open the patient, compare BASELINE / PRE / POST and the steps trend, read *Why flagged*.
3. **Sofia (P003)** — *Simulate event* → *Simulate offline*: she stays **HIGH** with **MISSING** quality.
4. **Luca (P004)** — UNKNOWN: no baseline and no current data, nothing assumed normal.
5. Acknowledge → log contact → **Resolve** with a disposition; open **Audit**.
6. **Patient** role → check-in with *Dizzy* → back to **Nurse**: a MODERATE alert and a FRAT automatic-high trigger to confirm.
7. **Day-7 reviews** → *Jump to day 7* → record a decision; open alerts stay open.

## Tests

`dashboard/tests.html` runs 11 test groups (107 checks): T01–T10 from the implementation plan plus FRAT scoring. All pass.

| Test | Covers |
|---|---|
| T01 | all four priorities and independent quality; queue order; derived counts |
| T02 | every metric with source/unit across phases; cuff/oximeter readings are spot readings only |
| T03 | missing baseline is never fabricated; skin temperature never compared with body temperature |
| T04 | fall then offline stays HIGH |
| T05 | buffered/delayed events keep the original time; duplicates are removed by event ID |
| T06 | nurse actions require reasons; caregiver cannot resolve; audit |
| T07 | patient reports flow into the queue; caregiver consent |
| T08 | day-7 decision; HIGH alert persists |
| T09 | persistence, invalid-schema reseed, reset, no network calls |
| T10 | mobile/tablet breakpoints, emergency limitation, ≥48 px touch targets |
| FRAT | score bands, automatic-high rules, AMTS mapping, incomplete forms, clinician confirmation |

## Design and implementation notes

- No dependencies, no build step and no network access (a Content-Security-Policy blocks outgoing connections). The engine (`dashboard/js/engine.js`) is a deterministic reducer over the v2 schema (`docs/spec/05_backend_schema_v2.md`), extended with `fratAssessments`, `fratTriggers`, `staff` and `Patient.medicationChange`.
- Palette and accessibility follow the design brief: colour is always paired with words and icons; quality badges are outlined so they never look like priority; keyboard support; patient controls ≥48 px; responsive down to 375 px.
- The role switch is a demo convenience, not security. A real system would need server-side authorisation, consent, audit, retention, device validation, clinical validation and regulatory review.

## References

See [`docs/references.md`](docs/references.md). Key sources: Adams et al., *J Trauma Nurs* 2024 ([doi](https://doi.org/10.1097/JTN.0000000000000816)); NICE NG249 (2025); Montero-Odasso et al., *Age Ageing* 2022 ([doi](https://doi.org/10.1093/ageing/afac205)); Stapleton et al., *Australas J Ageing* 2009 ([doi](https://doi.org/10.1111/j.1741-6612.2009.00375.x)); Hodkinson, *Age Ageing* 1972 ([doi](https://doi.org/10.1093/ageing/1.4.233)).
