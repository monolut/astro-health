import Foundation
import XCTest
@testable import AstroHealthCore

private final class StubURLProtocol: URLProtocol {
    nonisolated(unsafe) static var handler: ((URLRequest) throws -> (HTTPURLResponse, Data))?

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        do {
            guard let handler = Self.handler else { throw URLError(.badServerResponse) }
            let (response, data) = try handler(request)
            client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: data)
            client?.urlProtocolDidFinishLoading(self)
        } catch {
            client?.urlProtocol(self, didFailWithError: error)
        }
    }

    override func stopLoading() { }
}

final class APIClientTests: XCTestCase {
    func testSensorBatchUsesTheAuthenticatedEndpointAndReturnsDuplicateCounts() async throws {
        StubURLProtocol.handler = { request in
            XCTAssertEqual(request.url?.path, "/api/v1/astronauts/me/sensor-measurements")
            XCTAssertEqual(request.httpMethod, "POST")
            XCTAssertEqual(request.value(forHTTPHeaderField: "Authorization"), "Bearer test-jwt")
            let body = try XCTUnwrap(request.httpBody)
            let json = try XCTUnwrap(JSONSerialization.jsonObject(with: body) as? [String: Any])
            let samples = try XCTUnwrap(json["measurements"] as? [[String: Any]])
            let sample = try XCTUnwrap(samples.first)
            XCTAssertEqual(sample["externalSampleId"] as? String, "healthkit:HEART_RATE:sample-1")
            XCTAssertEqual(sample["metricType"] as? String, "HEART_RATE")
            XCTAssertEqual(sample["unit"] as? String, "bpm")
            XCTAssertEqual(sample["value"] as? Double, 72.125)
            XCTAssertEqual(sample["measuredAt"] as? String, "2027-01-15T08:00:00Z")
            let response = HTTPURLResponse(url: try XCTUnwrap(request.url), statusCode: 202,
                                           httpVersion: "HTTP/1.1", headerFields: nil)!
            return (response, Data("{\"createdCount\":1,\"duplicateCount\":2,\"deletedCount\":0,\"synchronizedAt\":\"2026-11-15T10:00:00Z\"}".utf8))
        }
        defer { StubURLProtocol.handler = nil }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [StubURLProtocol.self]
        let client = try APIClient(baseURLString: "https://astro.test", token: "test-jwt",
                                   session: URLSession(configuration: configuration))
        let result = try await client.synchronizeWithStatus(.init(measurements: [
            .init(externalSampleId: "healthkit:HEART_RATE:sample-1", metricType: .heartRate,
                  value: 72.125, unit: "bpm", measuredAt: Date(timeIntervalSince1970: 1_800_000_000))
        ]))
        XCTAssertEqual(result.response.createdCount, 1)
        XCTAssertEqual(result.response.duplicateCount, 2)
        XCTAssertEqual(result.statusCode, 202)
    }

    func testUnauthorizedResponseIsSurfacedForReauthentication() async throws {
        StubURLProtocol.handler = { request in
            let response = HTTPURLResponse(url: try XCTUnwrap(request.url), statusCode: 401,
                                           httpVersion: "HTTP/1.1", headerFields: nil)!
            return (response, Data())
        }
        defer { StubURLProtocol.handler = nil }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [StubURLProtocol.self]
        let client = try APIClient(baseURLString: "https://astro.test", token: "expired",
                                   session: URLSession(configuration: configuration))
        do {
            _ = try await client.sensorHistory()
            XCTFail("A 401 response must expire the local login session.")
        } catch APIClientError.unauthorized(let status, _) {
            XCTAssertEqual(status, 401)
            // The app clears the Keychain session and asks the astronaut to sign in again.
        }
    }

    func testBackendValidationBodyIsSurfaced() async throws {
        StubURLProtocol.handler = { request in
            let response = HTTPURLResponse(url: try XCTUnwrap(request.url), statusCode: 400,
                                           httpVersion: "HTTP/1.1", headerFields: nil)!
            return (response, Data("{\"status\":400,\"message\":\"measurements[0].value is invalid\"}".utf8))
        }
        defer { StubURLProtocol.handler = nil }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [StubURLProtocol.self]
        let client = try APIClient(baseURLString: "https://astro.test", token: "test-jwt",
                                   session: URLSession(configuration: configuration))
        do {
            _ = try await client.synchronize(.init())
            XCTFail("A backend validation error must not be swallowed.")
        } catch APIClientError.rejected(let message) {
            XCTAssertTrue(message.contains("measurements[0].value is invalid"))
            XCTAssertTrue(message.contains("HTTP 400"))
        }
    }

    func testProductionURLsRequireHttps() {
        XCTAssertThrowsError(try APIClient(baseURLString: "http://astro.example.com"))
        XCTAssertNoThrow(try APIClient(baseURLString: "http://127.0.0.1:8080"))
    }
}
