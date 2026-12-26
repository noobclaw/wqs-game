// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "PassMime", platforms: [.macOS(.v14)],
  targets: [
    .target(name: "PassMime", path: "Core"),
    .testTarget(name: "PassMimeTests", dependencies: ["PassMime"], path: "Tests"),
  ])
