import Foundation
import HealthKit
import OSLog

struct MetricSyncDiagnostic: Identifiable {
    let id: String
    let metricName: String
    let typeIdentifier: String
    var phase = "Waiting"
    var boundedQueryStatus = "Not run"
    var anchoredQueryStatus = "Not run"
    var boundedSamplesReturned = 0
    var anchoredChangesReturned = 0
    var samplesReturned = 0
    var convertedDTOs = 0
    var rejectedSamples = 0
    var rejectionReasons: [String: Int] = [:]
    var newestSampleAt: Date?
    var newestSampleUnit: String?
    var submittedToBackend = 0
    var deletedSentToBackend = 0
    var httpStatus: Int?
    var backendErrorStatus: Int?
    var backendError: String?
    var failure: String?
}

@MainActor
final class CompanionModel: ObservableObject {
    static let shared = CompanionModel()

    @Published var backendAddress = UserDefaults.standard.string(forKey: "backend.address") ?? "https://"
    @Published var email = ""
    @Published var password = ""
    @Published var signedInEmail: String?
    @Published var healthStatus = HKHealthStore.isHealthDataAvailable()
        ? "Apple Health is available. Connect an astronaut account to continue."
        : "Apple Health is not available on this device."
    @Published var syncStatus = "No synchronization has run yet."
    @Published var diagnosticSummary = "Press Synchronize now to inspect HealthKit reads and backend delivery."
    @Published var syncDiagnostics: [MetricSyncDiagnostic] = []
    @Published var healthKitAvailable = HKHealthStore.isHealthDataAvailable()
    @Published var authorizationRequestCompleted = false
    @Published var latestMeasurements: [SensorMetricRecord] = []
    @Published var isBusy = false
    @Published var errorMessage: String?

    private let tokenStore = SecureTokenStore()
    private let healthKit = HealthKitReader()
    private var accessToken: String?
    private var observing = false
    private let logger = Logger(subsystem: Bundle.main.bundleIdentifier ?? "AstroHealthCompanion",
                                category: "HealthKitSync")

    private init() {
        let savedSession = tokenStore.load()
        accessToken = savedSession?.accessToken
        signedInEmail = UserDefaults.standard.string(forKey: "session.email")
        backendAddress = UserDefaults.standard.string(forKey: "backend.address") ?? "https://"
        if accessToken == nil { signedInEmail = nil }
    }

    var isSignedIn: Bool { accessToken != nil }
    var isHealthKitAvailable: Bool { healthKitAvailable }

    func restoreSession() async {
        guard accessToken != nil else { return }
        startObserversIfNeeded()
        await refreshHistory()
    }

    func signIn() async {
        await withBusyState {
            do {
                let client = try APIClient(baseURLString: backendAddress)
                let response = try await client.login(email: email, password: password)
                guard response.role == "ASTRONAUT", response.astronautId != nil else {
                    throw APIClientError.astronautAccountRequired
                }
                try tokenStore.save(response.accessToken, expiresInMilliseconds: response.expiresIn)
                accessToken = response.accessToken
                signedInEmail = response.email
                UserDefaults.standard.set(response.email, forKey: "session.email")
                UserDefaults.standard.set(backendAddress, forKey: "backend.address")
                password = ""
                healthStatus = "Signed in. Connect Apple Health to request read access."
            } catch { handle(error) }
        }
    }

    func connectAppleHealth() async {
        await withBusyState {
            healthStatus = "Requesting HealthKit read authorization…"
            await synchronize()
            startObserversIfNeeded()
        }
    }

    func synchronizeNow() async {
        await withBusyState { await synchronize() }
    }

    func signOut() {
        tokenStore.delete()
        accessToken = nil
        signedInEmail = nil
        latestMeasurements = []
        UserDefaults.standard.removeObject(forKey: "session.email")
        healthStatus = "Disconnected from AstroHealth. HealthKit read permissions remain managed in Apple Health settings."
    }

    func retryHistory() async { await refreshHistory() }

