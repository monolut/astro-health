import Foundation

public enum SensorMetricType: String, Codable, CaseIterable, Sendable {
    case heartRate = "HEART_RATE"
    case heartRateVariabilitySDNN = "HEART_RATE_VARIABILITY_SDNN"
    case stepCount = "STEP_COUNT"
    case activeEnergyBurned = "ACTIVE_ENERGY_BURNED"
    case respiratoryRate = "RESPIRATORY_RATE"
    case sleepDuration = "SLEEP_DURATION"
    case oxygenSaturation = "SPO2"
    case wristTemperature = "WRIST_TEMPERATURE"
    case exerciseDuration = "EXERCISE_DURATION"
}

public struct ConvertedHealthMetric: Equatable, Sendable {
    public let metricType: SensorMetricType
    public let value: Double
    public let unit: String

    public init(metricType: SensorMetricType, value: Double, unit: String) {
        self.metricType = metricType
        self.value = value
        self.unit = unit
    }
}

public enum HealthKitMetricConverter {
    public static func convert(identifier: String, value: Double) -> ConvertedHealthMetric? {
        guard value.isFinite else { return nil }
        switch identifier {
        case "HKQuantityTypeIdentifierHeartRate":
            return .init(metricType: .heartRate, value: value, unit: "bpm")
        case "HKQuantityTypeIdentifierHeartRateVariabilitySDNN":
            return .init(metricType: .heartRateVariabilitySDNN, value: value, unit: "ms")
        case "HKQuantityTypeIdentifierStepCount":
            return .init(metricType: .stepCount, value: value, unit: "count")
        case "HKQuantityTypeIdentifierActiveEnergyBurned":
            return .init(metricType: .activeEnergyBurned, value: value, unit: "kcal")
        case "HKQuantityTypeIdentifierRespiratoryRate":
            return .init(metricType: .respiratoryRate, value: value, unit: "breaths/min")
        case "HKQuantityTypeIdentifierOxygenSaturation":
            return .init(metricType: .oxygenSaturation, value: value * 100, unit: "%")
        case "HKQuantityTypeIdentifierAppleSleepingWristTemperature":
            return .init(metricType: .wristTemperature, value: value, unit: "°C")
        case "HKCategoryTypeIdentifierSleepAnalysis":
            return .init(metricType: .sleepDuration, value: value / 3600, unit: "h")
        case "HKWorkoutTypeIdentifier":
            return .init(metricType: .exerciseDuration, value: value / 60, unit: "min")
        default:
            return nil
        }
    }
}

public struct SensorMeasurement: Codable, Equatable, Identifiable, Sendable {
    public let externalSampleId: String
    public let metricType: SensorMetricType
    public let value: Double
    public let unit: String
    public let measuredAt: Date
    public let sourceDevice: String?

    public var id: String { externalSampleId }

    public init(externalSampleId: String, metricType: SensorMetricType, value: Double,
                unit: String, measuredAt: Date, sourceDevice: String? = nil) {
        self.externalSampleId = externalSampleId
        self.metricType = metricType
        self.value = value
        self.unit = unit
        self.measuredAt = measuredAt
        self.sourceDevice = sourceDevice
    }
}

public struct SensorSyncRequest: Codable, Sendable {
    public let measurements: [SensorMeasurement]
    public let deletedSampleIds: [String]

    public init(measurements: [SensorMeasurement] = [], deletedSampleIds: [String] = []) {
        self.measurements = measurements
        self.deletedSampleIds = deletedSampleIds
    }
}

public struct SensorSyncResponse: Codable, Sendable {
    public let createdCount: Int
    public let duplicateCount: Int
    public let deletedCount: Int
    public let synchronizedAt: Date
}

public struct AuthTokenResponse: Codable, Sendable {
    public let accessToken: String
    public let tokenType: String
    public let expiresIn: Int64
    public let userId: String
    public let email: String
    public let role: String
    public let astronautId: Int64?
    public let crewId: String?
}

public struct SensorMetricRecord: Codable, Identifiable, Sendable {
    public let id: Int64
    public let astronautId: Int64
    public let metricType: String
    public let value: Double
    public let unit: String
    public let measuredAt: Date
    public let source: String
    public let externalReference: String?
    public let sourceDevice: String?
    public let createdAt: Date
}

public struct SensorMetricPage: Codable, Sendable {
    public let content: [SensorMetricRecord]
    public let totalPages: Int
}

public struct SensorHistoryResponse: Codable, Sendable {
    public let latestMeasurements: [SensorMetricRecord]
    public let history: SensorMetricPage
    public let lastSynchronizedAt: Date?
}

public enum AstroHealthJSON {
    public static func encoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .custom { date, encoder in
            var value = encoder.singleValueContainer()
            try value.encode(iso8601String(from: date))
        }
        return encoder
    }

    private static func iso8601String(from date: Date) -> String {
        let epoch = date.timeIntervalSince1970
        var wholeSeconds = floor(epoch)
        var nanoseconds = Int(((epoch - wholeSeconds) * 1_000_000_000).rounded())
        if nanoseconds >= 1_000_000_000 {
            wholeSeconds += 1
            nanoseconds = 0
        }

        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
        let base = formatter.string(from: Date(timeIntervalSince1970: wholeSeconds))
        guard nanoseconds != 0 else { return base + "Z" }
        let fraction = String(format: "%09d", nanoseconds).replacingOccurrences(of: "0+$", with: "", options: .regularExpression)
        return "\(base).\(fraction)Z"
    }

    public static func decoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let value = try decoder.singleValueContainer().decode(String.self)
            let fractional = ISO8601DateFormatter()
            fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            if let date = fractional.date(from: value) { return date }
            let standard = ISO8601DateFormatter()
            standard.formatOptions = [.withInternetDateTime]
            if let date = standard.date(from: value) { return date }
            throw DecodingError.dataCorruptedError(in: try decoder.singleValueContainer(),
                                                   debugDescription: "Invalid ISO-8601 timestamp")
        }
        return decoder
    }
}
