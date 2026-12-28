import Foundation

let languages = ["en", "zh-Hans", "zh-Hant", "ja", "ko", "de", "fr", "es", "pt-BR", "it", "ar"]
let nativeNames = [
  "English", "简体中文", "繁體中文", "日本語", "한국어", "Deutsch", "Français", "Español", "Português (Brasil)",
  "Italiano", "العربية",
]
let productID = "com.wqs.passmime.full_unlock"
struct Catalog: Decodable {
  let schemaVersion: Int
  let decks: [Deck]
}
struct Prompt: Decodable {
  private let answers: [String: String]
  let taboo: [String: [String]]
  subscript(_ lang: String) -> String? { answers[lang] }

  private struct Key: CodingKey {
    let stringValue: String
    var intValue: Int? { nil }
    init(stringValue: String) { self.stringValue = stringValue }
    init?(intValue: Int) { return nil }
  }
  init(from decoder: Decoder) throws {
    let fields = try decoder.container(keyedBy: Key.self)
    var words = [String: String]()
    for key in fields.allKeys where key.stringValue != "taboo" {
      words[key.stringValue] = try fields.decode(String.self, forKey: key)
    }
    answers = words
    taboo = try fields.decodeIfPresent([String: [String]].self, forKey: Key(stringValue: "taboo")) ?? [:]
  }
}
struct Deck: Decodable {
  let id: String
  let free: Bool
  let words: [Prompt]
  func cards(_ primary: String, _ secondary: String, simple: Bool, taboo: Bool = false) -> [Card] {
    words.compactMap { row in
      guard let text = row[primary], !simple || !text.contains(" · ") else { return nil }
      return Card(text, row[secondary] ?? "", taboo: taboo ? row.taboo[primary] ?? [] : [])
    }
  }
}
struct Card: Equatable {
  let word, subtitle: String
  let taboo: [String]
  init(_ word: String, _ subtitle: String = "", taboo: [String] = []) {
    self.word = word
    self.subtitle = subtitle
    self.taboo = taboo
  }
}
let roundDurations = [30, 60, 90, 0]
func modeKey(_ seconds: Int) -> String {
  switch seconds {
  case 0: return "kids"
  case 30: return "lightning"
  case 90: return "extra"
  default: return "classic"
  }
}
enum Phase: Equatable {
  case idle
  case countdown(Int)
  case active, paused, summary
}
func partyMusicVolume(foreground: Bool, enabled: Bool, inGame: Bool, phase: Phase) -> Float? {
  guard foreground && enabled else { return nil }
  return inGame && phase == .active ? 0.14 : 0.24
}
enum Outcome { case correct, passed }
struct Answer {
  let card: Card
  let outcome: Outcome
  var word: String { card.word }
}

struct GameEngine {
  private(set) var phase = Phase.idle
  private(set) var remaining: Int
  private(set) var results = [Answer]()
  private var order: [Card]
  private var cursor = 0
  private var seed: UInt32
  private var beforePause = Phase.idle
  var current: Card? { order.isEmpty ? nil : order[cursor] }
  private(set) var correctCount = 0
  private(set) var currentStreak = 0
  private(set) var bestStreak = 0
  var onStreak: Bool { currentStreak >= 3 }
  let untimed: Bool
  var lastTen: Bool { phase == .active && (1...10).contains(remaining) }
  var highScore: Bool { correctCount >= 8 }
  var passCount: Int { results.count - correctCount }

  init(_ cards: [Card], duration: Int, seed: UInt32) {
    order = cards.filter { !$0.word.isEmpty }
    untimed = duration == 0
    remaining = max(0, duration)
    self.seed = seed
    shuffle()
  }
  private mutating func shuffle() {
    guard order.count > 1 else { return }
    for i in stride(from: order.count - 1, through: 1, by: -1) {
      seed = seed &* 1_664_525 &+ 1_013_904_223
      order.swapAt(i, Int(seed) % (i + 1))
    }
  }
  mutating func start() {
    guard phase == .idle, !order.isEmpty, untimed || remaining > 0 else { return }
    phase = untimed ? .active : .countdown(3)
  }
  mutating func endFreePlay() {
    if untimed && (phase == .active || phase == .paused) { phase = .summary }
  }
  mutating func tick() {
    switch phase {
    case .countdown(let n): phase = n == 1 ? .active : .countdown(n - 1)
    case .active where !untimed:
      remaining -= 1
      if remaining == 0 { phase = .summary }
    default: break
    }
  }
  mutating func pause() {
    switch phase {
    case .active, .countdown:
      beforePause = phase
      phase = .paused
    default: break
    }
  }
  mutating func resume() { if phase == .paused { phase = beforePause } }
  mutating func answer(_ outcome: Outcome) {
    guard phase == .active, let card = current else { return }
    if outcome == .correct {
      correctCount += 1
      currentStreak += 1
      bestStreak = max(bestStreak, currentStreak)
    } else {
      currentStreak = 0
    }
    results.append(Answer(card: card, outcome: outcome))
    cursor += 1
    if cursor == order.count {
      cursor = 0
      shuffle()
      if order.count > 1 && order[0] == card { order.swapAt(0, 1) }
    }
  }
}

