# AstroHealth AI: medical research foundation

**Reviewed:** 2026-11-14  
**Purpose:** Identify spaceflight health domains that can inform monitoring UX and context retrieval. This is background research, not a source of clinical thresholds or autonomous treatment rules.

## Findings and relevance

| Domain | Established findings relevant to monitoring | Potential AstroHealth use | Limits |
|---|---|---|---|
| Cardiovascular adaptation | Microgravity alters fluid distribution and cardiovascular function. NASA identifies cardiovascular adaptation as a human-system risk and notes that evidence for lifetime outcomes remains limited by mission duration and follow-up. | Preserve longitudinal heart-rate and other recorded measurements; show individual trend only when comparable measurements exist. | A general spaceflight risk does not establish an individual's diagnosis or a cutoff for intervention. |
| Musculoskeletal fitness and bone | Reduced loading in microgravity is associated with loss of bone and muscle fitness; exercise is a countermeasure, but monitoring data cannot alone establish its effectiveness for an individual. | Display recorded exercise alongside measurements and symptom reports without implying causality. | Exercise completion and changes in measures are observational; no causal claim is justified. |
| Sleep, fatigue and workload | NASA HRP identifies sleep loss, circadian desynchronization and workload as risks to performance and health. | Surface astronaut-reported sleep/fatigue and check-in trends; keep missing reports distinct from worsening health. | Self-report and schedule context are incomplete; no diagnosis or universal sleep threshold is added here. |
| Space adaptation sickness and headache | NASA's 2025 technical brief describes symptoms reported during adaptation that can include headache, drowsiness and other complaints; symptom severity ranges and causes are not settled. | Preserve exact astronaut wording and time course; identify recurrence or worsening reports for clinician review. | A symptom overlap is not evidence of a cause; the AI must not attribute a headache to microgravity or another exposure. |
| Behavioral health and isolation | NASA HRP tracks behavioral health, cognition and performance in isolated and confined mission environments. | Support longitudinal self-report and clinician review with privacy and clear provenance. | Contextual and individual factors are substantial; automated interpretation is limited. |
| Hydration and nutrition | NASA describes hydration, nutrition, fluid shifts and urinary health as interacting monitoring concerns in spaceflight. | Include existing measurements and astronaut reports in the timeline where available. | The current AstroHealth data model does not comprehensively capture diet or hydration; do not infer either from absent data. |
| Communication delay and medical autonomy | NASA exploration planning identifies distance from Earth and constrained medical resources as operational challenges. | Design local inference, persistent records and honest queued/delivery states. | Local availability does not make software a substitute for crew medical procedures or a clinician. |

## Evidence sources

1. NASA Human Research Program, **Human Research Program Evidence**. Living index to evidence reports for cardiovascular adaptation, sleep/workload, nutrition, musculoskeletal fitness, behavioral health and exploration medical capability. Accessed 2026-11-14. <https://humanresearchroadmap.nasa.gov/evidence/>
2. NASA, **Risks of Human Spaceflight**. Overview of HRP risks and hazards, including cardiovascular and musculoskeletal fitness and behavioral performance. Accessed 2026-11-14. <https://www.nasa.gov/hrp/risks/>
3. NASA OCHMO, **NASA-STD-3001 Medical Technical Brief OCHMO-MTB-004: Space Adaptation Sickness** (2025). Describes reported symptoms and uncertainty about mechanisms. <https://www.nasa.gov/wp-content/uploads/2025/09/ochmo-mtb-004-space-adaptation-sickness-sas.pdf>
4. NASA, **Fundamentals of Human Health**. Summary of spaceflight health hazards, including sleep, SANS, hydration and other physiological changes. Accessed 2026-11-14. <https://www.nasa.gov/reference/fundamentals-of-human-health/>
5. NASA Human Research Roadmap, **Risk of Cardiovascular Adaptations Contributing to Adverse Mission Performance and Health Outcomes**. Evidence summary and explicit limitations of long-term follow-up. Accessed 2026-11-14. <https://humanresearchroadmap.nasa.gov/risks/risk.aspx?i=179>
6. NASA Human Research Roadmap, **Risk of Performance Decrements and Adverse Health Outcomes Resulting from Sleep Loss, Circadian Desynchronization, and Work Overload**. Accessed 2026-11-14. <https://humanresearchroadmap.nasa.gov/Risks/risk.aspx?i=100>
7. NASA, **Behavioral Health Risk**. Overview of isolation/confinement and behavioral performance research. Accessed 2026-11-14. <https://www.nasa.gov/directorates/esdmd/hhp/behavioral-health-risk/>
8. White RJ, Averner M. **Humans in space**. *Nature* 2001;409:1115-1118. DOI: <https://doi.org/10.1038/35059243> (foundational overview; older and not used for thresholds).
9. Afshinnekoo E, et al. **The NASA Twins Study: A multidimensional analysis of a year-long human spaceflight**. *Science* 2019;364:eaau8650. DOI: <https://doi.org/10.1126/science.aau8650> (single twin pair; valuable breadth, limited generalizability).
10. Pessini MA, et al. **Human Physiological Limitations to Long-Term Spaceflight and Living in Space** (2023). PubMed record and review. <https://pubmed.ncbi.nlm.nih.gov/37194175/>.
11. Mühlbauer E, et al. **Long-term space missions’ effects on the human organism: what we do know and what requires further research** (2024). *Frontiers in Physiology*. <https://doi.org/10.3389/fphys.2024.1284644>.

## Evidence interpretation rules

- The NASA HRP evidence index summarizes risk knowledge; it is not a patient-specific care protocol.
- Mission cohorts are small and heterogeneous. Ground analogs, short missions and animal studies do not transfer directly to an individual astronaut.
- Symptoms such as headache and fatigue are nonspecific. AstroHealth records reported facts and temporal patterns only; it must not infer etiology from co-occurrence.
- No threshold in this document is introduced as an official NASA clinical standard. Existing application alert rules are separately labeled demonstration rules and require clinical governance before operational use.
- A personal baseline is only described when enough comparable observations exist. Lack of observations is reported as insufficient data, never as a healthy result.
