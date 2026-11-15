import Foundation

enum APIClientError: LocalizedError {
    case invalidServerURL
    case unexpectedResponse
    case rejected(String)
    case unauthorized(Int, String)
    case serverFailure(Int, String)
    case astronautAccountRequired

    var errorDescription: String? {
        switch self {
        case .invalidServerURL: return "Use an HTTPS backend address. HTTP is allowed only for the local simulator."
        case .unexpectedResponse: return "The AstroHealth backend returned an invalid response."
        case .rejected(let message): return message
        case .unauthorized(let status, let body):
            return body.isEmpty
                ? "The AstroHealth session expired (HTTP \(status)). Sign in again."
                : "The AstroHealth session expired (HTTP \(status)): \(body)"
        case .serverFailure(let status, let body):
            return body.isEmpty
                ? "The AstroHealth backend is temporarily unavailable (HTTP \(status))."
                : "The AstroHealth backend returned HTTP \(status): \(body)"
        case .astronautAccountRequired: return "Sign in with an astronaut account to synchronize personal sensor records."
        }
    }
}

struct APIClient {
    let baseURL: URL
    let token: String?
    private let session: URLSession

    init(baseURLString: String, token: String? = nil, session: URLSession = .shared) throws {
        guard let url = URL(string: baseURLString.trimmingCharacters(in: .whitespacesAndNewlines)),
              let scheme = url.scheme?.lowercased(), let host = url.host,
              scheme == "https" || (scheme == "http" && ["localhost", "127.0.0.1", "::1"].contains(host)) else {
            throw APIClientError.invalidServerURL
        }
        self.baseURL = url
        self.token = token
        self.session = session
    }

    func login(email: String, password: String) async throws -> AuthTokenResponse {
        var request = try makeRequest(path: "/api/v1/auth/login", method: "POST")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["email": email, "password": password])
        return try await send(request, as: AuthTokenResponse.self)
    }

    func synchronize(_ payload: SensorSyncRequest) async throws -> SensorSyncResponse {
        try await synchronizeWithStatus(payload).response
    }

    func synchronizeWithStatus(_ payload: SensorSyncRequest) async throws
        -> (response: SensorSyncResponse, statusCode: Int) {
        var request = try makeRequest(path: "/api/v1/astronauts/me/sensor-measurements", method: "POST")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try AstroHealthJSON.encoder().encode(payload)
            let result = try await sendWithStatus(request, as: SensorSyncResponse.self)
            return (response: result.value, statusCode: result.statusCode)

    }

    func sensorHistory() async throws -> SensorHistoryResponse {
        let request = try makeRequest(path: "/api/v1/astronauts/me/sensor-measurements?page=0&size=100", method: "GET")
        return try await send(request, as: SensorHistoryResponse.self)
    }

    private func makeRequest(path: String, method: String) throws -> URLRequest {
        guard let url = URL(string: path, relativeTo: baseURL)?.absoluteURL else {
            throw APIClientError.invalidServerURL
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.timeoutInterval = 30
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        return request
    }

    private func send<T: Decodable>(_ request: URLRequest, as type: T.Type) async throws -> T {
        try await sendWithStatus(request, as: type).value
    }

    private func sendWithStatus<T: Decodable>(_ request: URLRequest, as type: T.Type) async throws
        -> (value: T, statusCode: Int) {
        let (data, response) = try await session.data(for: request)
        guard let response = response as? HTTPURLResponse else { throw APIClientError.unexpectedResponse }
        guard (200..<300).contains(response.statusCode) else {
            let body = backendErrorBody(data)
            if response.statusCode == 401 { throw APIClientError.unauthorized(response.statusCode, body) }
            if response.statusCode >= 500 { throw APIClientError.serverFailure(response.statusCode, body) }
            throw APIClientError.rejected(body.isEmpty
                ? "The backend request failed (HTTP \(response.statusCode))."
                : "HTTP \(response.statusCode): \(body)")
        }
        do {
            return (try AstroHealthJSON.decoder().decode(type, from: data), response.statusCode)
        } catch {
            throw APIClientError.rejected("The backend response could not be read: \(error.localizedDescription)")
        }
    }

    private func backendErrorBody(_ data: Data) -> String {
        if let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            for key in ["message", "detail", "error"] {
                if let value = json[key] as? String, !value.isEmpty { return String(value.prefix(1200)) }
            }
        }
        guard let text = String(data: data, encoding: .utf8), !text.isEmpty else { return "" }
        return String(text.prefix(1200))
    }
}
