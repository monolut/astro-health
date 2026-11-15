// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "AstroHealthCompanion",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "AstroHealthCore", targets: ["AstroHealthCore"])],
    targets: [
        .target(name: "AstroHealthCore"),
        .testTarget(name: "AstroHealthCoreTests", dependencies: ["AstroHealthCore"])
    ]
)
