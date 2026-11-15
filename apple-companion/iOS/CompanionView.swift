import SwiftUI

struct CompanionView: View {
    @EnvironmentObject private var relay: PhoneRelayModel
    @AppStorage("astraApiBaseURL") private var apiBaseURL = "http://192.168.1.20:8080"
    @State private var email = ""
    @State private var password = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("Conexiune ASTRA") {
                    TextField("URL backend (IP-ul PC-ului)", text: $apiBaseURL)
                        .textInputAutocapitalization(.never)
                        .keyboardType(.URL)
                        .autocorrectionDisabled()
                    if relay.isAuthenticated {
                        Label("Cont ASTRA conectat", systemImage: "checkmark.circle.fill")
                            .foregroundStyle(.green)
                        Button("Deconectează contul", role: .destructive) { relay.signOut() }
                    } else {
                        TextField("Email astronaut", text: $email)
                            .textInputAutocapitalization(.never)
                            .keyboardType(.emailAddress)
                            .autocorrectionDisabled()
                        SecureField("Parolă", text: $password)
                        Button("Conectează ASTRA Health") {
                            Task { await relay.login(email: email, password: password, baseURL: apiBaseURL) }
                        }
                        .disabled(email.isEmpty || password.isEmpty || relay.isLoading)
                    }
                }

                Section("Flux Apple Watch") {
                    Label(relay.watchStatus, systemImage: relay.watchConnected ? "applewatch.radiowaves.left.and.right" : "applewatch")
                    if let latest = relay.latestReading {
                        LabeledContent("Ultimul puls", value: "\(Int(latest.bpm)) bpm")
                        LabeledContent("Moment", value: latest.measuredAt.formatted(date: .omitted, time: .standard))
                    }
                    Text(relay.message)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }

                Section {
                    Text("Datele sunt trimise doar cât timp fluxul este pornit pe ceas. ASTRA le afișează ca măsurători de senzor și nu le folosește singure pentru diagnostic.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("ASTRA Companion")
            .task { _ = relay.configure(baseURL: apiBaseURL) }
            .onChange(of: apiBaseURL) { _, value in _ = relay.configure(baseURL: value) }
        }
    }
}