struct TiltClassifier {
  var threshold = 48.0
  var cooldown = 700
  private(set) var armed = true
  private(set) var last: Int?
  mutating func feed(_ degrees: Double, ms: Int) -> Outcome? {
    if abs(degrees) <= 25 {
      armed = true
      return nil
    }
    guard armed, abs(degrees) >= threshold, last.map({ ms - $0 >= cooldown }) ?? true else {
      return nil
    }
    armed = false
    last = ms
    return degrees > 0 ? .correct : .passed
  }
}
struct TeamScoreboard {
  private(set) var totals: [Int]
  private(set) var turn = 0
  init(_ count: Int) { totals = Array(repeating: 0, count: (2...4).contains(count) ? count : 0) }
  mutating func record(_ score: Int) {
    guard !totals.isEmpty else { return }
    totals[turn] += score
    turn = (turn + 1) % totals.count
  }
}

struct Practice {
  private(set) var step = 1
  private(set) var got = false
  mutating func pick() { if step == 1 { step = 2 } }
  mutating func tryMove(_ answer: Outcome) {
    guard step == 2 else { return }
    if answer == .correct { got = true } else if got { step = 3 }
  }
}
struct Access {
  var unlocked = false
  var price: String?
  var message = ""
  func allows(_ deck: String) -> Bool { unlocked || ["animals", "food", "sports", "awkward"].contains(deck) }
  mutating func fetched(_ localizedPrice: String?) {
    price = localizedPrice
    message = localizedPrice == nil ? "error" : ""
  }
  mutating func reconcile(verifiedIDs: [String]) {
    unlocked = verifiedIDs.contains(productID)
    message = unlocked ? "owned" : "none"
  }
}
enum ReviewPromptGate {
  static func eligible(now: Double, installed: Double, rounds: Int, last: Double?) -> Bool {
    rounds >= 3 && now - installed >= 3 * 86400 && (last.map { now - $0 >= 30 * 86400 } ?? true)
  }
}

struct CustomDeck: Codable, Equatable {
  var name: String
  var words: [String]
}
struct CustomDeckStore {
  struct Backup: Codable {
    let schemaVersion: Int
    var decks: [CustomDeck]
  }
  enum Failure: Error { case invalid }
  let url: URL
  private func normalized(_ decks: [CustomDeck]) throws -> [CustomDeck] {
    var names = Set<String>()
    return try decks.map { deck in
      let name = deck.name.trimmingCharacters(in: .whitespacesAndNewlines)
      var seen = Set<String>()
      let words = deck.words.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
        .filter { !$0.isEmpty && seen.insert($0.lowercased()).inserted }.prefix(500)
      guard !words.isEmpty, !name.isEmpty, names.insert(name.lowercased()).inserted else {
        throw Failure.invalid
      }
      return CustomDeck(name: name, words: Array(words))
    }
  }
  func export(_ decks: [CustomDeck]) throws -> Data {
    try JSONEncoder().encode(Backup(schemaVersion: 1, decks: normalized(decks)))
  }
  private func decode(_ data: Data) throws -> [CustomDeck] {
    let backup = try JSONDecoder().decode(Backup.self, from: data)
    guard backup.schemaVersion == 1 else { throw Failure.invalid }
    return try normalized(backup.decks)
  }
  func load() throws -> [CustomDeck] {
    guard FileManager.default.fileExists(atPath: url.path) else { return [] }
    let data = try Data(contentsOf: url)
    do { return try decode(data) } catch { return try save([]) }
  }
  @discardableResult func save(_ decks: [CustomDeck]) throws -> [CustomDeck] {
    let data = try export(decks)
    try data.write(to: url, options: .atomic)
    return try decode(data)
  }
  func restore(_ data: Data) throws -> [CustomDeck] {
    try save(decode(data))
  }
}
