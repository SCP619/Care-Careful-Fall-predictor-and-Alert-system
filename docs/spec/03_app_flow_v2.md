# SafeStep 7 — App flow (v2)
All UI data, events and communications simulated. No actual medical advice or dispatch.

## Journey
1. At hospital, clinician reviews discharge context and comprehensive fall assessment; records eligibility, consent, home support, baseline availability, monitoring plan, response pathway and day-7 review.
2. Connect existing historical wearable data if available. Mark baseline period, coverage, device and metric definitions. Add PRE hospital readings and mobility status.
3. At discharge day 0, pair wearable/optional cuff/oximeter in conceptual workflow. Post-discharge days 1–7 start after discharge. Patient sees simple check-in and device connection.
4. Wearable motion event and periodic monitored summaries arrive from simulator. Compare POST to BASELINE and PRE only when units/method comparable; explain missing/incomparable data.
5. Quality check. Simulated edge classifier detects possible fall; simulated trend analysis identifies concern; alert priority independent of quality. Nurse sees grouped incident in queue. If offline, show last valid data and local buffered event concept, no delivery claim.
6. Nurse opens detail, reads why flagged and trend evidence, acknowledges, assigns, logs contact, escalates as appropriate or documents disposition. Family caregiver may respond if consent; clinical responsibility remains with nurse.
7. At day 7, clinician records extend/finish/transfer decision; unresolved alerts persist and cannot be auto-closed.

## Screens
A. Nurse overview: cohort (four patients seeded), day since discharge, alert priority, data quality, assigned clinician, reason, last sync, source icons. Cards for high, moderate, needs verification, routine, data gaps. Filter and sort. Search and patient drill-down. Simulation control with "simulate stable / concern / fall / offline / fall then offline / missing baseline / replay delayed event / day 7". Counts derived.
B. Patient detail: patient profile and discharge reason, existing assessment data, meds change flag, mobility plan, baseline coverage. Three-column comparison BASELINE/PRE/POST table for respiratory rate, SpO2, systolic/diastolic BP, pulse, skin temp and body temp separately, sleep duration, estimated wake episodes, steps; show units/source/time, missing values. Use matched-method trend only; compare hospital body temperature to body temp, never skin temp. POST day-by-day sparkline/graph with select metric, gaps, no threshold line or diagnostic interpretation. IMU event timeline and source badge. Explainable alert card, last sync and status, actions.
C. Patient mobile: “How are you feeling?”, “I need help”, “I have fallen”, “Device status”, “BP/oximeter reading (simulated)”, approved care plan and contact info. Large buttons; confirm reports, then "Recorded in demo. No real assistance dispatched." Emergency help independent of app; no medical instructions from model.
D. Caregiver: consented updates, requests, availability/decline and acknowledgment. Only P003 shared in fixture. No access to other patients or diagnosis. Never interpret response as safety clearance.
E. Enrollment and day 7 check: show baseline available/missing, data sources and consent. Record plan, missingness and day-7 decision (extend, finish, handover), require reasons and clinician owner; do not auto-stop.
F. Audit: chronology of clinical actions, overrides, reset; data provenance and notifications simulated, no real sending.

## Demo narrative
P001 stable and recovering: compare all three phases, no interruptive new alert. P002 day 3 concern: less activity, more wake episodes, reported unsteadiness; nurse sees combined explanation. P003 day 4 possible fall: local IMU event flagged high; direct clinical review. Then disconnect simulated wearable: still HIGH with MISSING quality, no false reassurance. P004 day 2 no reliable current data and no historic baseline: UNKNOWN/verification, no normal assumption. Resolve only after clinician enters disposition. Show day 7 review from presenter controls.
In case of delay/duplicate event, retain original observation timestamp and display received timestamp; dedupe by event ID. A high alert remains visible until clinically resolved. If emergency, contact local emergency services directly.
