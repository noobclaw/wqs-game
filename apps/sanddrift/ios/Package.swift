// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "SandDrift", platforms: [.macOS(.v14)], targets: [
    .target(name: "SandDrift", path: "Core"),
    .testTarget(name: "SandDriftTests", dependencies: ["SandDrift"], path: "LocalTests")
])