    private func synchronize() async {
        guard let accessToken else {
            errorMessage = "Sign in before synchronizing health measurements."
            return
        }
        syncDiagnostics = []
        authorizationRequestCompleted = false
        healthKitAvailable = healthKit.isAvailable
        diagnosticSummary = "HealthKit availability checked: \(healthKitAvailable)."
        logger.info("Sync started; HealthKit available=\(self.healthKitAvailable, privacy: .public)")
        guard healthKitAvailable else {
            diagnosticSummary = "HealthKit is unavailable on this device."
            healthStatus = diagnosticSummary
            return
        }

        do {
            let client = try APIClient(baseURLString: backendAddress, token: accessToken)
            try await healthKit.requestReadAuthorization()
            authorizationRequestCompleted = true
            healthStatus = "Authorization request completed. HealthKit does not disclose read-denial status; an empty query is inconclusive."
            logger.info("HealthKit authorization request completed")
            startObserversIfNeeded()

            let specs = healthKit.specsForSync()
            guard !specs.isEmpty else {
                diagnosticSummary = "No supported HealthKit sample types are available in this iOS build."
                return
            }
            var allQueriesSucceeded = true
            let boundedSince = Date().addingTimeInterval(-30 * 24 * 60 * 60)

            for spec in specs {
                let identifier = spec.type.identifier
                syncDiagnostics.append(.init(id: identifier, metricName: spec.metricName,
                                             typeIdentifier: identifier))
                var boundedQueryFailed = false
                do {
                    logger.info("Query started metric=\(identifier, privacy: .public) mode=bounded-30d")
                    do {
                        updateDiagnostic(identifier) {
                            $0.phase = "Bounded 30-day sample query started"
                            $0.boundedQueryStatus = "Running (30 days, maximum 500 samples)"
                        }
                        let recent = try await healthKit.readRecent(for: spec, since: boundedSince)
                        record(recent, metric: identifier, bounded: true)
                        updateDiagnostic(identifier) { $0.boundedQueryStatus = "Succeeded" }
                        logger.info("Query succeeded metric=\(identifier, privacy: .public) samples=\(recent.returnedCount, privacy: .public) converted=\(recent.measurements.count, privacy: .public)")
                        if !recent.measurements.isEmpty {
                            _ = try await deliver(client, metric: identifier, measurements: recent.measurements,
                                                  deletedSampleIds: [])
                        }
                    } catch {
                        if Self.isUnauthorized(error) { throw error }
                        boundedQueryFailed = true
                        allQueriesSucceeded = false
                        updateDiagnostic(identifier) {
                            $0.boundedQueryStatus = "Failed: \(error.localizedDescription)"
                            $0.failure = "Bounded query/upload failed: \(error.localizedDescription)"
                            if let status = Self.httpStatus(from: error) {
                                $0.httpStatus = status
                                $0.backendErrorStatus = status
                            }
                            if let body = Self.backendBody(from: error) { $0.backendError = body }
                        }
                        logger.error("Bounded metric query/upload failed metric=\(identifier, privacy: .public): \(error.localizedDescription, privacy: .private)")
                    }

                    // Anchored queries remain the source of durable incremental changes and deletions.
                    var anchor = healthKit.restoreAnchor(for: identifier)
                    repeat {
                        logger.info("Query started metric=\(identifier, privacy: .public) mode=anchored")
                        updateDiagnostic(identifier) {
                            $0.phase = "Incremental anchored query started"
                            $0.anchoredQueryStatus = "Running"
                        }
                        let changes = try await healthKit.readChanges(for: spec, anchor: anchor)
                        record(changes, metric: identifier, bounded: false)
                        updateDiagnostic(identifier) { $0.anchoredQueryStatus = "Succeeded" }
                        logger.info("Query succeeded metric=\(identifier, privacy: .public) changes=\(changes.returnedCount, privacy: .public) converted=\(changes.measurements.count, privacy: .public)")
                        if !changes.measurements.isEmpty || !changes.deletedSampleIds.isEmpty {
                            _ = try await deliver(client, metric: identifier, measurements: changes.measurements,
                                                  deletedSampleIds: changes.deletedSampleIds)
                        }
                        // Never persist an anchor until its corresponding changes have uploaded successfully.
                        try healthKit.storeAnchor(changes.anchor, for: identifier)
                        anchor = changes.anchor
                        if changes.returnedCount < 500 { break }
                    } while true
                    updateDiagnostic(identifier) {
                        $0.phase = boundedQueryFailed ? "Incremental sync completed; bounded query had errors" : "Completed"
                    }
                } catch {
                    allQueriesSucceeded = false
                    updateDiagnostic(identifier) {
                        $0.phase = "Failed"
                        $0.anchoredQueryStatus = "Failed: \(error.localizedDescription)"
                        $0.failure = error.localizedDescription
                        if let status = Self.httpStatus(from: error) {
                            $0.httpStatus = status
                            $0.backendErrorStatus = status
                        }
                        if let body = Self.backendBody(from: error) { $0.backendError = body }
                    }
                    logger.error("Metric sync failed metric=\(identifier, privacy: .public): \(error.localizedDescription, privacy: .private)")
                    if Self.isUnauthorized(error) {
                        handle(error)
                        diagnosticSummary = "Backend authentication failed. Sign in again; this metric's anchor was not advanced."
                        return
                    }
                }
            }

            let totalSubmitted = syncDiagnostics.reduce(0) { $0 + $1.submittedToBackend }
            if allQueriesSucceeded && totalSubmitted == 0 {
                let emptySync = try await synchronizeWithRetryAndStatus(client, payload: .init())
                syncStatus = "Empty sensor batch acknowledged by backend (HTTP \(emptySync.statusCode))."
                for diagnostic in syncDiagnostics where diagnostic.httpStatus == nil {
                    updateDiagnostic(diagnostic.id) { $0.httpStatus = emptySync.statusCode }
                }
                logger.info("Empty backend sync acknowledged status=\(emptySync.statusCode, privacy: .public)")
            } else {
                syncStatus = "Submitted \(totalSubmitted) measurements across \(specs.count) metric queries."
            }
            UserDefaults.standard.set(Date(), forKey: "sync.last-at")
            diagnosticSummary = "HealthKit available: yes · Authorization request completed · \(specs.count) metric queries finished · \(totalSubmitted) DTOs submitted."
            await refreshHistory()
            if !allQueriesSucceeded {
                healthStatus = "Some metric queries or uploads failed. See the per-metric diagnostics; failed anchors were not advanced."
            } else if latestMeasurements.isEmpty {
                healthStatus = "Queries completed but no backend sensor measurements are visible. Check per-metric sample and conversion counts; empty reads do not prove access was denied."
            } else {
                healthStatus = "HealthKit queries completed and backend history contains sensor measurements."
            }
        } catch {
            handle(error)
            diagnosticSummary = "Synchronization failed: \(error.localizedDescription)"
            syncStatus = "Authorization, server URL, or synchronization setup failed. No anchor was advanced for an unprocessed batch."
            logger.error("Sync setup failed: \(error.localizedDescription, privacy: .private)")
        }
    }

