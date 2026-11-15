import XCTest
@testable import AstroHealthCore

final class HealthKitMetricConverterTests: XCTestCase {
    func testConvertsHealthKitValuesToBackendCanonicalUnits() {
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierHeartRate", value: 72),
                       .init(metricType: .heartRate, value: 72, unit: "bpm"))
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierHeartRateVariabilitySDNN", value: 42),
                       .init(metricType: .heartRateVariabilitySDNN, value: 42, unit: "ms"))
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierStepCount", value: 1050),
                       .init(metricType: .stepCount, value: 1050, unit: "count"))
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierActiveEnergyBurned", value: 184.5),
                       .init(metricType: .activeEnergyBurned, value: 184.5, unit: "kcal"))
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierRespiratoryRate", value: 15.2),
                       .init(metricType: .respiratoryRate, value: 15.2, unit: "breaths/min"))
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierOxygenSaturation", value: 0.98),
                       .init(metricType: .oxygenSaturation, value: 98, unit: "%"))
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKCategoryTypeIdentifierSleepAnalysis", value: 5400),
                       .init(metricType: .sleepDuration, value: 1.5, unit: "h"))
        XCTAssertEqual(HealthKitMetricConverter.convert(identifier: "HKWorkoutTypeIdentifier", value: 2700),
                       .init(metricType: .exerciseDuration, value: 45, unit: "min"))
    }

    func testKeepsRepeatingHealthKitDurationPrecisionInJSON() throws {
        let converted = try XCTUnwrap(HealthKitMetricConverter.convert(
            identifier: "HKCategoryTypeIdentifierSleepAnalysis", value: 1))
        XCTAssertEqual(converted.metricType, .sleepDuration)
        XCTAssertEqual(converted.unit, "h")
        XCTAssertEqual(converted.value, 1.0 / 3600.0)

        let sample = SensorMeasurement(externalSampleId: "healthkit:SLEEP_DURATION:one-second-segment",
                                       metricType: converted.metricType, value: converted.value, unit: converted.unit,
                                       measuredAt: Date(timeIntervalSince1970: 1_800_000_000))
        let payload = String(decoding: try AstroHealthJSON.encoder().encode(sample), as: UTF8.self)
        XCTAssertTrue(payload.contains("0.0002777777777777778"), payload)
    }

    func testUnsupportedAndNonFiniteSamplesAreSkipped() {
        XCTAssertNil(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierUnknown", value: 10))
        XCTAssertNil(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierHeartRate", value: .nan))
        XCTAssertNil(HealthKitMetricConverter.convert(identifier: "HKQuantityTypeIdentifierHeartRate", value: .infinity))
    }

    func testSensorPayloadKeepsTheOriginalTimestampAndSampleIdentity() throws {
        let timestamp = Date(timeIntervalSince1970: 1_800_000_000.1234567)
        let sample = SensorMeasurement(externalSampleId: "healthkit:HEART_RATE:ABC",
                                       metricType: .heartRate, value: 81, unit: "bpm",
                                       measuredAt: timestamp, sourceDevice: "Apple Watch")
        let encoded = try AstroHealthJSON.encoder().encode(sample)
        let payload = String(decoding: encoded, as: UTF8.self)
        XCTAssertTrue(payload.contains("2027-01-15T08:00:00.123456"), payload)
        let roundTrip = try AstroHealthJSON.decoder().decode(SensorMeasurement.self, from: encoded)
        XCTAssertEqual(roundTrip.externalSampleId, sample.externalSampleId)
        XCTAssertEqual(roundTrip.measuredAt.timeIntervalSince1970,
                       sample.measuredAt.timeIntervalSince1970, accuracy: 0.000001)
    }
}
