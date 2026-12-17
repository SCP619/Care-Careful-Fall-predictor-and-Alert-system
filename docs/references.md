# SafeStep 7 — references

Bibliographic details of [1], [3]–[6] were checked against PubMed (PMIDs given).
Numbers match the final presentation slide.

## Clinical evidence and guidance

1. Adams CM, Tancredi DJ, Bell JF, Catz SL, Romano PS. Risk of home falls among older adults after acute care hospitalization: a cohort study. *J Trauma Nurs.* 2024;31(6):281–289. doi:[10.1097/JTN.0000000000000816](https://doi.org/10.1097/JTN.0000000000000816). PMID 39808766.
   — 736,230 adults ≥65; home fall rate highest in the first 7 days after discharge (0.05 per 100 person-days; period incidence rate 74.29× the >90-day period). Population rate, not an individual risk.
2. National Institute for Health and Care Excellence. *Falls: assessment and prevention in older people and in people 50 and over at higher risk.* NICE guideline NG249; 2025. <https://www.nice.org.uk/guidance/ng249>
3. Montero-Odasso M, van der Velde N, Martin FC, et al.; Task Force on Global Guidelines for Falls in Older Adults. World guidelines for falls prevention and management for older adults: a global initiative. *Age Ageing.* 2022;51(9):afac205. doi:[10.1093/ageing/afac205](https://doi.org/10.1093/ageing/afac205). PMID 36178003.

## Fall-risk categorisation (FRAT)

4. Stapleton C, Hough P, Oldmeadow L, Bull K, Hill K, Greenwood K. Four-item fall risk screening tool for subacute and residential aged care: the first step in fall prevention. *Australas J Ageing.* 2009;28(3):139–143. doi:[10.1111/j.1741-6612.2009.00375.x](https://doi.org/10.1111/j.1741-6612.2009.00375.x). PMID 19845654.
   — Peninsula Health FRAT (PH-FRAT): recent falls, medications, psychological status, cognition; sensitivity 70.2%, specificity 68.8%, ICC 0.79.
   — Form used for the scoring rules: Peninsula Health Falls Risk Assessment Tool (FRAT PACK), as reproduced by Physiopedia: <https://physiopedia-images.s3.us-east-va.perf.cloud.ovh.us/b/b2/FRAT.jpg>
5. Hodkinson HM. Evaluation of a mental test score for assessment of mental impairment in the elderly. *Age Ageing.* 1972;1(4):233–238. doi:[10.1093/ageing/1.4.233](https://doi.org/10.1093/ageing/1.4.233). PMID 4669880. (Abbreviated Mental Test Score used in the FRAT cognition item.)

### How SafeStep 7 applies the FRAT (`dashboard/js/frat.js`)

| Part 1 item | Levels → score |
|---|---|
| Recent falls | none in 12 months 2 · 3–12 months ago 4 · last 3 months 6 · last 3 months whilst inpatient/resident 8 |
| Medications (sedatives, antidepressants, anti-Parkinson's, diuretics, antihypertensives, hypnotics) | none 1 · one 2 · two 3 · more than two 4 |
| Psychological (anxiety, depression, ↓cooperation, insight or judgement esp. re mobility) | none 1 · mild 2 · moderate 3 · severe 4 |
| Cognitive status (AMTS) | 9–10/10 or intact 1 · 7–8 2 · 5–6 3 · ≤4 4 |

- Total 5–20 → **Low 5–11 · Medium 12–15 · High 16–20**.
- **Automatic HIGH** if either is ticked: recent change in functional status and/or medications affecting safe mobility (or anticipated); dizziness / postural hypotension.
- Part 2 checklist (vision, mobility, transfers, behaviours, ADLs, environment, nutrition, continence, other) is recorded with each assessment.
- An incomplete Part 1 is never shown as LOW. The FRAT is clinician-completed; a patient-reported dizziness check-in only creates a trigger that a clinician confirms or rejects (audited).
- The FRAT category is displayed separately from the alert priority (HIGH/MODERATE/LOW/UNKNOWN). The queue sorts by alert priority first and uses the FRAT category only to order patients within the same priority; it never downgrades an alert.

## Fall-detection data and models

6. Sucerquia A, López JD, Vargas-Bonilla JF. SisFall: a fall and movement dataset. *Sensors (Basel).* 2017;17(1):198. doi:[10.3390/s17010198](https://doi.org/10.3390/s17010198). PMID 28117691.
7. Saleh M, Abbas M, Le Bouquin Jeannès R. FallAllD: an open dataset of human falls and activities of daily living for classical and deep learning applications. *IEEE Sens J.* 2021;21(2):1849–1858. doi:[10.1109/JSEN.2020.3018335](https://doi.org/10.1109/JSEN.2020.3018335).

## Devices and measurement limits

8. U.S. Food and Drug Administration. 510(k) K212153 — Biobeat BB-613WP. <https://www.accessdata.fda.gov/cdrh_docs/pdf21/K212153.pdf>
9. U.S. Food and Drug Administration. Pulse oximeters (accuracy and limitations). <https://www.fda.gov/medical-devices/products-and-medical-procedures/pulse-oximeters>
10. ValidateBP. Omron 5 Series upper-arm blood pressure monitor. <https://www.validatebp.org/device/omron-5-series-upper-arm-blood-pressure-monitor/>

Further sources listed in the specification (`docs/spec/02_technical_requirements_v2.md`): Empatica EmbracePlus specifications; NIGHTINGALE multicentre comparison (doi:10.1007/s10877-025-01279-x); AHA cuffless BP statement; CDC STEADI inpatient resources.

## Candidate technical assets (licences to verify before any reuse)

- Edge Impulse fallBT, project 130968 — no licence attached.
- aaqdas/FallDetection — MIT.
- wardacoder/fall-detection-tinyml — CC BY-NC-ND 4.0 (reference only).
- TensorFlow Lite Micro — Apache-2.0.

No model was downloaded, trained or deployed; the demo uses deterministic scripted events.