    private func refreshHistory() async {
        guard let accessToken else { return }
        do {
            let client = try APIClient(baseURLString: backendAddress, token: accessToken)
            let result = try await client.sensorHistory()
            latestMeasurements = result.latestMeasurements.sorted { $0.measuredAt > $1.measuredAt }
            if let lastSync = result.lastSynchronizedAt {
                syncStatus = "Last backend synchronization: \(lastSync.formatted(date: .abbreviated, time: .shortened))."
            }
        } catch {
            handle(error)
        }
    }

    private func startObserversIfNeeded() {
        guard !observing, accessToken != nil else { return }
        observing = true
        healthKit.startBackgroundObservers(onChange: { [weak self] in
            guard let self, self.accessToken != nil else { return }
            await self.synchronizeNow()
        }, onStatus: { [weak self] message in
            guard let self else { return }
            self.healthStatus = message
        })
    }

    private func synchronizeWithRetryAndStatus(_ client: APIClient, payload: SensorSyncRequest) async throws
        -> (response: SensorSyncResponse, statusCode: Int) {
        for attempt in 0..<3 {
            do { return try await client.synchronizeWithStatus(payload) }
            catch {
                guard attempt < 2, shouldRetry(error) else { throw error }
                let delay = UInt64(500_000_000 * (1 << attempt))
                try await Task.sleep(nanoseconds: delay)
            }
        }
        throw URLError(.cannotConnectToHost)
    }

