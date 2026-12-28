import Foundation
import Testing

@testable import PassMime

private func active(_ words: [String], seconds: Int = 60) -> GameEngine {
  var game = GameEngine(words.map { Card($0) }, duration: seconds, seed: 5)
  game.start()
  for _ in 0..<3 { game.tick() }
  return game
}
@Test func orderedAnswers() {
  var game = active(["Cat", "Dog", "Bird"])
  game.answer(.correct)
  game.answer(.passed)
  game.answer(.correct)
  #expect(game.correctCount == 2)
  #expect(game.passCount == 1)
  #expect(game.results.map(\.word) == ["Cat", "Dog", "Bird"])
  #expect(game.results.map(\.outcome) == [.correct, .passed, .correct])
}
@Test func streaks() {
  var game = active(["A", "B"])
  #expect(game.currentStreak == 0 && game.bestStreak == 0)
  for n in 1...4 {
    game.answer(.correct)
    #expect(game.currentStreak == n)
    #expect(game.bestStreak == n)
    #expect(game.onStreak == (n >= 3))
  }
  game.pause()
  game.answer(.passed)
  #expect(game.currentStreak == 4)
  game.resume()
  game.answer(.passed)
  #expect(game.currentStreak == 0 && !game.onStreak)
  #expect(game.bestStreak == 4)
  game.answer(.correct)
  #expect(game.currentStreak == 1 && game.bestStreak == 4)
}
@Test func hysteresis() {
  var t = TiltClassifier()
  let events = [(55, 0), (60, 100), (55, 800), (0, 900), (52, 1650)].map {
    t.feed(Double($0.0), ms: $0.1)
  }
  #expect(events == [.correct, nil, nil, nil, .correct])
  #expect(events.compactMap { $0 }.count == 2)
  #expect(t.last == 1650)
  #expect(t.armed == false)
}
@Test func oppositeAndBoundary() {
  var t = TiltClassifier()
  let events = [(-55, 0), (0, 1), (52, 751)].map { t.feed(Double($0.0), ms: $0.1) }
  #expect(events == [.passed, nil, .correct])
  let zone = (-25...25).compactMap { t.feed(Double($0), ms: 800) }
  #expect(zone == [])
  let early = t.feed(-48, ms: 1450)
  let edge = t.feed(-48, ms: 1451)
  #expect(early == nil)
  #expect(edge == .passed)
}
@Test func exhaustion() {
  var game = active(["A", "B"])
  for _ in 0..<5 { game.answer(.correct) }
  #expect(game.results.count == 5)
  #expect(game.results.map(\.word) == ["B", "A", "B", "A", "B"])
  #expect(game.current?.word == "A")
  var empty = active([])
  empty.answer(.correct)
  #expect(empty.phase == .idle)
  #expect(empty.results.count == 0)
}
@Test func partyMusicPlayback() {
  for phase in [Phase.idle, .countdown(3), .active, .paused, .summary] {
    for inGame in [false, true] {
      let expected: Float = inGame && phase == .active ? 0.14 : 0.24
      #expect(partyMusicVolume(foreground: true, enabled: true, inGame: inGame, phase: phase) == expected)
      #expect(partyMusicVolume(foreground: false, enabled: true, inGame: inGame, phase: phase) == nil)
      #expect(partyMusicVolume(foreground: true, enabled: false, inGame: inGame, phase: phase) == nil)
    }
  }
}
@Test func lifecycle() {
  var game = active(["A"], seconds: 10)
  for _ in 0..<3 { game.tick() }
  game.pause()
  #expect(game.phase == .paused)
  #expect(game.remaining == 7)
  for _ in 0..<5 {
    game.tick()
    game.answer(.correct)
  }
  #expect(game.remaining == 7)
  #expect(game.results.count == 0)
  game.resume()
  for _ in 0..<7 { game.tick() }
  #expect(game.remaining == 0)
  #expect(game.phase == .summary)
}
@Test func countdownAndRestarts() {
  for _ in 0..<10 {
    var game = GameEngine([Card("Tea")], duration: 1, seed: 5)
    game.start()
    game.pause()
    game.tick()
    game.resume()
    #expect(game.phase == .countdown(3))
    game.answer(.passed)
    game.tick()
    #expect(game.results.count == 0)
    #expect(game.phase == .countdown(2))
    game.tick()
    #expect(game.phase == .countdown(1))
    game.tick()
    #expect(game.phase == .active)
  }
}
@Test func atomicBackup() throws {
  let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: file) }
  try Data("{bad json".utf8).write(to: file)
  let store = CustomDeckStore(url: file)
  #expect(try store.load() == [])
  let healed = try JSONDecoder().decode(CustomDeckStore.Backup.self, from: Data(contentsOf: file))
  #expect(healed.schemaVersion == 1)
  #expect(healed.decks == [])
  try store.save([CustomDeck(name: "Family", words: ["  Pizza  ", "", "Pizza", "Beach"])])
  let family = try store.load()
  #expect(family == [CustomDeck(name: "Family", words: ["Pizza", "Beach"])])
  let data = try store.export(family)
  let many = try store.save([CustomDeck(name: "Big", words: (1...501).map(String.init))])
  #expect(many.first?.words.count == 500)
  #expect(many.first?.words.last == "500")
  #expect(try store.restore(data) == family)
  #expect(throws: CustomDeckStore.Failure.invalid) {
    try store.restore(Data(#"{"schemaVersion":2,"decks":[]}"#.utf8))
  }
  #expect(try store.load() == family)
}
@Test func accessAndRestore() {
  let ids = [
    "animals", "food", "sports", "awkward", "movies", "music", "travel", "feelings", "space",
    "history", "professions", "inventions", "nature", "festivals", "kitchen", "school", "fantasy", "impressions", "custom",
    "teams", "dual",
  ]
  var access = Access()
  #expect(ids.filter(access.allows) == ["animals", "food", "sports", "awkward"])
  access.reconcile(verifiedIDs: ["wrong"])
  #expect(access.unlocked == false)
  access.reconcile(verifiedIDs: ["com.wqs.passmime.full_unlock"])
  #expect(ids.filter(access.allows) == ids)
  var restored = Access()
  restored.reconcile(verifiedIDs: [productID])
  #expect(restored.unlocked == true)
  restored.reconcile(verifiedIDs: [])
  #expect(restored.unlocked == false)
}
@Test func retry() {
  var access = Access()
  access.fetched(nil)
  #expect(access.message == "error")
  #expect(access.price == nil)
  #expect(access.unlocked == false)
  access.fetched("€3,49")
  #expect(access.message == "")
  #expect(access.price == "€3,49")
  #expect(access.unlocked == false)
}
@Test func teamsAndPractice() {
  var board = TeamScoreboard(3)
  [2, 3, 4, 5].forEach { board.record($0) }
  var p = Practice()
  p.pick()
  p.tryMove(.passed)
  #expect(p.step == 2)
  #expect(p.got == false)
  p.tryMove(.correct)
  p.tryMove(.passed)
  #expect(p.step == 3)
  #expect(board.totals == [7, 3, 4])
  #expect(board.turn == 1)
  #expect(TeamScoreboard(4).totals == [0, 0, 0, 0])
  #expect(TeamScoreboard(2).totals == [0, 0])
}
@Test func review() {
  let day = 86400.0
  #expect(!ReviewPromptGate.eligible(now: 0, installed: 0, rounds: 3, last: nil))
  #expect(!ReviewPromptGate.eligible(now: 3 * day, installed: 0, rounds: 2, last: nil))
  #expect(ReviewPromptGate.eligible(now: 3 * day, installed: 0, rounds: 3, last: nil))
  #expect(!ReviewPromptGate.eligible(now: 33 * day - 1, installed: 0, rounds: 8, last: 3 * day))
  #expect(ReviewPromptGate.eligible(now: 33 * day, installed: 0, rounds: 8, last: 3 * day))
}
@Test func translations() throws {
  #if SWIFT_PACKAGE
    let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent(
      "../../shared/decks/decks.json")
  #else
    let file = try #require(Bundle.main.url(forResource: "decks", withExtension: "json"))
  #endif
  let catalog = try JSONDecoder().decode(Catalog.self, from: Data(contentsOf: file))
  #expect(catalog.decks.count == 18)
  #expect(catalog.decks.filter(\.free).map(\.id) == ["animals", "food", "sports", "awkward"])
  #expect(languages.count == 11)
  for d in catalog.decks {
    #expect(Access().allows(d.id) == d.free)
    #expect(Access(unlocked: true).allows(d.id))
    for lang in languages {
      #expect(Set(d.words.compactMap { $0[lang] }).count == 120)
      let challenge = d.cards(lang, "", simple: false, taboo: true)
      #expect(challenge.count == 120)
      #expect(challenge.allSatisfy { $0.taboo.count == 2 && !$0.taboo.contains($0.word) })
      for second in languages {
        #expect(d.cards(lang, second, simple: false).filter { $0.subtitle.isEmpty }.count == 0)
      }
    }
  }
  let first = catalog.decks.first?.cards("en", "ar", simple: false, taboo: true).first
  #expect(first == Card("Elephant", "فيل", taboo: ["Trunk", "Ivory"]))
  #expect(catalog.decks.first?.cards("en", "ar", simple: false).first == Card("Elephant", "فيل"))
}

