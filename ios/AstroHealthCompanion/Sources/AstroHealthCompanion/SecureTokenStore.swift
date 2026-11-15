import Foundation
import Security

struct SavedAuthSession: Codable {
    let accessToken: String
    let expiresAt: Date
}

struct SecureTokenStore {
    private let service = "com.astrohealth.companion.session"
    private let account = "access-token"

    func save(_ token: String, expiresInMilliseconds: Int64) throws {
        let session = SavedAuthSession(accessToken: token,
            expiresAt: Date().addingTimeInterval(Double(expiresInMilliseconds) / 1000))
        let data = try JSONEncoder().encode(session)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
        var insert = query
        insert[kSecValueData as String] = data
        insert[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        let status = SecItemAdd(insert as CFDictionary, nil)
        guard status == errSecSuccess else {
            throw NSError(domain: NSOSStatusErrorDomain, code: Int(status),
                          userInfo: [NSLocalizedDescriptionKey: "Could not save the session token securely."])
        }
    }

    func load() -> SavedAuthSession? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data,
              let session = try? JSONDecoder().decode(SavedAuthSession.self, from: data),
              session.expiresAt > Date() else {
            delete()
            return nil
        }
        return session
    }

    func delete() {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
    }
}
