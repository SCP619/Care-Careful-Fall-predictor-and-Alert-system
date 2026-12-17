# SafeStep 7 — Product requirements (v2)
DIGI-ME Winter School | Güven Future Healthcare Technologies | 17 December 2026
This replaces the initial SafeStep Home specification. All interface data and model outputs are simulated; no real clinical decision or emergency response.

## 1. Product and evidence
Target: older adults (65+) discharged home after acute hospital admission and selected by a clinician for enhanced fall-prevention follow-up. Adams et al. (2024), retrospective cohort, 736,230 older adults, found home injury fall rates highest during days 1–7 after discharge (0.05 per 100 person-days; period incidence rate 74.29× the >90-day period). The rate is NOT an individual risk or proof of a device's benefit. Focus on the first seven days, then clinician reviews whether to extend monitoring. Source: https://pubmed.ncbi.nlm.nih.gov/39808766/ ; https://doi.org/10.1097/JTN.0000000000000816. NICE NG249 recommends comprehensive assessment and attention to relevant risks after discharge: https://www.nice.org.uk/guidance/ng249.
Value proposition: connect the patient's previous health and mobility patterns, discharge context and home recovery to prioritize meaningful changes and possible falls. Target earlier review and less alert fatigue; benefits must be tested. This is a decision-support service, not an autonomous diagnosis, risk prediction guarantee or dispatch service.

## 2. Three data phases (explicit assumption)
BASELINE = historical stable period before hospital admission (e.g. previous 7–14 days if available, clinician-confirmed), wearable-linked observations. Clinical-grade BP and SpO2 can come from paired devices; do not assume wearable supports all.
PRE = latest pre-discharge hospital clinical record: vital signs, fall assessment, mobility, prior falls, medication changes, support, reason for admission, discharge plan. Point readings differ from daily wearable summaries. Do not equate ward measurements with usual home behavior.
POST = ongoing first seven days at home: wearable + paired BP/SpO2 devices + patient check-ins. Day 1 begins at discharge; review on day 7. Data beyond day 7 allowed only when plan extended.
Missing wearable history is common; display "Baseline unavailable" or "limited baseline", use discharge context + clinician review, establish provisional home reference only from reviewed stable data; never fabricate baseline or use deteriorating data as normal.

## 3. Signals
- Respiratory rate (breaths/min), SpO2 (%), pulse rate (bpm), blood pressure (systolic/diastolic mmHg), skin temperature (°C, distinguish from clinical body temperature), sleep duration (hours), sleep disruption (estimated wake episodes or WASO minutes, clearly labeled), activity/steps (steps/day).
- 3-axis accelerometer (m/s²) and 3-axis gyroscope (°/s) raw at configured frequency; local fall-like motion events. Wearable movement is not direct confirmation of a fall.
- Patient check-in: dizziness/unsteady/near-fall/fall/help request, device status, fatigue, other symptoms; clinician context. No diagnosis from individual signals.
- Each observation records source, time, quality, phase, unit, aggregation and sampling/measurement mode. Never display missing as zero or spot values as continuous.

## 4. Users and MVP scope
Primary: home-care nurses; second: patients, authorized family caregivers; discharge clinician enrolls and records plan. Demo presenter injects cases. Show a responsive dashboard, 3-phase comparison, 7-day timeline, clinical action flow, patient mobile check-in, consent-limited caregiver view, connectivity and audit. No real patient records, model, cloud integration or automatic care.
P0: clickable mockup with exact fixtures in schema; P1: caregiver sharing; P2: production research requiring device/API licensing, clinical validation, regulation and privacy review.

## 5. Alert prioritization (fictional)
LOW: reviewed example showing stable/expected recovery and adequate data; routine monitoring, no interruptive alert.
MODERATE: scripted multiple concerning trends and reported unsteadiness; nurse reviews against baseline, discharge context, care plan and contacts per local policy.
HIGH: scripted possible fall or reported fall/help request; prioritize direct clinical review and escalation under local protocols. Patient accesses emergency services independently, no promised dispatch.
UNKNOWN: no reliable current data and no known urgent signal; verify connectivity/contact. Data quality is separate: GOOD/PARTIAL/STALE/MISSING. Never suppress HIGH due to offline sensor or missing baseline. A single acute danger signal is not blocked by trend grouping. Only clinician resolves with disposition and reason. Duplicates grouped by incident; no silent downgrade, no numeric medical thresholds or invented probabilities.
Explain alert: contributing evidence, timestamp, baseline and PRE (if comparable), quality/uncertainty, source, status, owner, suggested review action. Alert is not a prediction of future falls; local model detects possible falls, server concept flags concerning changes for clinical assessment.

## 6. Differentiators
Three-phase patient context; high-risk first-week pathway including day-7 review; dual-level AI (tiny motion classifier locally + multi-signal review at caregiver service); quality-aware alerts with local event buffer and escalation retained when offline; personalized evidence cards, wearable-friendly privacy, actual human closed-loop acknowledgment and follow-up. Avoid claiming unique market features or clinical benefit already measured.

## 7. Acceptance and evaluation
Four fictional cases LOW, MODERATE, HIGH, UNKNOWN, plus HIGH+MISSING edge case. Nurse can review/acknowledge/assign/contact/escalate/resolve; log actor/time/reason/outcome. Patient check-in flows into dashboard; caregiver access needs consent. Compare pilot with usual care: independently adjudicated false/missed fall events, alerts/patient-day, alert-to-review time, confirmed falls/patient-day, completeness and time offline, patient/caregiver/staff effort, usability and subgroup performance. Start simulated, then shadow evaluation, then approved supervised pilot. Set clinician-defined stopping criteria before use. No real device or monitoring promises today.
