# SafeStep 7 — Mock backend schema (v2)
Use one store, synthetic fixtures, no real connectivity. Canonical vocabulary:
```ts
type Phase = "BASELINE"|"PRE"|"POST";
type Priority = "HIGH"|"MODERATE"|"LOW"|"UNKNOWN";
type Quality = "GOOD"|"PARTIAL"|"STALE"|"MISSING";
type Metric = "RR"|"SPO2"|"SBP"|"DBP"|"PULSE"|"SKIN_TEMP"|"BODY_TEMP"|"SLEEP_HOURS"|"WAKE_EPISODES"|"STEPS"|"ACCEL_X"|"ACCEL_Y"|"ACCEL_Z"|"GYRO_X"|"GYRO_Y"|"GYRO_Z";
type Source = "WEARABLE"|"HOSPITAL"|"BP_CUFF"|"OXIMETER"|"PATIENT_REPORT"|"EDGE_IMU"|"CLINICIAN";
type Mode = "SPOT"|"SUMMARY"|"RAW"|"ESTIMATE";
type Role = "NURSE"|"PATIENT"|"CAREGIVER";
type AlertType = "TREND_CONCERN"|"POSSIBLE_FALL"|"HELP_REQUEST"|"DATA_VERIFICATION";
type Status = "NEW"|"ACKNOWLEDGED"|"IN_REVIEW"|"ESCALATED"|"RESOLVED";
type Patient = {id:string;name:string;age:number;admissionAt:string;dischargeAt:string;reason:string;day:number;baselineStatus:"AVAILABLE"|"LIMITED"|"MISSING";assessmentSummary:string;mobilityPlan:string;carePlan:string;consentCaregiverId:string|null;assignedNurseId:string;priority:Priority;quality:Quality;deviceStatus:"CONNECTED"|"OFFLINE"|"UNKNOWN";lastSyncAt:string|null;monitoring:"ACTIVE"|"EXTENDED"|"FINISHED"|"HANDED_OVER"};
type PhaseRecord = {id:string;patientId:string;phase:Phase;startAt:string;endAt:string;coverage:number|null;assessmentContext:string|null};
type Observation = {id:string;patientId:string;phase:Phase;postDay:number|null;metric:Metric;value:number|null;unit:string;source:Source;mode:Mode;observedAt:string;receivedAt:string;quality:Quality;deviceId:string|null;method:string;simulated:true};
type MotionEvent = {id:string;patientId:string;incidentId:string;kind:"POSSIBLE_FALL"|"ORDINARY_MOTION";observedAt:string;receivedAt:string|null;source:"EDGE_IMU";modelVersion:"SIMULATED";quality:Quality;delivery:"BUFFERED"|"RECEIVED";simulated:true};
type Alert = {id:string;patientId:string;incidentId:string;type:AlertType;priority:Priority;quality:Quality;status:Status;reasons:string[];evidenceIds:string[];createdAt:string;updatedAt:string;owner:string|null;reviewAction:string;disposition:string|null;simulated:true};
type CheckIn = {id:string;patientId:string;time:string;symptoms:string[];nearFall:boolean|null;reportedFall:boolean;helpRequest:boolean;note:string;simulated:true};
type Request = {id:string;patientId:string;alertId:string;caregiverId:string;message:string;status:"PENDING"|"ACCEPTED"|"DECLINED";time:string;simulated:true};
type Audit = {id:string;actorId:string;role:Role;patientId:string;alertId:string|null;action:string;before:unknown;after:unknown;reason:string|null;time:string;simulated:true};
type Review = {id:string;patientId:string;day:number;decision:"EXTEND"|"FINISH"|"HANDOVER";reason:string;clinicianId:string;time:string};
type DemoState = {schemaVersion:2;now:string;patients:Patient[];phases:PhaseRecord[];observations:Observation[];motionEvents:MotionEvent[];alerts:Alert[];checkIns:CheckIn[];requests:Request[];audit:Audit[];reviews:Review[]};
```
Units: RR breaths/min, SpO2 %, BP mmHg, pulse bpm, temperatures °C (separate), sleep hours, wake episodes count (estimated), steps/day, accel m/s², gyro °/s. Mode BP_CUFF SPOT, OXIMETER SPOT unless validated continuous mode, hospital SPOT, sleep ESTIMATE, wearable periodic summaries, raw IMU RAW. Never convert skin temp into body temp. Do not compare non-equivalent method/aggregation without warning.

## Seed cases
Fixed demo clock 2026-12-17T12:00:00Z; discharge day calculated for each patient. Patient names fictional.
P001 Elena M 76, day 2, LOW GOOD, available baseline, no alert, improving after medical admission.
P002 Marco R 81, day 3, MODERATE GOOD, available baseline, trend concern (reported unsteadiness, disrupted sleep, reduced activity), admitted for medical illness.
P003 Sofia L 78, day 4, HIGH PARTIAL, available baseline, possible fall motion event, orthopedic admission; C001 consented family only.
P004 Luca B 84, day 2, UNKNOWN MISSING, missing baseline, no current sensor, verification alert; no consent. All clinician selected.
Fictional P002 example (numbers for UI only, not thresholds; hospital spot vs wearable daily summary not directly equivalent):
| Metric | Baseline | PRE discharge | POST D3 | Source notes |
|---|---:|---:|---:|---|
| RR breaths/min | 16 | 18 | 19 | wearable summary / hospital spot / wearable summary |
| SpO2 % | 97 | 96 | 96 | paired spot / hospital spot / paired spot |
| SBP mmHg | 130 | 126 | 122 | cuff / hospital / cuff |
| DBP mmHg | 76 | 74 | 72 | cuff / hospital / cuff |
| Pulse bpm | 72 | 80 | 84 | wearable summary / hospital spot / wearable summary |
| Skin temp °C | 32.8 | — | 33.1 | wearable skin only |
| Body temp °C | — | 36.7 | — | hospital body only |
| Sleep hours (estimate) | 7.2 | — | 5.5 | wearable nightly |
| Wake episodes (estimate) | 2 | — | 5 | wearable-derived, simulated |
| Steps/day | 2400 | — | 980 | wearable summary |
Baseline is 7–14 days of reviewed historical data if available; demo table represents a historical median, not a single date. P002 POST D1/D2/D3 steps 1600/1300/980; sleep 6.5/6.0/5.5 h; wake episodes 3/4/5. Future D4–D7 null until simulated. No actual prediction from these values. Generate plausible deterministic synthetic rows for P001/P003; P004 baseline and current measures null, PRE exists. A PROPOSED separate paired device may provide BP and SpO2 for baseline and post; do not label them as watch measurements.
## State engine
STABLE creates no interruptive alert, does not close existing ones. CONCERN opens/updates TREND_CONCERN from fixture evidence. FALL opens HIGH POSSIBLE_FALL via edge simulator. OFFLINE sets missing quality, creates UNKNOWN verification if no high, preserves high priority otherwise. FALL_OFFLINE retains high even offline. MISSING_BASELINE nulls BASELINE, never silently substitutes. DELAYED_EVENT uses original observation time, received time now, dedup by ID; local buffered item is not caregiver received until delivery simulated. Simulate patient reports, no actual inference.
Queue rank HIGH>MODERATE>UNKNOWN>LOW, stable no alert separated; clinical overrides with justification, no automatic downgrade; resolution requires disposition. Active high persists through day-7 review. Use unique event/incident IDs, merge duplicates for same incident and kind, no false success messages. Role switch only demo; caregiver C001 sees P003 consented requests only. Storage key safestep7-demo-v2; seed/reset version handling. A real backend would enforce server-side authorization and consent, audit, retention and validation.
