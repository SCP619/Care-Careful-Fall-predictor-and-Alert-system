# SafeStep 7 — Implementation, evaluation and pitch (v2)
## Claude prompt
Upload all six v2 files together. Paste:
"Build SafeStep 7 as an interactive responsive React/TypeScript demo or a self-contained React Artifact. The six v2 files supersede earlier SafeStep Home. Implement the nurse dashboard, patient detail with BASELINE/PRE/POST comparison for every requested metric, day 1–7 timeline, patient check-in, caregiver consent view and scenario simulation. Use exact P001–P004 fixtures, scripted LOW/MODERATE/HIGH/UNKNOWN, HIGH+MISSING, missing baseline, delayed event and day-7 review. Show simulated edge motion event separately from trend concern, independent urgency/quality, source/unit/time for readings, retained high alerts, clinical action/audit and local reset. Use fictional data only, no actual medical model, hardware access, notifications, emergency dispatch, passwords or external API. Do not imply 1% accuracy or continuous cuff BP. Make core interactions work first, keep the design accessible and polished. Test all acceptance criteria and provide a live preview."

## Team scope and work distribution
1 clinical: verify discharge falls problem, three phases, clinical ownership, care plan.
2 data/wearables: compare measurement capabilities; explain no universal ±1%; frequency, data quality, battery/connectivity and hardware limitations.
3 TinyML: public research model, IMU local event, sample rate/model version/compatibility, license limitations; no trained model today.
4 interface/mock: load docs into Claude, test dashboard, patient/caregiver screens, 3-phase comparisons and scenarios.
5 safety and evaluation: alert prioritization, consent, audit, false/missed events, pilot design.
6 presenter: slides, five-minute story, screenshots fallback, Q&A.
Work in parallel. Do not spend challenge time training model or building wearable. Rehearse after the prototype passes tests.

## Build sequence (suggested 80–100 min)
0–10 lock target and PRE definition; 10–30 scaffold mock state and nurse overview, seed phase observations; 30–50 implement trend detail, scenario engine and clinical actions; 50–65 patient/caregiver and quality/connection; 65–75 audit and day-7 review; 75–90 verify T01–T10 and screenshot; final 10 min rehearse. Minimum demo: phase comparison, queue, high/offline, patient report.
Tests: T01 all four priorities and quality; T02 all metrics and sources/units across phases; T03 missing baseline/pre differences not fabricated; T04 FALL_OFFLINE remains HIGH; T05 duplicate/delayed events dedupe; T06 nurse action and audit; T07 patient report and caregiver consent; T08 D7 clinician decision, active alert persists; T09 reset/persist, no real network; T10 desktop/mobile and emergency limitation.

## Five-minute pitch
0:00–0:35 evidence: 736,230 cohort; first 7 days highest incidence, not universal cutoff.
0:35–1:15 workflow: baseline historical, PRE clinical, POST wearable/paired devices; missing baseline fallback.
1:15–1:55 feasibility: wearables plus cuff/oximeter, no all-in-one ±1%; local TinyML possible fall detection, backend contextual triage, offline buffer.
1:55–3:25 mock demonstration P002 moderate trend, P003 high possible fall + offline retains high, P004 unknown, nurse review.
3:25–4:20 safety: patient check-in, caregiver consent, explainability, closed loop, not diagnosis.
4:20–5:00 pilot and value: reduce avoidable alerts and prioritize care as hypotheses; day-7 review, measurable criteria. Company can assess integration, cost and usability.

## Pilot and next steps
Stage 1 simulated usability and failure testing; Stage 2 hardware bench and shadow mode compared to reference measurements/clinician adjudication; Stage 3 approved prospective supervised pilot in high-risk discharge cohort vs routine service (e.g. feasibility first then adequate sample design). Independent review of false alerts, missed events, time to acknowledgment and clinical action, falls per monitored patient-day, usable-data coverage, transmission latency, battery uptime, caregiver and nurse burden, acceptability across age/skin pigmentation/mobility. Define safety stop rules, response staffing/hours and escalation ownership before clinical use. Evaluate device cost, subscription, gateway, training, integration, and data management; no savings or fall reduction claimed. Multi-centre validation and governance before scaling.
## Research links and licensing
Adams et al. J Trauma Nurs 2024: https://pubmed.ncbi.nlm.nih.gov/39808766/ ; NICE https://www.nice.org.uk/guidance/ng249 ; CDC https://www.cdc.gov/steadi/hcp/clinical-resources/inpatient-care.html.
Hardware: https://www.empatica.com/embraceplus ; https://www.accessdata.fda.gov/cdrh_docs/pdf21/K212153.pdf ; https://doi.org/10.1007/s10877-025-01279-x ; https://pmc.ncbi.nlm.nih.gov/articles/PMC13094953/ ; https://www.validatebp.org/device/omron-5-series-upper-arm-blood-pressure-monitor/.
Assets: https://studio.edgeimpulse.com/public/130968/latest (no license attached); https://github.com/aaqdas/FallDetection (MIT repo, ~140 KB quantized CNN as reported; model availability/inputs must verify before use); https://github.com/wardacoder/fall-detection-tinyml (5.86 KB as reported; CC BY-NC-ND, reference only); https://github.com/tensorflow/tflite-micro (Apache-2.0); https://doi.org/10.3390/s17010198 (SisFall); https://doi.org/10.1109/JSEN.2020.3018335 (FallAllD); see technical requirement details. These are candidate assets; not downloaded/trained or deployed here.
## Likely Q&A
Why seven days? Highest observed period in cohort; clinician decides extension.
Where is AI? On-device possible fall classifier + server trend triage concept; demo scripted.
What if patient never had wearable? Baseline unavailable, hospital context and clinician-reviewed provisional home baseline; no false normal.
Why not 1%? Different physical measurements and error metrics, observed clinical limitations, verify with matched references.
What if no network? Local buffer concept; missed transmissions flagged, urgent event remains active after arrival; no promised instant delivery.
Why differentiate? Portable 3-phase recovery context, offline-safe event workflow, day-7 review, human accountable care and pilot evidence.
