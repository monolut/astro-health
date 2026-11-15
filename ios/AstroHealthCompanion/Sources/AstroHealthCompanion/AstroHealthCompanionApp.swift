import SwiftUI

@main
struct AstroHealthCompanionApp: App {
    @UIApplicationDelegateAdaptor(CompanionAppDelegate.self) private var appDelegate
    @StateObject private var model = CompanionModel.shared

    var body: some Scene {
        WindowGroup { CompanionRootView().environmentObject(model) }
    }
}

@MainActor
final class CompanionAppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        Task { await CompanionModel.shared.restoreSession() }
        return true
    }
}