@Test func freePlayStartsImmediately() {
  var game = GameEngine([Card("A")], duration: 0, seed: 1)
  game.start()
  #expect(game.phase == .active)
  for _ in 0..<600 { game.tick() }
  #expect(game.phase == .active)
  #expect(game.remaining == 0)
}

@Test func modes() {
  #expect(roundDurations == [30, 60, 90, 0])
  #expect(roundDurations.map(modeKey) == ["lightning", "classic", "extra", "kids"])
}
private func checkDuration(_ seconds: Int) {
  var game = active(["A"], seconds: seconds)
  game.endFreePlay()
  #expect(game.remaining == seconds)
  for _ in 1..<seconds { game.tick() }
  #expect(game.phase == .active)
  #expect(game.remaining == 1)
  game.tick()
  game.answer(.correct)
  #expect(game.phase == .summary)
  #expect(game.correctCount == 0)
}
@Test func lightning() { checkDuration(30) }
@Test func classic() { checkDuration(60) }
@Test func extra() { checkDuration(90) }
@Test func finalBeats() {
  var game = active(["A"], seconds: 11)
  #expect(!game.lastTen)
  game.tick()
  #expect(game.lastTen)
  game.pause()
  #expect(!game.lastTen)
  game.resume()
  for _ in 0..<10 {
    #expect(game.lastTen)
    game.tick()
  }
  #expect(!game.lastTen)
  #expect(!active(["A"], seconds: 0).lastTen)
}
@Test func endFreePlay() {
  var game = active(["A"], seconds: 0)
  game.answer(.correct)
  game.endFreePlay()
  game.endFreePlay()
  game.answer(.passed)
  #expect(game.phase == .summary)
  #expect(game.correctCount == 1 && game.passCount == 0)
}
@Test func pausedFreePlay() {
  var game = active(["A"], seconds: 0)
  game.pause()
  game.answer(.correct)
  game.endFreePlay()
  game.resume()
  #expect(game.phase == .summary)
  #expect(game.results.isEmpty)
  #expect(active(["A"], seconds: -1).phase == .idle)
}
@Test func forbiddenWords() throws {
  let raw = #"{"id":"animals","free":true,"words":[{"en":"Elephant","ar":"فيل","taboo":{"en":["Trunk","Ivory"],"ar":["خرطوم","عاج"]}}]}"#
  let d = try JSONDecoder().decode(Deck.self, from: Data(raw.utf8))
  #expect(d.cards("en", "ar", simple: false, taboo: false) == [Card("Elephant", "فيل")])
  #expect(d.cards("ar", "en", simple: true, taboo: true) == [Card("فيل", "Elephant", taboo: ["خرطوم", "عاج"])])
}
@Test func legacyClues() throws {
  let raw = #"{"id":"food","free":true,"words":[{"en":"Pie"},{"en":"Pie · Slice"}]}"#
  let d = try JSONDecoder().decode(Deck.self, from: Data(raw.utf8))
  #expect(d.cards("en", "", simple: true, taboo: true) == [Card("Pie")])
}
@Test func celebrationBoundary() {
  var game = active(["A"])
  for _ in 0..<7 { game.answer(.correct) }
  game.answer(.passed)
  #expect(!game.highScore)
  game.answer(.correct)
  #expect(game.highScore)
}
