import Foundation
import HealthKit
import WatchConnectivity
import Combine

@MainActor
final class HeartRateWorkoutManager: NSObject, ObservableObject {
    @Published private(set) var currentBPM: Double?
    @Published private(set) var isRunning = false
    @Published private(set) var status = "Apasă Pornește când vrei să trimiți pulsul în ASTRA."

    private let healthStore = HKHealthStore()
    private var workoutSession: HKWorkoutSession?
    private var workoutBuilder: HKLiveWorkoutBuilder?
    private var lastSentAt = Date.distantPast
    private var pendingPayloads: [[String: Any]] = []

    func start() async {
        guard HKHealthStore.isHealthDataAvailable(), let heartType = HKObjectType.quantityType(forIdentifier: .heartRate) else {
            status = "HealthKit sau senzorul de puls nu este disponibil."
            return
        }
        do {
            try await healthStore.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [heartType])
            let configuration = HKWorkoutConfiguration()
            configuration.activityType = .other
            configuration.locationType = .indoor
            let session = try HKWorkoutSession(healthStore: healthStore, configuration: configuration)
            let builder = session.associatedWorkoutBuilder()
            builder.dataSource = HKLiveWorkoutDataSource(healthStore: healthStore, workoutConfiguration: configuration)
            session.delegate = self
            builder.delegate = self
            workoutSession = session
            workoutBuilder = builder
            if WCSession.isSupported() {
                WCSession.default.delegate = self
                WCSession.default.activate()
            }
            session.startActivity(with: Date())
            try await beginCollection(builder)
            isRunning = true
            status = "Măsurarea este activă. Datele sunt trimise către iPhone-ul împerecheat."
        } catch {
            workoutSession?.end()
            workoutBuilder?.discardWorkout()
            workoutSession = nil
            workoutBuilder = nil
            status = "Nu s-a putut porni HealthKit: \(error.localizedDescription)"
            isRunning = false
        }
    }

    func stop() {
        guard let session = workoutSession else { return }
        session.end()
        if let builder = workoutBuilder {
            builder.endCollection(withEnd: Date()) { [weak self] _, _ in
                builder.discardWorkout()
                Task { @MainActor in
                    self?.status = "Flux oprit. Măsurătorile deja trimise rămân în ASTRA."
                }
            }
        }
        workoutSession = nil
        workoutBuilder = nil
        isRunning = false
    }

    private func beginCollection(_ builder: HKLiveWorkoutBuilder) async throws {
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
            builder.beginCollection(withStart: Date()) { success, error in
                if let error { continuation.resume(throwing: error) }
                else if success { continuation.resume() }
                else { continuation.resume(throwing: WorkoutError.collectionFailed) }
            }
        }
    }

    private func send(bpm: Double) {
        let now = Date()
        guard now.timeIntervalSince(lastSentAt) >= 5 else { return }
        lastSentAt = now
        currentBPM = bpm
        let formatter = ISO8601DateFormatter()
        let payload: [String: Any] = [
            "sampleId": UUID().uuidString,
            "bpm": bpm,
            "measuredAt": formatter.string(from: now)
        ]
        guard WCSession.isSupported() else {
            status = "Watch Connectivity nu este disponibil; verifică împerecherea cu iPhone-ul."
            return
        }
        let session = WCSession.default
        if session.activationState == .activated && session.isReachable {
            session.sendMessage(payload, replyHandler: nil) { _ in
                session.transferUserInfo(payload)
            }
        } else if session.activationState == .activated {
            session.transferUserInfo(payload)
            status = "iPhone-ul nu este disponibil acum; măsurătoarea va fi pusă în coadă."
        } else {
            pendingPayloads.append(payload)
            status = "Se conectează la iPhone…"
        }
    }

    private func sendPendingPayloads() {
        guard WCSession.default.activationState == .activated, !pendingPayloads.isEmpty else { return }
        let queued = pendingPayloads
        pendingPayloads.removeAll(keepingCapacity: true)
        queued.forEach { WCSession.default.transferUserInfo($0) }
    }
}

extension HeartRateWorkoutManager: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {}

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Task { @MainActor in
            self.isRunning = false
            self.status = "Sesiunea HealthKit s-a oprit: \(error.localizedDescription)"
        }
    }
}

extension HeartRateWorkoutManager: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
        guard let heartType = HKObjectType.quantityType(forIdentifier: .heartRate), collectedTypes.contains(heartType),
              let quantity = workoutBuilder.statistics(for: heartType)?.mostRecentQuantity() else { return }
        let value = quantity.doubleValue(for: HKUnit.count().unitDivided(by: .minute()))
        Task { @MainActor in self.send(bpm: value) }
    }

    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}
}

extension HeartRateWorkoutManager: WCSessionDelegate {
    nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        Task { @MainActor in
            if let error { self.status = "Watch Connectivity: \(error.localizedDescription)" }
            else { self.sendPendingPayloads() }
        }
    }

    nonisolated func sessionReachabilityDidChange(_ session: WCSession) {
        Task { @MainActor in self.sendPendingPayloads() }
    }
}

private enum WorkoutError: Error {
    case collectionFailed
}
