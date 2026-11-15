# Jury questions and defensible answers

Answers are intentionally bounded to this repository and the cited sources. Keep them to roughly 15–30 seconds each.

1. **Where exactly does your data come from?**  
   From authenticated astronaut-entered measurements and check-ins, a wearable ingestion API, optional NASA OSDR CSV imports, optional NASA DONKI/OSDR metadata sync, plus clearly labeled synthetic demo data. The provenance field distinguishes these sources.

2. **Are you using real NASA datasets or simulated data?**  
   The default demo records are synthetic. The NASA Data Center code can sync DONKI events and OSDR study metadata, and a doctor can import an OSDR-format CSV. We did not verify a live sync or import in this environment, so I will not claim our health demo values came from NASA.

3. **How do you ensure scientific validity?**  
   We ground the problem framing in NASA HRP and cite NASA/NLM/NIDDK references. That is not clinical validation of ASTRA. We disclose that measurements, cutoffs, and analytics need review and validation before operational use.

4. **What happens if an astronaut's condition suddenly deteriorates?**  
   The current manual-measurement rules can create an informational alert for a small set of metrics. This is not an emergency response service; the crew must follow approved mission procedures and contact the assigned medical professional. Wearable samples do not currently trigger per-sample alerts.

5. **How does the alert system work?**  
   On manual measurement submission, the backend evaluates heart rate, SpO₂, sleep duration, and self-reported fatigue against fixed demonstration rules, saves any matched alert with a link to its source metric, then publishes a crew notification event. Demo alerts are seeded separately and read-only.

6. **How do you determine whether someone is at risk?**  
   We do not calculate a validated medical risk score. We show recorded observations, configured rule matches, personal comparisons, and exploratory statistical patterns for human review.

7. **What analytical methods do the graphs use?**  
   Most are direct time-series plots. Insights groups dated measurements into daily medians and, when there are enough points, applies prototype Shewhart/Nelson/Western Electric rules, EWMA, CUSUM, moving averages, and Spearman rank correlation. These are not validated clinical outputs.

8. **Do you use machine learning or AI?**  
   The current health analytics are deterministic rules and descriptive statistics. Astro AI can use configured Ollama/Gemini providers or a fallback response, and longitudinal summaries/symptom groupings are rule-based. It is not a trained clinical model and must not diagnose or prescribe.

9. **How does your Digital Twin work?**  
   It loads a GLB model in the browser and supports 3D exploration and selection of supported regions. It is an interactive visualization; it is not reconstructed from a medical scan or dynamically driven by physiology.

10. **How does it help when communication with Earth is limited?**  
    It organizes recorded observations, references, and local procedure access in one interface. Offline autonomy and communication-delay performance have not been validated as an operational capability.

11. **How is it useful to medical personnel?**  
    An authenticated doctor can review crew members, measurement histories, check-ins, exercise records, and alerts within the assigned crew. This is a prototype review workflow, not a replacement for clinical records or mission medical operations.

12. **What makes it different from a regular health app?**  
    It brings together astronaut self-report, crew review, habitat context, NASA research discovery, mission procedures, and a 3D twin concept. Several sources are demonstrative; the value is the mission-focused workflow prototype, not an established clinical advantage.

13. **What are the current limitations?**  
    No clinical validation, no real crew dataset in this demo, no spacecraft sensor connection, no health prediction/risk score, no complete laboratory panel, and database startup/migrations were not verified in this review because PostgreSQL was unavailable.

14. **How could this connect to spacecraft sensors?**  
    The backend has a source-aware metric model and an Apple Watch heart-rate ingestion endpoint. A real spacecraft integration would still need approved interfaces, calibration, message security, buffering/offline sync, device metadata, and end-to-end validation.

15. **How would it work on a Mars mission?**  
    The current prototype could organize locally stored observations and reference material, but delayed communications, local autonomy, device failure, and mission certification have not been tested. Those are design and validation requirements, not current guarantees.

16. **How do you handle missing or inaccurate measurements?**  
    Units and broad input bounds are checked; Insights excludes invalid values, missing units, duplicate timestamps, and reports gaps/insufficient data. These checks do not prove a sensor is calibrated or a value is accurate.

17. **How do you prevent false alarms?**  
    Current rules are intentionally limited, source-aware, and duplicate-protected per metric record. That does not quantify false-alarm rates. Simulated alerts are read-only, and thresholds require validation with mission clinicians.

18. **What is actually functional in the MVP?**  
    The code implements static frontend views, authenticated API routes for manual metrics/check-ins/exercise, a 3D GLB viewer, crew/alert APIs, a NASA metadata/event integration path, an Apple Watch sample endpoint, and rule/statistical analysis. In this review, compilation/unit checks may be verified separately, but backend/database end-to-end behavior was not run because PostgreSQL was unavailable.

19. **What would you develop next?**  
    Verify database migrations on a safe test database, complete role-based end-to-end tests, review the rules with clinicians, connect a real device in a controlled test, measure false alarms, and validate the UI with astronauts/medical staff.

20. **What is the most important impact?**  
    A clearer shared view of observations and provenance could help people review what was recorded and when. Any operational or health outcome benefit remains to be demonstrated.

21. **Does a NASA DONKI solar event estimate an astronaut's radiation dose here?**  
    No. DONKI records event context. Dose assessment needs suitable spacecraft/crew dosimetry and exposure analysis; the application keeps those concepts separate.

22. **Does an OSDR study shown in the Data Center mean its result is applied to a crew member?**  
    No. The sync stores study metadata for discovery. A separate CSV-import route can place mapped observations into a crew member's history, but that requires source/accession context and is not a live OSDR feed.

23. **What does a red or critical alert mean?**  
    It is a workflow severity generated by a configured rule or a labeled demo scenario. It is not a universal medical color code or automatic diagnosis. For real operations the approved medical process governs response.

24. **Are your profiles and values from astronauts?**  
    The demo profiles and measurements created by the seeder are fictional. Only records entered/imported by an authorized user or verified external source should be described as real, and provenance must be shown.

25. **Can ASTRA replace mission control or a flight surgeon?**  
    No. It is a software prototype for collecting and reviewing records. It does not diagnose, prescribe, triage emergencies, or replace flight medical authority.
