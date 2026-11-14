# AstroHealth local AI medical intelligence architecture

**Status:** Local-first MVP architecture; clinical validation and operational deployment are not implied.

## Existing application integration

The system is a Spring Boot 4 / Java 21 backend with PostgreSQL, JPA, Flyway, JWT authentication and a static HTML/CSS/JavaScript frontend. Existing records are authoritative: `HealthCheckIn` stores symptom text and observations; `HealthMetric` stores measurements; `ExerciseSession` stores exercise; `MedicalAlert` is created by the deterministic `HealthAlertEngine`; chat messages retain doctor/astronaut sender role. The astronaut is derived from the authenticated `User`, never accepted as a self-selected patient identity.

AI context retrieval queries only that astronaut's records and uses short, bounded recent windows. Doctor access must be checked against the current crew assignment. The assistant's message store is separate from doctor chat, and AI responses are labeled as assistant content.

## Local model profile

The repository already configures Ollama at `http://localhost:11434` and defaults to `qwen3.5:4b`. The Ollama model registry lists the 4B quantized model at roughly 3.3–4.0 GB before runtime/context overhead. It is a practical starting profile for a developer workstation, not a validated medical model. The exact host RAM/GPU could not be read in the restricted execution environment, so hardware-specific throughput has not been benchmarked. Configure `OLLAMA_MODEL` and `OLLAMA_BASE_URL` for deployment and measure latency/memory on the target device. Keep the provider behind a replaceable interface.

The core health assistant must call Ollama only. Existing AI insight routing for individual metric explanations is a separate legacy path and may have remote providers configured; that path is not the local longitudinal assistant. For offline production, network egress must be disabled or otherwise controlled at deployment, models preloaded, and local readiness monitored.

## Separated responsibilities

- **Inference:** Ollama client; bounded prompts, timeout, strict response parsing, safe fallback on unavailable/invalid model output.
- **Retrieval:** existing repositories for check-ins, metrics, exercise, alerts and chat; identity/crew scoping enforced server-side.
- **Longitudinal memory:** symptom reports preserve verbatim astronaut text and optional explicitly supplied duration/severity; daily summaries preserve generation date, provenance/version and deterministic observations.
- **Trend rules:** recurrence, persistence and direction are based on recorded reports only. A trend is a monitoring observation, not a diagnosis or severity score. Insufficient history is explicit.
- **Doctor instructions:** original doctor chat message is preserved; extracted/entered care tasks remain pending doctor confirmation before activation. Only the assigned doctor may confirm/update/cancel. The assistant cannot create a prescription or change treatment.
- **Alerts:** existing deterministic `HealthAlertEngine` remains independent. This MVP does not allow the LLM to trigger or alter critical alerts. Symptom trends can flag medical review; no delivery is claimed without a confirmed channel.
- **Daily summaries:** deterministic aggregation from data already present; stored by astronaut and mission-local date. No inference from missing data.
- **Reports/UI:** astronaut AI assistant and medical operations overview expose provenance and the records/date range behind observations.

## Safety, security and privacy

No diagnosis, medication advice, or autonomous care-plan edits. The model is instructed to identify uncertainty and use emergency instructions already configured by the mission; it is not the emergency detector. Every persisted observation identifies source/model or rule version. Avoid logging prompt bodies, symptoms, messages or tokens. JWT identity and current crew assignment scope every patient-specific query. Never send all history to the model; retrieve bounded relevant context and keep patient contexts isolated.

## Offline and known limitations

Ollama inference can run without internet after the model is present locally. PostgreSQL and the frontend/backend must also be deployed locally for full offline use. Existing outbound notification delivery is not an offline guarantee; pending/delivered states must be tracked by an implementation before claiming delivery. This MVP does not provide validated clinical rules, professional medical device status, model performance validation, encrypted at-rest deployment configuration, independent clinical audit, or guaranteed communications. Missing data is not treated as deterioration.

## Validation status

See the final implementation report in the Codex response. Synthetic tests must be labeled as tests and must never be inserted as real patient/NASA records.

## MVP capabilities and remaining work

Implemented backend routes are under `/api/v1/astronauts/me/ai` and `/api/v1/doctors/me/ai`. The authenticated astronaut identity is resolved server-side. Symptom records preserve the original report, optional self-rated 0–10 severity and duration. In chat, first-person symptom capture currently recognizes a limited English/Romanian/Russian keyword set; unknown wording can still be reported through the structured symptom API but is not automatically normalized. This heuristic needs usability and language coverage work before operational use.

The daily scheduled job persists the previous mission-local day. Its evidence JSON lists source record IDs and data provenance. Simulated/reference-only records are labeled and do not drive symptom recurrence trends. Exercise session provenance is now explicit (`MANUAL`, `SENSOR`, `NASA_OSDR`, `SIMULATED`). A doctor can view trends, stored summaries, instructions and evidence, create an instruction in pending-confirmation state, and confirm/cancel it. Astronauts can view active instructions and mark an active instruction complete.

Not implemented in this MVP: automatic extraction of instructions from doctor chat, automatic schedule/adherence or overdue evaluation, model-extracted symptom attributes beyond guarded keyword matching, individual measurement-baseline classification, symptom-triggered notifications or doctor alert acknowledgement for AI observations, queue/delivery tracking for offline notifications, full timeline charting, clinical validation, and model quality evaluation. The Ollama endpoint/model has not been exercised in the test suite, and target hardware latency/RAM have not been benchmarked. The app's database/backend must be deployed locally for end-to-end offline use. No notification is represented as delivered. These gaps are intentional boundaries, not capabilities that should be assumed from the current UI.

The backend test suite verifies trend classification, crew authorization for care instructions, existing backend behavior, persistence startup and API access control. Frontend verification currently consists of JavaScript syntax checks and diff whitespace checks; no automated browser/UI test suite exists.

Personal measurement comparisons use only the same astronaut's MANUAL/SENSOR records, same metric type and unit. The existing `app.analytics.minimum-samples` setting (default 5) is applied to the preceding 30-day sample count; below it the system returns `INSUFFICIENT_PERSONAL_BASELINE` and no baseline average. This is a data sufficiency setting, not a medical threshold. The comparison is descriptive (recent period against that astronaut's prior period) and is not labeled stable, abnormal or clinically worsening.
