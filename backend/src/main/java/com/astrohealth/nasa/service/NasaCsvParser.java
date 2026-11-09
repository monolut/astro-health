package com.astrohealth.nasa.service;

import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.nasa.exception.InvalidCsvException;

import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;

import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Component
public class NasaCsvParser {

    private static final int MAX_ROWS = 50_000;

    private static final Set<String> REQUIRED_HEADERS = Set.of(
            "metric_type",
            "value",
            "unit",
            "measured_at"
    );

    private static final CSVFormat CSV_FORMAT =
            CSVFormat.DEFAULT.builder()
                    .setHeader()
                    .setSkipHeaderRecord(true)
                    .setTrim(true)
                    .build();

    public List<ParsedMetric> parse(InputStream inputStream) {

        try (CSVParser parser = CSVParser.parse(
                inputStream,
                StandardCharsets.UTF_8,
                CSV_FORMAT
        )) {

            validateHeaders(parser);

            List<ParsedMetric> metrics = new ArrayList<>();

            for (CSVRecord record : parser) {

                if (metrics.size() >= MAX_ROWS) {
                    throw new InvalidCsvException(
                            "CSV cannot contain more than " + MAX_ROWS + " rows"
                    );
                }

                metrics.add(parseRecord(record));
            }

            if (metrics.isEmpty()) {
                throw new InvalidCsvException(
                        "CSV file does not contain any data"
                );
            }

            return metrics;

        } catch (IOException exception) {

            throw new InvalidCsvException(
                    "Failed to read CSV file",
                    exception
            );
        }
    }

    private void validateHeaders(CSVParser parser) {

        Set<String> headers = parser.getHeaderMap().keySet();

        if (!headers.containsAll(REQUIRED_HEADERS)) {

            Set<String> missingHeaders = new java.util.HashSet<>(
                    REQUIRED_HEADERS
            );

            missingHeaders.removeAll(headers);

            throw new InvalidCsvException(
                    "Missing required CSV headers: " + missingHeaders
            );
        }
    }

    private ParsedMetric parseRecord(CSVRecord record) {

        long rowNumber = record.getRecordNumber() + 1;

        try {

            MetricType metricType = MetricType.valueOf(
                    record.get("metric_type")
                            .toUpperCase(Locale.ROOT)
            );

            BigDecimal value = new BigDecimal(
                    record.get("value")
            );

            if (value.compareTo(BigDecimal.ZERO) < 0) {
                throw new InvalidCsvException(
                        "Negative metric value at row " + rowNumber
                );
            }

            String unit = record.get("unit");

            if (unit.isBlank()) {
                throw new InvalidCsvException(
                        "Unit cannot be empty at row " + rowNumber
                );
            }

            Instant measuredAt = Instant.parse(
                    record.get("measured_at")
            );

            String externalReference = record.isMapped("external_reference")
                    ? record.get("external_reference")
                    : null;

            if (externalReference != null && externalReference.isBlank()) {
                externalReference = null;
            }

            return new ParsedMetric(
                    metricType,
                    value,
                    unit,
                    measuredAt,
                    externalReference
            );

        } catch (InvalidCsvException exception) {

            throw exception;

        } catch (IllegalArgumentException | DateTimeParseException exception) {

            throw new InvalidCsvException(
                    "Invalid data at CSV row " + rowNumber
                            + ": " + exception.getMessage(),
                    exception
            );
        }
    }

    public record ParsedMetric(
            MetricType metricType,
            BigDecimal value,
            String unit,
            Instant measuredAt,
            String externalReference
    ) {
    }
}