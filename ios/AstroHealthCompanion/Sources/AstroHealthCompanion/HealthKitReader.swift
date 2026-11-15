import Foundation
import HealthKit

struct HealthKitSampleSpec {
    enum Kind { case quantity(HKUnit), sleep, workout }
    let type: HKSampleType
    let kind: Kind
    let metricName: String
    let outputUnit: String
}

struct HealthKitReadBatch {
    let measurements: [SensorMeasurement]
    let deletedSampleIds: [String]
    let anchor: HKQueryAnchor?
    let returnedCount: Int
    let newestSampleAt: Date?
    let newestSampleUnit: String?
    let rejectionReasons: [String: Int]
}

@MainActor
final class HealthKitReader {
    private let store = HKHealthStore()
    private var observerQueries: [HKObserverQuery] = []
    private let pageSize = 500

    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    func requestReadAuthorization() async throws {
        guard isAvailable else {
            throw NSError(domain: "AstroHealth.HealthKit", code: 1,
                          userInfo: [NSLocalizedDescriptionKey: "Apple Health is not available on this device."])
        }
        let types = sampleSpecs().map(\.type)
        try await store.requestAuthorization(toShare: [], read: Set<HKObjectType>(types))
    }

    func startBackgroundObservers(onChange: @escaping @MainActor () async -> Void,
                                  onStatus: @escaping @MainActor (String) -> Void) {
        guard isAvailable, observerQueries.isEmpty else { return }
        for spec in sampleSpecs() {
            let query = HKObserverQuery(sampleType: spec.type, predicate: nil) { _, completion, error in
                if let error {
                    let message = "HealthKit background observer failed for \(spec.metricName): \(error.localizedDescription)"
                    Task { @MainActor in onStatus(message) }
                    completion()
                    return
                }
                Task { @MainActor in
                    await onChange()
                    completion()
                }
            }
            observerQueries.append(query)
            store.execute(query)
            store.enableBackgroundDelivery(for: spec.type, frequency: .hourly) { success, error in
                guard !success else { return }
                let detail = error?.localizedDescription ?? "not supported by this type or app configuration"
                let message = "Background delivery unavailable for \(spec.metricName): \(detail). Manual sync remains available."
                Task { @MainActor in onStatus(message) }
            }
        }
    }

