#if os(iOS)
  import XCTest
  import AVFoundation
  import UIKit
  @testable import PassMime

  final class NativeTests: XCTestCase {
    @MainActor func testResultAndPrivacy() throws {
      let score = Score(name: "Maya", good: 8, passed: 2)
      let visible = try XCTUnwrap(
        ResultCard(score: score, lang: "en", hide: false).render()?.pngData())
      let hidden = try XCTUnwrap(
        ResultCard(score: score, lang: "en", hide: true).render()?.pngData())
      let image = try XCTUnwrap(UIImage(data: visible)?.cgImage)
      XCTAssertEqual(image.width, 1080)
      XCTAssertEqual(image.height, 1350)
      let center = try XCTUnwrap(image.cropping(to: CGRect(x: 540, y: 450, width: 1, height: 1)))
      var rgba = [UInt8](repeating: 0, count: 4)
      rgba.withUnsafeMutableBytes { bytes in
        let ctx = CGContext(
          data: bytes.baseAddress, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
          space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        ctx?.draw(center, in: CGRect(x: 0, y: 0, width: 1, height: 1))
      }
      // The tiger's orange forehead must cover the pale rays at this point.
      XCTAssertEqual(rgba[3], 255)
      XCTAssertEqual(rgba[2] / 64, 0)
      XCTAssertEqual(rgba[0] / 64, 3)
      XCTAssertNotEqual(visible, hidden)
      let anonymous = Score(name: "Noah", good: 8, passed: 2)
      XCTAssertEqual(
        hidden, ResultCard(score: anonymous, lang: "en", hide: true).render()?.pngData())
      var pixels = [UInt8](repeating: 0, count: 400)
      pixels.withUnsafeMutableBytes { bytes in
        let context = CGContext(
          data: bytes.baseAddress, width: 10, height: 10, bitsPerComponent: 8, bytesPerRow: 40,
          space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        context?.draw(image, in: CGRect(x: 0, y: 0, width: 10, height: 10))
      }
      XCTAssertNotEqual(Array(pixels.prefix(4)), Array(pixels[336..<340]))
    }
    @MainActor func testAmbientAndBundles() throws {
      _ = Effects()
      XCTAssertEqual(AVAudioSession.sharedInstance().category, .ambient)
      XCTAssertEqual(tr("animals", "ar"), "الحيوانات")
      XCTAssertEqual(tr("settings", "zh-Hant"), "設定")
      XCTAssertEqual(tr("settings", "pt-BR"), "Ajustes")
      XCTAssertEqual(glows.count, Hub.decks.count)
      for deck in Hub.decks { XCTAssertNotNil(Badge.images[deck.id]) }
      for lang in languages {
        let path = try XCTUnwrap(Bundle.main.path(forResource: lang, ofType: "lproj"))
        let dict =
          try PropertyListSerialization.propertyList(
            from: Data(
              contentsOf: URL(fileURLWithPath: path).appendingPathComponent("Localizable.strings")),
            format: nil) as? [String: String]
        XCTAssertEqual(dict?.count, 96)
      }
    }
  }
#endif
