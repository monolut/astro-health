package com.astrohealth.ai.longitudinal.service;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

public final class SymptomTrendAnalyzer {
    private SymptomTrendAnalyzer() {}

    public record Observation(Instant at, Integer severity) {}
    public record Result(String classification, int reportCount, Integer earliestSeverity,
                         Integer latestSeverity, String evidence) {}

    public static Result analyze(String symptomKey, List<Observation> observations) {
        List<Observation> ordered = observations.stream().sorted(Comparator.comparing(Observation::at)).toList();
        List<Integer> scored = ordered.stream().map(Observation::severity).filter(Objects::nonNull).toList();
        Integer earliest = scored.isEmpty() ? null : scored.get(0);
        Integer latest = scored.isEmpty() ? null : scored.get(scored.size() - 1);
        String classification = ordered.size() >= 3 ? "RECURRENT" : ordered.size() == 2 ? "REPEATED" : "INSUFFICIENT_DATA";
        if (earliest != null && latest != null && latest > earliest) classification = "WORSENING_REPORTED";
        if (earliest != null && latest != null && latest < earliest) classification = "IMPROVING_REPORTED";
        String severityEvidence = earliest == null || latest == null
                ? "comparable numeric severity is unavailable"
                : "reported severity changed from " + earliest + " to " + latest + " on a 0-10 self-report scale";
        return new Result(classification, ordered.size(), earliest, latest,
                ordered.size() + " astronaut-reported record(s) for " + symptomKey + " in the analyzed period; "
                        + severityEvidence + ". This is an observation, not a diagnosis or causal finding.");
    }
}
