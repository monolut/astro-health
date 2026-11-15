# ASTRA Health Apple Watch Companion

The companion streams Apple Watch heart-rate samples to the signed-in astronaut's ASTRA account while the astronaut explicitly starts a live session on the watch.

## Data flow

`Apple Watch HealthKit workout session → Watch Connectivity → iPhone companion → authenticated Spring Boot API → Telemetry page`

The iPhone stores the ASTRA access token in Keychain. The backend derives the astronaut from that token; the companion never sends a client-selected astronaut ID. Samples are stored as `HEART_RATE` with source `SENSOR`, deduplicated using the HealthKit relay sample ID, and do not generate an alert for every raw pulse sample.

## Build and pair on a Mac

1. Install Xcode and XcodeGen (`brew install xcodegen`).
2. From this directory, run `xcodegen generate`, open `AstraHealthCompanion.xcodeproj`, select your Apple Developer team, and enable HealthKit for the watch target if Xcode requests a signing capability.
3. Pair an iPhone with an Apple Watch and install both targets on those physical devices. HealthKit and Watch Connectivity need paired devices for a representative end-to-end run.
4. Start the ASTRA backend. In the iPhone app, enter the backend URL reachable from the phone, such as `http://192.168.1.20:8080`, then sign in with an ASTRA astronaut account.
5. Grant the requested heart-rate read and workout-session permissions. HealthKit requires workout sharing authorization to run a live workout session; ASTRA discards the session at stop and does not save it as a workout. On the watch, tap **Pornește fluxul**. Open Telemetry in API Mode; the page checks for new Apple Watch readings every five seconds.
6. Tap **Oprește fluxul** when the demonstration is over. The watch session is discarded rather than saved as a workout in Apple Health.

## Network and privacy notes

- `localhost` on the iPhone means the iPhone itself. Use the computer's LAN IP while testing on a local network, and allow the backend port through the computer firewall.
- Local HTTP is enabled for local-network development only. Use HTTPS for any deployed backend and remove development-only transport exceptions before distribution.
- The watch reads heart rate only during a user-started workout session. HealthKit permission is requested by the operating system and can be changed by the user at any time.
- Heart rate is displayed as sensor telemetry, not a diagnosis. Sampling cadence and availability depend on watchOS, the watch, and activity.
- This Windows workspace does not include Xcode or Swift tooling, so the native targets must be generated, signed, built, and verified on macOS with paired hardware.
