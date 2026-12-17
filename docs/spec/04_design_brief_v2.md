# SafeStep 7 — UI design brief (v2)
Original clinical demo, responsive desktop nurse view and elderly-friendly mobile patient view.
Palette: background #F4F8F9, navy #12313E, teal #087F83, muted #52636E, border #D8E4E7. High dark red on pale red; moderate amber on pale yellow; low green on pale green; unknown slate. Pair words/icons with color. Quality badges GOOD/PARTIAL/STALE/MISSING visually independent. Use ≥48px patient touch controls, large typography, keyboard support, readable contrast and text equivalents. Avoid fake numerical risk, animated danger, decorative widgets and “safe” label.

## Desktop dashboard
- Logo SafeStep 7, persistent DEMO label, role switch, simulate-event drawer and reset.
- Left rail: Overview, Patients, Alerts, Audit, Day-7 reviews.
- Main: summary counts derivable from fictional records; queue sorted HIGH, MODERATE, UNKNOWN then routine. Columns: patient, day 1–7, priority, quality, main reason, last sync, assigned nurse.
- Patient detail: prominent three-phase comparison heading and phase tabs. BASELINE (historical stable at home), PRE (hospital before discharge), POST (day current). Horizontal timeline with discharge boundary and 7-day progress. Each vital metric row shows values/unit and source, time/coverage. Missing = dash plus "Unavailable"; color if quality impaired but not physiological diagnosis.
- Trend chart: per-metric selector, baseline reference band only for available compatible measurements, day labels D1–D7, no invented points after current simulated day; distinguish hospital spot readings from wearable summaries, no smoothing gaps. Show estimated sleep disruption (wake episodes and/or WASO) as separate metric, skin/body temperature separate.
- Alert panel: why flagged, evidence provenance, source ("simulated edge event"/"simulated trend review"), quality, data availability, recommended clinical review, group incident status and action buttons. Alert acknowledgment/override/escalation/resolve require clinical role and applicable reasons. Keep HIGH visible even offline.
- Connectivity: show last observed/received, device connection, quality, expected vs valid samples if measurable, buffered event simulation, not “always connected.”
- Day-7 review card: clinician decides extend/finish/handover; no automatic stop and no unresolved-alert closure.

## Patient mobile
Large buttons: Daily check-in, Need help, Report a fall. Easy-to-read connected status and care-plan reminder. Include mock cuff/oximeter entry with source and time, no medical thresholds. Clear demo limitation: "This simulation does not contact a care team or emergency service. In an emergency, contact local emergency services directly." Do not display clinical risk probability or prescribe food, medication, or activity. Confirm and announce recorded submissions. 
Caregiver mobile: show only consent-scoped request, acknowledge/decline with note, status shared to nurse. No extensive medical data or alert closure.
## Mockup quality
Use actual working interactions. Four fixture rows, all nine requested data domains in the phase table, missing values, 7-day timeline, role switch, simulated event, audit, reset. Avoid remote dependencies. User should be able to demo in <2 minutes. Clinical limitations visibly labeled. Provide no real login, networking or medical data.
