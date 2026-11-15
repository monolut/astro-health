import SwiftUI

@main
struct AstraHealthiPhoneApp: App {
    @StateObject private var relay = PhoneRelayModel()

    var body: some Scene {
        WindowGroup {
            CompanionView()
                .environmentObject(relay)
        }
    }
}
