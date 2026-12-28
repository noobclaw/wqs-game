import XCTest

final class Flow: XCTestCase {
  @MainActor func testGuideReplay() {
    let app = XCUIApplication()
    app.launch()
    if app.buttons["skip"].waitForExistence(timeout: 3) { app.buttons["skip"].tap() }
    XCTAssertTrue(app.buttons["help"].waitForExistence(timeout: 5))
    app.buttons["help"].tap()
    app.buttons["replay"].tap()
    XCTAssertTrue(app.buttons["pick"].waitForExistence(timeout: 3))
    app.buttons["pick"].tap()
    app.buttons["got"].tap()
    app.buttons["pass"].tap()
    XCTAssertTrue(app.buttons["done"].waitForExistence(timeout: 5))
    app.buttons["done"].tap()
    XCTAssertTrue(app.buttons["deck-animals"].waitForExistence(timeout: 4))
    app.buttons["quick"].tap()
    XCTAssertTrue(app.buttons["pause"].waitForExistence(timeout: 8))
    XCUIDevice.shared.press(.home)
    app.activate()
    XCTAssertTrue(app.buttons["resume"].waitForExistence(timeout: 5))
    XCTAssertFalse(app.buttons["pause"].exists)
    XCTAssertFalse(app.buttons["got"].exists)
  }

  @MainActor func testInstantLanguageSwitch() {
    let app = XCUIApplication()
    app.launch()
    if app.buttons["skip"].waitForExistence(timeout: 3) { app.buttons["skip"].tap() }
    XCTAssertTrue(app.buttons["settings"].waitForExistence(timeout: 5))
    app.buttons["settings"].tap()
    let cases = [
      ("简体中文", "设置"), ("繁體中文", "設定"), ("日本語", "設定"), ("한국어", "설정"),
      ("Deutsch", "Einstellungen"), ("Français", "Réglages"), ("Español", "Ajustes"),
      ("Português (Brasil)", "Ajustes"), ("Italiano", "Impostazioni"), ("العربية", "الإعدادات"),
      ("English", "Settings")
    ]
    for (name, title) in cases {
      let language = app.buttons["language"]
      XCTAssertTrue(language.waitForExistence(timeout: 3))
      language.tap()
      let option = app.buttons[name].firstMatch
      XCTAssertTrue(option.waitForExistence(timeout: 3))
      option.tap()
      XCTAssertTrue(app.staticTexts[title].waitForExistence(timeout: 3))
    }
    app.buttons["close"].tap()
    XCTAssertTrue(app.buttons["quick"].waitForExistence(timeout: 3))
  }

  @MainActor func testFreeDeckChallenge() {
    let app = XCUIApplication()
    app.launch()
    if app.buttons["skip"].waitForExistence(timeout: 3) { app.buttons["skip"].tap() }
    XCTAssertTrue(app.buttons["deck-animals"].waitForExistence(timeout: 5))
    app.buttons["deck-animals"].tap()
    app.buttons["duration-0"].tap()
    let challenge = app.switches["taboo"].firstMatch
    XCTAssertTrue(challenge.waitForExistence(timeout: 3))
    if challenge.value as? String == "0" { challenge.tap() }
    app.buttons["play"].tap()
    XCTAssertTrue(app.buttons["end-round"].waitForExistence(timeout: 5))
    XCTAssertTrue(app.descendants(matching: .any)["forbidden"].firstMatch.exists)
    for _ in 0..<3 { app.buttons["got"].tap() }
    app.buttons["pass"].tap()
    app.buttons["pause"].tap()
    app.buttons["resume"].tap()
    app.buttons["end-round"].tap()
    XCTAssertTrue(app.buttons["again"].waitForExistence(timeout: 5))
    let medal = app.descendants(matching: .any)["best-streak"].firstMatch
    XCTAssertTrue(medal.exists)
    app.buttons["again"].tap()
    XCTAssertTrue(app.buttons["end-round"].waitForExistence(timeout: 5))
    app.buttons["end-round"].tap()
    XCTAssertTrue(app.buttons["again"].waitForExistence(timeout: 5))
    XCTAssertFalse(medal.exists)
    app.buttons["close"].tap()
    XCTAssertTrue(app.buttons["duration-0"].isSelected)
    app.buttons["duration-60"].tap()
  }
}