    private func deliver(_ client: APIClient, metric identifier: String,
                         measurements: [SensorMeasurement], deletedSampleIds: [String]) async throws -> Int? {
        var lastStatus: Int?
        for batch in measurements.chunked(into: 500) {
            let result = try await synchronizeWithRetryAndStatus(client, payload: .init(measurements: batch))
            lastStatus = result.statusCode
            updateDiagnostic(identifier) {
                $0.submittedToBackend += batch.count
                $0.httpStatus = result.statusCode
                $0.phase = "Backend accepted \(batch.count) samples (HTTP \(result.statusCode))"
            }
            logger.info("Backend response metric=\(identifier, privacy: .public) status=\(result.statusCode, privacy: .public) submitted=\(batch.count, privacy: .public)")
        }
        for batch in deletedSampleIds.chunked(into: 500) {
            let result = try await synchronizeWithRetryAndStatus(client, payload: .init(deletedSampleIds: batch))
            lastStatus = result.statusCode
            updateDiagnostic(identifier) {
                $0.deletedSentToBackend += batch.count
                $0.httpStatus = result.statusCode
                $0.phase = "Backend processed \(batch.count) deletions (HTTP \(result.statusCode))"
            }
            logger.info("Backend deletion response metric=\(identifier, privacy: .public) status=\(result.statusCode, privacy: .public) deletedIds=\(batch.count, privacy: .public)")
        }
        return lastStatus
    }

    private func shouldRetry(_ error: Error) -> Bool {
        if let urlError = error as? URLError { return urlError.code != .cancelled }
        if case APIClientError.serverFailure(_, _) = error { return true }
        return false
    }

    private func record(_ batch: HealthKitReadBatch, metric identifier: String, bounded: Bool) {
        updateDiagnostic(identifier) {
            $0.samplesReturned += batch.returnedCount
            if bounded {
                $0.boundedSamplesReturned += batch.returnedCount
            } else {
                $0.anchoredChangesReturned += batch.returnedCount
            }
            $0.convertedDTOs += batch.measurements.count
            $0.rejectedSamples += batch.rejectionReasons.values.reduce(0, +)
            for (reason, count) in batch.rejectionReasons { $0.rejectionReasons[reason, default: 0] += count }
            if let latest = batch.newestSampleAt, latest > ($0.newestSampleAt ?? .distantPast) {
                $0.newestSampleAt = latest
                $0.newestSampleUnit = batch.newestSampleUnit
            } else if $0.newestSampleUnit == nil {
                $0.newestSampleUnit = batch.newestSampleUnit
            }
        }
    }

    private func updateDiagnostic(_ identifier: String, update: (inout MetricSyncDiagnostic) -> Void) {
        guard let index = syncDiagnostics.firstIndex(where: { $0.id == identifier }) else { return }
        update(&syncDiagnostics[index])
    }

    private static func httpStatus(from error: Error) -> Int? {
        guard let error = error as? APIClientError else { return nil }
        switch error {
        case .unauthorized(let status, _): return status
        case .serverFailure(let status, _): return status
        case .rejected(let message):
            guard let range = message.range(of: #"HTTP (\d{3})"#, options: .regularExpression) else { return nil }
            return Int(message[range].dropFirst(5))
        default: return nil
        }
    }

    private static func isUnauthorized(_ error: Error) -> Bool {
        if case APIClientError.unauthorized(_, _) = error { return true }
        return false
    }

    private static func backendBody(from error: Error) -> String? {
        guard let error = error as? APIClientError else { return nil }
        switch error {
        case .unauthorized(_, let body): return body.isEmpty ? nil : body
        case .serverFailure(_, let body): return body.isEmpty ? nil : body
        case .rejected(let message): return message
        default: return nil
        }
    }

    private func withBusyState(_ operation: () async -> Void) async {
        guard !isBusy else { return }
        isBusy = true
        errorMessage = nil
        defer { isBusy = false }
        await operation()
    }

    private func handle(_ error: Error) {
        if case APIClientError.unauthorized(_, _) = error {
            signOut()
        }
        errorMessage = error.localizedDescription
    }
}

private extension Array {
    func chunked(into size: Int) -> [[Element]] {
        guard size > 0, !isEmpty else { return [] }
        return stride(from: 0, to: count, by: size).map {
            Array(self[$0..<Swift.min($0 + size, count)])
        }
    }
}
