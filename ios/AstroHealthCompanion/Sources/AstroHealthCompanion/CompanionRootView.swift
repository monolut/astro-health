import SwiftUI

struct CompanionRootView: View {
    @EnvironmentObject private var model: CompanionModel
    @State private var showingHealthExplanation = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    brandHeader
                    connectionCard
                    if model.isSignedIn {
                        healthCard
                        diagnosticsCard
                        measurementsCard
                        privacyNote
                    } else {
                        loginCard
                    }
                    if let message = model.errorMessage {
                        Label(message, systemImage: "exclamationmark.triangle.fill")
                            .font(.footnote).foregroundStyle(.orange)
                            .padding(14).frame(maxWidth: .infinity, alignment: .leading)
                            .background(Color.orange.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
                    }
                }
                .padding(20)
                .frame(maxWidth: 700)
                .frame(maxWidth: .infinity)
            }
            .background(Color(red: 0.035, green: 0.065, blue: 0.105).ignoresSafeArea())
            .toolbar(.hidden, for: .navigationBar)
            .alert("Why AstroHealth reads Apple Health", isPresented: $showingHealthExplanation) {
                Button("Continue") { Task { await model.connectAppleHealth() } }
                Button("Cancel", role: .cancel) { }
            } message: {
                Text("AstroHealth reads available measurements from Apple Health to synchronize them with your authenticated astronaut record. It does not write to Apple Health, diagnose conditions, or make medical decisions.")
            }
        }
        .preferredColorScheme(.dark)
    }

    private var brandHeader: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 10) {
                Image(systemName: "waveform.path.ecg").font(.title2.bold()).foregroundStyle(.cyan)
                Text("ASTROHEALTH").font(.caption.weight(.bold)).tracking(2.2).foregroundStyle(.cyan)
            }
            Text("Companion").font(.largeTitle.bold()).foregroundStyle(.white)
            Text("Apple Health → secure astronaut health history")
                .font(.subheadline).foregroundStyle(.white.opacity(0.66))
        }
        .padding(.vertical, 8)
    }

    private var connectionCard: some View {
        VStack(alignment: .leading, spacing: 13) {
            cardTitle("AstroHealth connection", icon: "person.crop.circle.badge.checkmark")
            Label(model.isSignedIn ? (model.signedInEmail ?? "Astronaut account") : "Not connected",
                  systemImage: model.isSignedIn ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(model.isSignedIn ? .green : .white.opacity(0.7))
            if model.isSignedIn {
                Button("Disconnect AstroHealth", role: .destructive, action: model.signOut)
                    .buttonStyle(.bordered)
            } else {
                Text("Use the same astronaut account as the AstroHealth dashboard.")
                    .font(.footnote).foregroundStyle(.white.opacity(0.65))
            }
        }
        .cardStyle()
    }

    private var loginCard: some View {
        VStack(alignment: .leading, spacing: 13) {
            cardTitle("Sign in securely", icon: "lock.shield")
            TextField("Backend HTTPS URL", text: $model.backendAddress)
                .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                .textFieldStyle(.roundedBorder)
            TextField("Astronaut email", text: $model.email)
                .keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                .textFieldStyle(.roundedBorder)
            SecureField("Password", text: $model.password).textFieldStyle(.roundedBorder)
            Button {
                Task { await model.signIn() }
            } label: {
                Label(model.isBusy ? "Signing in…" : "Connect AstroHealth", systemImage: "lock.open")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent).tint(.cyan).disabled(model.isBusy)
            Text("The password is sent only to the existing login API and is not saved. The returned JWT is kept in the iOS Keychain.")
                .font(.caption).foregroundStyle(.white.opacity(0.58))
        }
        .cardStyle()
    }

    private var healthCard: some View {
        VStack(alignment: .leading, spacing: 13) {
            cardTitle("Apple Health", icon: "heart.text.square")
            Label(model.isHealthKitAvailable ? "HealthKit available on this iPhone" : "HealthKit unavailable",
                  systemImage: model.isHealthKitAvailable ? "heart.fill" : "heart.slash")
                .foregroundStyle(model.isHealthKitAvailable ? .pink : .orange)
            Text(model.healthStatus).font(.footnote).foregroundStyle(.white.opacity(0.72))
            Text(model.syncStatus).font(.caption).foregroundStyle(.white.opacity(0.55))
            HStack {
                Button {
                    showingHealthExplanation = true
                } label: {
                    Label("Connect Apple Health", systemImage: "heart.badge.plus")
                }
                .buttonStyle(.borderedProminent).tint(.pink)
                .disabled(model.isBusy || !model.isHealthKitAvailable)
                Button {
                    Task { await model.synchronizeNow() }
                } label: {
                    Label("Synchronize now", systemImage: "arrow.triangle.2.circlepath")
                }
                .buttonStyle(.bordered).disabled(model.isBusy || !model.isHealthKitAvailable)
            }
        }
        .cardStyle()
    }

    private var measurementsCard: some View {
        VStack(alignment: .leading, spacing: 13) {
            cardTitle("Latest synchronized measurements", icon: "waveform.path.ecg.rectangle")
            if model.latestMeasurements.isEmpty {
                Text("No sensor measurements have reached this account yet. Use Connect Apple Health or Synchronize now. Empty results do not prove that access was denied.")
                    .font(.footnote).foregroundStyle(.white.opacity(0.62))
            } else {
                ForEach(model.latestMeasurements) { measurement in
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(measurement.metricType.replacingOccurrences(of: "_", with: " "))
                                .font(.subheadline.weight(.semibold)).foregroundStyle(.white)
                            Text("\(measurement.measuredAt.formatted(date: .abbreviated, time: .shortened)) · \(measurement.sourceDevice ?? "Apple Health")")
                                .font(.caption2).foregroundStyle(.white.opacity(0.55))
                        }
                        Spacer(minLength: 8)
                        Text("\(measurement.value.formatted(.number.precision(.fractionLength(0...2)))) \(measurement.unit)")
                            .font(.subheadline.monospacedDigit().weight(.semibold)).foregroundStyle(.cyan)
                    }
                    if measurement.id != model.latestMeasurements.last?.id { Divider().overlay(.white.opacity(0.12)) }
                }
            }
            Button("Refresh history") { Task { await model.retryHistory() } }
                .font(.footnote).buttonStyle(.bordered)
        }
        .cardStyle()
    }

    private var diagnosticsCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            cardTitle("Sync diagnostics", icon: "stethoscope")
            Text("\(model.diagnosticSummary)\nHealthKit available: \(model.healthKitAvailable ? "Yes" : "No") · Authorization request completed: \(model.authorizationRequestCompleted ? "Yes" : "No")")
                .font(.footnote).foregroundStyle(.white.opacity(0.78))
            if model.syncDiagnostics.isEmpty {
                Text("No per-metric queries have run in this app session.")
                    .font(.caption).foregroundStyle(.white.opacity(0.55))
            }
            ForEach(model.syncDiagnostics) { item in
                VStack(alignment: .leading, spacing: 5) {
                    HStack {
                        Text(item.metricName).font(.subheadline.weight(.semibold)).foregroundStyle(.white)
                        Spacer()
                        Text(item.phase).font(.caption2).foregroundStyle(item.failure == nil ? .cyan : .orange)
                    }
                    Text("Type: \(item.typeIdentifier)").font(.caption2).foregroundStyle(.white.opacity(0.5))
                    Text("Initial check: \(item.boundedQueryStatus) · samples: \(item.boundedSamplesReturned)")
                        .font(.caption2).foregroundStyle(.white.opacity(0.65))
                    Text("Incremental query: \(item.anchoredQueryStatus) · changes: \(item.anchoredChangesReturned)")
                        .font(.caption2).foregroundStyle(.white.opacity(0.65))
                    Text("Samples returned: \(item.samplesReturned) · converted DTOs: \(item.convertedDTOs) · rejected: \(item.rejectedSamples) · submitted: \(item.submittedToBackend) · deletions sent: \(item.deletedSentToBackend)")
                        .font(.caption).foregroundStyle(.white.opacity(0.72))
                    if let newest = item.newestSampleAt {
                        Text("Newest sample: \(newest.formatted(date: .abbreviated, time: .shortened)) · unit: \(item.newestSampleUnit ?? "unknown")")
                            .font(.caption2).foregroundStyle(.white.opacity(0.65))
                    } else {
                        Text("Newest sample: none returned · unit: \(item.newestSampleUnit ?? "n/a")")
                            .font(.caption2).foregroundStyle(.white.opacity(0.55))
                    }
                    if !item.rejectionReasons.isEmpty {
                        Text("Filtered: " + item.rejectionReasons.sorted { $0.key < $1.key }
                            .map { "\($0.key) (\($0.value))" }.joined(separator: "; "))
                            .font(.caption2).foregroundStyle(.orange.opacity(0.9))
                    }
                    if let status = item.httpStatus {
                        Text("Backend HTTP status: \(status)").font(.caption2).foregroundStyle(.white.opacity(0.65))
                    }
                    if let status = item.backendErrorStatus {
                        Text("Failed backend HTTP status: \(status)").font(.caption2).foregroundStyle(.orange)
                    }
                    if let body = item.backendError {
                        Text("Backend error: \(body)").font(.caption2).foregroundStyle(.orange)
                            .textSelection(.enabled)
                    }
                    if let failure = item.failure {
                        Text("Query/upload error: \(failure)").font(.caption2).foregroundStyle(.orange)
                            .textSelection(.enabled)
                    }
                }
                .padding(.vertical, 8)
                if item.id != model.syncDiagnostics.last?.id {
                    Divider().overlay(.white.opacity(0.12))
                }
            }
            Text("Diagnostic UI shows the newest sample time and canonical unit. Console logs omit sample values, passwords, and JWTs.")
                .font(.caption2).foregroundStyle(.white.opacity(0.48))
        }
        .cardStyle()
    }

    private var privacyNote: some View {
        Text("AstroHealth is a monitoring prototype, not a diagnostic device. Measurements are displayed with their source and timestamp for review by the medical team.")
            .font(.caption).foregroundStyle(.white.opacity(0.48)).padding(.horizontal, 4)
    }

    private func cardTitle(_ title: String, icon: String) -> some View {
        Label(title, systemImage: icon).font(.headline).foregroundStyle(.white)
    }
}

private extension View {
    func cardStyle() -> some View {
        padding(17)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(red: 0.075, green: 0.12, blue: 0.17), in: RoundedRectangle(cornerRadius: 17))
            .overlay(RoundedRectangle(cornerRadius: 17).stroke(.white.opacity(0.09), lineWidth: 1))
    }
}
