/* Small, deterministic offline help for the local demo. It never reads or stores health records. */
class AstroLocalKnowledge {
    static reply(question) {
        const q = String(question || "").toLocaleLowerCase("en-GB");
        const has = (...terms) => terms.some(term => q.includes(term));
        let answer;

        if (has("urgent", "emergency", "severe pain", "can't breathe", "cannot breathe", "chest pain")) {
            answer = "If this is an emergency or symptoms are worsening rapidly, use the Emergency Center and the approved mission protocol, and contact a clinician or ground control immediately. Local ASTRO cannot evaluate an emergency.";
        } else if (has("check-in", "check in", "self-assessment", "self assessment", "how to report", "report")) {
            answer = "For a check-in, open Self-Assessment, fill in how you feel, and submit the report. In local mode, data does not reach a clinician and is not saved to the database.";
        } else if (has("telemetr", "heart rate", "pulse", "oxygen", "saturat", "temperatur", "blood pressure", "vitals", "measurement")) {
            answer = "Telemetry displays available measurements and their source. DEMO/SIMULATED labels indicate illustrative values, not live measurements. In local mode, I do not have access to your personal values or history.";
        } else if (has("alert", "warning", "risk")) {
            answer = "In Smart Alerts, you can view alerts, their severity level, and acknowledgment steps. Check the source and timestamp; in local mode, no personal alerts are loaded. For an urgent issue, follow the mission protocol.";
        } else if (has("procedur", "protocol", "guided")) {
            answer = "Guided Procedures presents the steps of the selected protocol. Follow the approved mission instructions and request clinician confirmation when required by the procedure.";
        } else if (has("exercise", "training", "workout", "fitness")) {
            answer = "The Exercise page organizes available training sessions and guidance. In this local version, I do not know your individual plan; follow the program approved by the clinical team.";
        } else if (has("sleep", "recovery", "rest")) {
            answer = "Sleep and recovery can influence well-being and performance. Check the recorded values on the monitoring pages; local ASTRO cannot view personal data or diagnose a clinical issue.";
        } else if (has("nasa", "donki", "osdr", "space data")) {
            answer = "The NASA Data Center groups data regarding missions and the space environment. Check the source label and update timestamp to distinguish external data from local examples.";
        } else if (has("database", "my data", "history", "my records", "records")) {
            answer = "I am in local mode: I do not connect to the database, read your file, or save the conversation after you close the page. For personal history, enable API Mode and connect to the backend.";
        } else if (has("hello", "hi ", "hey", "who are you", "greetings")) {
            answer = "Hello! I'm ASTRO, your demo companion. I can guide you through the app's pages and explain their features; in local mode, I cannot see personal clinical data.";
        } else {
            answer = "I can explain the app's features: check-in, telemetry, alerts, procedures, exercise, or the NASA Data Center. Local responses are informational and general; I do not have access to your records and do not provide diagnoses or personalized guidance.";
        }
        return `${answer} Local demo response · no database.`;
    }
}
window.AstroLocalKnowledge = AstroLocalKnowledge;