import SwiftUI

@main
struct AstraHealthWatchApp: App {
    @StateObject private var heartRate = HeartRateWorkoutManager()

    var body: some Scene {
        WindowGroup {
            WatchHomeView()
                .environmentObject(heartRate)
        }
    }
}
