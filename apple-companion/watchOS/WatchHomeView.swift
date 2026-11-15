import SwiftUI

struct WatchHomeView: View {
    @EnvironmentObject private var heartRate: HeartRateWorkoutManager

    var body: some View {
        VStack(spacing: 10) {
            Text("ASTRA HEALTH")
                .font(.system(size: 10, weight: .semibold, design: .rounded))
                .foregroundStyle(.cyan)
            Text(heartRate.currentBPM.map { "\(Int($0))" } ?? "—")
                .font(.system(size: 43, weight: .semibold, design: .rounded).monospacedDigit())
            Text("bpm · Apple Watch")
                .font(.caption2)
                .foregroundStyle(.secondary)
            Button(heartRate.isRunning ? "Oprește fluxul" : "Pornește fluxul") {
                Task {
                    if heartRate.isRunning { heartRate.stop() }
                    else { await heartRate.start() }
                }
            }
            .tint(heartRate.isRunning ? .orange : .cyan)
            Text(heartRate.status)
                .font(.system(size: 9))
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
        }
        .padding(.horizontal, 5)
    }
}
