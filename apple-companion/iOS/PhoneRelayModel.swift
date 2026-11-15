import Foundation
import WatchConnectivity
import Combine
import Security

struct WatchHeartRateReading: Codable, Identifiable {
    let sampleId: String
    let bpm: Double
    let measuredAt: Date
    var id: String { sampleId }
}

@MainActor
final class PhoneRelayModel: NSObject, ObservableObject {
    @Published private(set) var isAuthenticated = false
    @Published private(set) var isLoading = false
    @Published private(set) var watchConnected = false
    @Published private(set) var watchStatus = "Verifică împerecherea cu Apple Watch"
    @Published private(set) var message = "Conectează-te cu un cont de astronaut și menține iPhone-ul în aceeași rețea cu backendul."
    @Published private(set) var latestReading: WatchHeartRateReading?

    private var baseURL = "http://192.168.1.20:8080"
    private var token: String? = KeychainToken.read()
    private var processedSampleIDs = Set<String>()

    override init() {
        super.init()
        isAuthenticated = token != nil
        guard WCSession.isSupported() else {
            watchStatus = "Watch Connectivity nu este disponibil"
            return
        }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    @discardableResult
    func configure(baseURL: String) -> Bool {
        let trimmed = baseURL.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed), ["http", "https"].contains(url.scheme?.lowercased() ?? ""), url.host != nil else {
            message = "Introdu un URL valid pentru backend, de exemplu http://192.168.1.20:8080."
            return false
        }
        if url.scheme?.lowercased() == "http" && !Self.isPrivateDevelopmentHost(url.host ?? "") {
            message = "Folosește HTTPS pentru un server public. HTTP este permis numai pentru localhost sau rețeaua locală privată."
            return false
        }
        self.baseURL = trimmed.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        return true
    }

    private static func isPrivateDevelopmentHost(_ host: String) -> Bool {
        let normalized = host.lowercased()
        if normalized == "localhost" || normalized == "127.0.0.1" || normalized.hasSuffix(".local") { return true }
        let octets = normalized.split(separator: ".").compactMap { Int($0) }
        guard octets.count == 4, octets.allSatisfy({ (0...255).contains($0) }) else { return false }
        return octets[0] == 10
            || (octets[0] == 172 && (16...31).contains(octets[1]))
            || (octets[0] == 192 && octets[1] == 168)
    }

    func login(email: String, password: String, baseURL: String) async {
        guard configure(baseURL: baseURL) else { return }
        guard let url = URL(string: "\(self.baseURL)/api/v1/auth/login") else { return }
        isLoading = true
        defer { isLoading = false }
        do {
            var request = URLRequest(url: url)
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue("application/json", forHTTPHeaderField: "Accept")
            request.httpBody = try JSONEncoder().encode(LoginPayload(email: email, password: password))
            let (data, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
                throw RelayError.server("Autentificarea a eșuat. Verifică datele și adresa backendului.")
            }
            let result = try JSONDecoder().decode(LoginResponse.self, from: data)
            guard result.role == "ASTRONAUT" else { throw RelayError.server("Folosește un cont cu rol de astronaut.") }
            try KeychainToken.save(result.accessToken)
            token = result.accessToken
            isAuthenticated = true
            message = "Autentificat ca \(result.email). Datele vor fi asociate profilului tău ASTRA."
        } catch {
            message = error.localizedDescription
        }
    }

    func signOut() {
        KeychainToken.delete()
        token = nil
        isAuthenticated = false
        message = "Cont deconectat. Fluxul watchOS nu mai poate trimite date până la o nouă autentificare."
    }

    private func receive(_ payload: [String: Any]) {
        guard let sampleId = payload["sampleId"] as? String,
              let bpm = (payload["bpm"] as? NSNumber)?.doubleValue,
              let measuredAtText = payload["measuredAt"] as? String,
              let measuredAt = ISO8601DateFormatter().date(from: measuredAtText) else { return }
        let reading = WatchHeartRateReading(sampleId: sampleId, bpm: bpm, measuredAt: measuredAt)
        Task { await ingest(reading) }
    }

    private func ingest(_ reading: WatchHeartRateReading) async {
        latestReading = reading
        guard !processedSampleIDs.contains(reading.sampleId) else { return }
        guard let token else {
            message = "A sosit o măsurătoare, dar iPhone-ul nu este autentificat în ASTRA."
            return
        }
        guard let url = URL(string: "\(baseURL)/api/v1/astronauts/me/sensors/apple-watch/heart-rate") else { return }
        do {
            var request = URLRequest(url: url)
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue("application/json", forHTTPHeaderField: "Accept")
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            request.httpBody = try JSONEncoder().encode(HeartRatePayload(
                sampleId: reading.sampleId,
                beatsPerMinute: reading.bpm,
                measuredAt: ISO8601DateFormatter().string(from: reading.measuredAt)
            ))
            let (_, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
                if (response as? HTTPURLResponse)?.statusCode == 401 { signOut() }
                throw RelayError.server("Backendul nu a confirmat măsurătoarea (\((response as? HTTPURLResponse)?.statusCode ?? 0)).")
            }
            processedSampleIDs.insert(reading.sampleId)
            if processedSampleIDs.count > 500 { processedSampleIDs.removeAll(keepingCapacity: true) }
            message = "Puls transmis către Telemetry · \(reading.measuredAt.formatted(date: .omitted, time: .standard))."
        } catch {
            message = "Măsurătoarea nu a ajuns încă la backend: \(error.localizedDescription)"
        }
    }
}

extension PhoneRelayModel: WCSessionDelegate {
    nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        Task { @MainActor in
            self.watchConnected = session.isPaired && session.isWatchAppInstalled
            self.watchStatus = self.watchConnected ? "Apple Watch împerecheat și aplicația instalată" : "Împerechează Apple Watch și instalează aplicația ASTRA pe ceas"
            if let error { self.message = "Watch Connectivity: \(error.localizedDescription)" }
        }
    }

    nonisolated func sessionDidBecomeInactive(_ session: WCSession) {}
    nonisolated func sessionDidDeactivate(_ session: WCSession) { session.activate() }

    nonisolated func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        Task { @MainActor in self.receive(message) }
    }

    nonisolated func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        Task { @MainActor in self.receive(userInfo) }
    }
}

private struct LoginPayload: Encodable { let email: String; let password: String }
private struct HeartRatePayload: Encodable { let sampleId: String; let beatsPerMinute: Double; let measuredAt: String }
private struct LoginResponse: Decodable { let accessToken: String; let email: String; let role: String }

private enum RelayError: LocalizedError {
    case server(String)
    var errorDescription: String? { if case let .server(message) = self { return message }; return nil }
}

private enum KeychainToken {
    private static let service = "org.astrahealth.companion"
    private static let account = "access-token"

    static func read() -> String? {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account, kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func save(_ token: String) throws {
        delete()
        let item: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account, kSecValueData as String: Data(token.utf8), kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else { throw RelayError.server("Tokenul nu a putut fi salvat în Keychain.") }
    }

    static func delete() {
        SecItemDelete([kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account] as CFDictionary)
    }
}