    /// Independent, bounded read used to distinguish an empty/stale anchor from unreadable HealthKit data.
    func readRecent(for spec: HealthKitSampleSpec, since: Date) async throws -> HealthKitReadBatch {
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<HealthKitReadBatch, Error>) in
            // Include duration samples that overlap the window even when they began before it.
            let predicate = HKQuery.predicateForSamples(withStart: since, end: Date(), options: [])
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let query = HKSampleQuery(sampleType: spec.type, predicate: predicate, limit: pageSize,
                                      sortDescriptors: [sort]) { _, samples, error in
                if let error { continuation.resume(throwing: error); return }
                let objects = samples ?? []
                let conversion = self.convert(objects, with: spec)
                continuation.resume(returning: HealthKitReadBatch(
                    measurements: conversion.measurements, deletedSampleIds: [], anchor: nil,
                    returnedCount: objects.count,
                    newestSampleAt: objects.map(\.endDate).max(),
                    newestSampleUnit: conversion.measurements.first?.unit ?? spec.outputUnit,
                    rejectionReasons: conversion.rejectionReasons))
            }
            store.execute(query)
        }
    }

    func readChanges(for spec: HealthKitSampleSpec, anchor: HKQueryAnchor?) async throws -> HealthKitReadBatch {
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<HealthKitReadBatch, Error>) in
            let query = HKAnchoredObjectQuery(type: spec.type, predicate: nil, anchor: anchor,
                                              limit: pageSize) { _, samples, deleted, nextAnchor, error in
                if let error { continuation.resume(throwing: error); return }
                let objects = samples ?? []
                let conversion = self.convert(objects, with: spec)
                let deletedObjects = deleted ?? []
                var deletions = deletedObjects.map {
                    "healthkit:\(self.metricPrefix(for: spec)):\($0.uuid.uuidString)"
                }
                if case .workout = spec.kind {
                    deletions += deletedObjects.map {
                        "healthkit:\(SensorMetricType.activeEnergyBurned.rawValue):\($0.uuid.uuidString):workout"
                    }
                }
                continuation.resume(returning: HealthKitReadBatch(
                    measurements: conversion.measurements, deletedSampleIds: deletions,
                    anchor: nextAnchor ?? anchor,
                    returnedCount: objects.count + deletedObjects.count,
                    newestSampleAt: objects.map(\.endDate).max(),
                    newestSampleUnit: conversion.measurements.first?.unit ?? spec.outputUnit,
                    rejectionReasons: conversion.rejectionReasons))
            }
            store.execute(query)
        }
    }

    func specsForSync() -> [HealthKitSampleSpec] { sampleSpecs() }

    func restoreAnchor(for key: String) -> HKQueryAnchor? {
        guard let data = UserDefaults.standard.data(forKey: "healthkit.anchor.\(key)") else { return nil }
        return try? NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: data)
    }

    func storeAnchor(_ anchor: HKQueryAnchor?, for key: String) throws {
        guard let anchor else { return }
        let data = try NSKeyedArchiver.archivedData(withRootObject: anchor, requiringSecureCoding: true)
        UserDefaults.standard.set(data, forKey: "healthkit.anchor.\(key)")
    }

    private func sampleSpecs() -> [HealthKitSampleSpec] {
        var specs: [HealthKitSampleSpec] = []
        func quantity(_ identifier: HKQuantityTypeIdentifier, unit: HKUnit, name: String, outputUnit: String) {
            if let type = HKObjectType.quantityType(forIdentifier: identifier) {
                specs.append(.init(type: type, kind: .quantity(unit), metricName: name, outputUnit: outputUnit))
            }
        }
        quantity(.heartRate, unit: .count().unitDivided(by: .minute()), name: "Heart rate", outputUnit: "bpm")
        quantity(.heartRateVariabilitySDNN, unit: .secondUnit(with: .milli), name: "HRV SDNN", outputUnit: "ms")
        quantity(.stepCount, unit: .count(), name: "Steps", outputUnit: "count")
        quantity(.activeEnergyBurned, unit: .kilocalorie(), name: "Active energy", outputUnit: "kcal")
        quantity(.respiratoryRate, unit: .count().unitDivided(by: .minute()), name: "Respiratory rate", outputUnit: "breaths/min")
        quantity(.oxygenSaturation, unit: .percent(), name: "Blood oxygen", outputUnit: "%")
        quantity(.appleSleepingWristTemperature, unit: .degreeCelsius(), name: "Wrist temperature", outputUnit: "°C")
        if let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
            specs.append(.init(type: type, kind: .sleep, metricName: "Sleep", outputUnit: "h (from seconds)"))
        }
        specs.append(.init(type: HKObjectType.workoutType(), kind: .workout,
                           metricName: "Workout", outputUnit: "min (from seconds)"))
        return specs
    }

    private func metricPrefix(for spec: HealthKitSampleSpec) -> String {
        if case .sleep = spec.kind { return SensorMetricType.sleepDuration.rawValue }
        if case .workout = spec.kind { return SensorMetricType.exerciseDuration.rawValue }
        return metricForIdentifier(spec.type.identifier)
    }

    private func metricForIdentifier(_ identifier: String) -> String {
        switch identifier {
        case HKQuantityTypeIdentifier.heartRate.rawValue: return SensorMetricType.heartRate.rawValue
        case HKQuantityTypeIdentifier.heartRateVariabilitySDNN.rawValue: return SensorMetricType.heartRateVariabilitySDNN.rawValue
        case HKQuantityTypeIdentifier.stepCount.rawValue: return SensorMetricType.stepCount.rawValue
        case HKQuantityTypeIdentifier.activeEnergyBurned.rawValue: return SensorMetricType.activeEnergyBurned.rawValue
        case HKQuantityTypeIdentifier.respiratoryRate.rawValue: return SensorMetricType.respiratoryRate.rawValue
        case HKQuantityTypeIdentifier.oxygenSaturation.rawValue: return SensorMetricType.oxygenSaturation.rawValue
        case HKQuantityTypeIdentifier.appleSleepingWristTemperature.rawValue: return SensorMetricType.wristTemperature.rawValue
        default: return "UNSUPPORTED"
        }
    }

    private func convert(_ samples: [HKSample], with spec: HealthKitSampleSpec)
        -> (measurements: [SensorMeasurement], rejectionReasons: [String: Int]) {
        var measurements: [SensorMeasurement] = []
        var rejected: [String: Int] = [:]
        for sample in samples {
            let converted = map(sample, with: spec)
            if converted.measurements.isEmpty {
                rejected[converted.rejectionReason ?? "No supported value"] = (rejected[converted.rejectionReason ?? "No supported value"] ?? 0) + 1
            } else {
                measurements.append(contentsOf: converted.measurements)
            }
        }
        return (measurements, rejected)
    }

    private func map(_ sample: HKSample, with spec: HealthKitSampleSpec)
        -> (measurements: [SensorMeasurement], rejectionReason: String?) {
        let device = sample.device.map {
            [$0.manufacturer, $0.model, $0.name].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
        }
        let timestamp = sample.endDate
        let sampleId: (SensorMetricType) -> String = { "healthkit:\($0.rawValue):\(sample.uuid.uuidString)" }
        switch spec.kind {
        case .quantity(let unit):
            guard let quantity = sample as? HKQuantitySample else { return ([], "Not a quantity sample") }
            guard let converted = HealthKitMetricConverter.convert(identifier: spec.type.identifier,
                                                                    value: quantity.quantity.doubleValue(for: unit)) else {
                return ([], "Unsupported metric or non-finite quantity")
            }
            return ([.init(externalSampleId: sampleId(converted.metricType), metricType: converted.metricType,
                           value: converted.value, unit: converted.unit, measuredAt: sample.startDate,
                           sourceDevice: device)], nil)
        case .sleep:
            guard let category = sample as? HKCategorySample else { return ([], "Not a sleep category sample") }
            guard HKCategoryValueSleepAnalysis.allAsleepValues.contains(where: { $0.rawValue == category.value }) else {
                return ([], "Sleep stage is awake, in-bed, or otherwise not an asleep interval")
            }
            guard let converted = HealthKitMetricConverter.convert(identifier: HKCategoryTypeIdentifier.sleepAnalysis.rawValue,
                                                                    value: sample.endDate.timeIntervalSince(sample.startDate)) else {
                return ([], "Invalid sleep duration")
            }
            return ([.init(externalSampleId: sampleId(converted.metricType), metricType: converted.metricType,
                           value: converted.value, unit: converted.unit, measuredAt: timestamp,
                           sourceDevice: device)], nil)
        case .workout:
            guard let workout = sample as? HKWorkout else { return ([], "Not a workout sample") }
            guard let converted = HealthKitMetricConverter.convert(identifier: "HKWorkoutTypeIdentifier",
                                                                    value: workout.duration) else {
                return ([], "Invalid workout duration")
            }
            var measurements = [SensorMeasurement(externalSampleId: sampleId(converted.metricType),
                metricType: converted.metricType, value: converted.value, unit: converted.unit,
                measuredAt: timestamp, sourceDevice: device)]
            if let energy = workout.totalEnergyBurned,
               let energyMetric = HealthKitMetricConverter.convert(
                identifier: HKQuantityTypeIdentifier.activeEnergyBurned.rawValue,
                value: energy.doubleValue(for: .kilocalorie())) {
                measurements.append(.init(externalSampleId: "healthkit:\(energyMetric.metricType.rawValue):\(workout.uuid.uuidString):workout",
                    metricType: energyMetric.metricType, value: energyMetric.value, unit: energyMetric.unit,
                    measuredAt: timestamp, sourceDevice: device))
            }
            return (measurements, nil)
        }
    }
}
