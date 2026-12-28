import AVFoundation
import CoreMotion
import StoreKit
import SwiftUI
import UniformTypeIdentifiers

@MainActor final class Shop: ObservableObject {
  @Published var access = Access()
  @Published var busy = false
  private var product: Product?

  func watch() async {
    await sync()
    for await event in Transaction.updates {
      if case .verified(let item) = event, item.productID == productID {
        await sync()
        await item.finish()
      }
    }
  }
  private func sync() async {
    var ids = [String]()
    for await event in Transaction.currentEntitlements {
      if case .verified(let item) = event, item.revocationDate == nil { ids.append(item.productID) }
    }
    access.reconcile(verifiedIDs: ids)
  }
  func load() async {
    guard !busy else { return }
    busy = true
    product = try? await Product.products(for: [productID]).first { $0.type == .nonConsumable }
    access.fetched(product?.displayPrice)
    busy = false
  }
  func restore() async {
    guard !busy else { return }
    busy = true
    do {
      try await AppStore.sync()
      await sync()
    } catch { access.message = "error" }
    busy = false
  }
  func buy() async {
    guard let product, !busy else { return }
    busy = true
    defer { busy = false }
    do {
      switch try await product.purchase() {
      case .success(.verified(let item))
      where item.productID == productID && item.revocationDate == nil:
        await item.finish()
        await sync()
      case .pending: access.message = "pending"
      case .userCancelled: access.message = ""
      default: access.message = "error"
      }
    } catch { access.message = "error" }
  }
}

@MainActor final class Effects: ObservableObject {
  private var sounds = [String: AVAudioPlayer]()
  private var music: AVAudioPlayer?
  private let motion = CMMotionManager()
  private var classifier = TiltClassifier()
  private var angle = 0.0
  init() {
    try? AVAudioSession.sharedInstance().setCategory(.ambient)
    for key in ["tick", "win", "streak", "skip", "bell", "fanfare"] {
      if let url = Bundle.main.url(forResource: key, withExtension: "wav") {
        sounds[key] = try? AVAudioPlayer(contentsOf: url)
      }
    }
  }
  func play(_ key: String, sound: Bool, haptics: Bool) {
    if sound {
      sounds[key]?.currentTime = 0
      sounds[key]?.play()
    }
    guard haptics else { return }
    if key == "streak" {
      UINotificationFeedbackGenerator().notificationOccurred(.success)
    } else {
      UIImpactFeedbackGenerator(style: key == "win" ? .medium : .soft).impactOccurred()
    }
  }
  func party(volume: Float?) {
    guard let volume else {
      music?.pause()
      return
    }
    if music == nil, let url = Bundle.main.url(forResource: "bgm_party", withExtension: "wav") {
      music = try? AVAudioPlayer(contentsOf: url)
      music?.numberOfLoops = -1
    }
    guard let music else { return }
    if music.isPlaying {
      music.setVolume(volume, fadeDuration: 0.3)
    } else {
      music.volume = volume
      music.play()
    }
  }
  func silence() {
    party(volume: nil)
    for player in sounds.values { player.stop() }
  }
  func stop() { motion.stopDeviceMotionUpdates() }
  func listen(_ sensitivity: Double, _ receive: @escaping (Outcome) -> Void) {
    guard motion.isDeviceMotionAvailable else { return }
    angle = 0
    classifier = TiltClassifier(threshold: 56 - 8 * sensitivity)
    motion.deviceMotionUpdateInterval = 1 / 40
    motion.startDeviceMotionUpdates(to: .main) { [weak self] data, _ in
      guard let data else { return }
      let degrees = asin(max(-1, min(1, data.gravity.z))) * 180 / Double.pi
      let timestamp = Int(data.timestamp * 1000)
      MainActor.assumeIsolated {
        guard let self else { return }
        self.angle += 0.32 * (degrees - self.angle)
        if let move = self.classifier.feed(self.angle, ms: timestamp) { receive(move) }
      }
    }
  }
}
struct BackupDocument: FileDocument {
  static var readableContentTypes: [UTType] { [.json] }
  let data: Data
  init(_ data: Data) { self.data = data }
  init(configuration: ReadConfiguration) throws {
    data = configuration.file.regularFileContents ?? Data()
  }
  func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
    FileWrapper(regularFileWithContents: data)
  }
}

enum Route { case home, settings, help, tutorial, options, custom, wall, game, summary, preview }
struct Score: Codable {
  var deck = "animals"
  var title = ""
  var name = ""
  var good = 0
  var passed = 0
  var duration = 60
  var taboo: Bool?
  func mode(_ lang: String) -> String {
    let title = tr(modeKey(duration), lang)
    return duration == 0 ? title : "\(title) · \(duration) " + tr("seconds", lang)
  }
}
func tr(_ key: String, _ lang: String) -> String {
  guard let path = Bundle.main.path(forResource: lang, ofType: "lproj"),
    let bundle = Bundle(path: path)
  else { return key }
  return bundle.localizedString(forKey: key, value: key, table: nil)
}
func rotate(_ playing: Bool) {
  guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first
  else { return }
  scene.requestGeometryUpdate(.iOS(interfaceOrientations: playing ? .landscape : .portrait))
}
