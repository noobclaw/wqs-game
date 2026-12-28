import StoreKit
import SwiftUI

@main struct PassMimeApp: App {
  var body: some Scene { WindowGroup { Hub() } }
}
struct Hub: View {
  static let decks = try! JSONDecoder().decode(
    Catalog.self,
    from: Data(contentsOf: Bundle.main.url(forResource: "decks", withExtension: "json")!)
  ).decks
  let store = CustomDeckStore(url: URL.documentsDirectory.appending(path: "custom.json"))
  @Environment(\.colorScheme) var scheme
  @Environment(\.scenePhase) var scene
  @Environment(\.requestReview) var requestReview
  @AppStorage("language") var lang = Bundle.main.preferredLocalizations.first ?? "en"
  @Environment(\.accessibilityReduceMotion) var systemReduce
  @AppStorage("reduceMotion") var reduceMotion = false
  @AppStorage("partyMusicOn") var partyMusic = true
  @AppStorage("taboo") var taboo = false
  var animate: Bool { !systemReduce && !reduceMotion }
  @AppStorage("sound") var sound = true
  @AppStorage("haptics") var haptics = true
  @AppStorage("duration") var duration = 60
  @AppStorage("sensitivity") var sensitivity = 1.0
  @AppStorage("tilt") var tilt = true
  @AppStorage("simple") var simple = false
  @AppStorage("family") var family = true
  @AppStorage("second") var second = ""
  @AppStorage("hide") var hide = false
  @AppStorage("completed") var completed = false
  @AppStorage("installed") var installed = 0.0
  @AppStorage("rounds") var rounds = 0
  @AppStorage("lastReview") var last = 0.0
  @AppStorage("best") var best = Data()
  @StateObject var shop = Shop()
  @StateObject var fx = Effects()
  @State var route = Route.home
  @State var practice = Practice()
  @State var selected = 0
  @State var custom: CustomDeck?
  @State var decks = [CustomDeck]()
  @State var draft = ""
  @State var words = ""
  @State var player = ""
  @State var importing = false
  @State var exporting = false
  @State var invalid = false
  @State var backup: BackupDocument?
  @State var teamCount = 0
  @State var board = TeamScoreboard(0)
  @State var engine = GameEngine([], duration: 60, seed: 0)
  @State var score = Score()
  @State var preview = Score()
  @State var previous = Route.home
  @State var outgoing: Card?
  @State var flash: Outcome?
  @State var flashID = 0
  @State var sharing = false
  @State var picture: UIImage?
  @State var pulse = false
  var pro: Bool { shop.access.unlocked }
  var dark: Bool { scheme == .dark }
  var paper: Color { Color(dark ? 0x1b1917 : 0xfbf7f0) }
  var accent: Color { Color(dark ? 0xff9981 : 0xb23820) }
  var deck: Deck { Self.decks[selected] }
  var art: String { custom == nil ? deck.id : "masks" }
  func l(_ key: String) -> String { tr(key, lang) }
  func play(_ key: String) { fx.play(key, sound: sound, haptics: haptics) }
  func go(_ next: Route) { route = next }
  var body: some View {
    ZStack {
      paper.ignoresSafeArea()
      if let grain = Badge.images["linen"] {
        Image(decorative: grain, scale: 3).resizable(resizingMode: .tile)
          .ignoresSafeArea().allowsHitTesting(false)
      }
      switch route {
      case .home: home
      case .options: options
      case .game: game
      case .summary: summary
      case .preview: sharingView
      case .tutorial: tutorial
      case .help: help
      case .settings: settings
      case .wall: paywall
      case .custom: editor
      }
    }
    .buttonStyle(.plain).font(rounded(16, .bold)).tint(.coral)
    .foregroundStyle(dark ? Color.white : Color.ink)
    .environment(\.locale, Locale(identifier: lang))
    .environment(\.layoutDirection, lang == "ar" ? .rightToLeft : .leftToRight)
    .onAppear {
      monitor()
      if installed == 0 { installed = Date.now.timeIntervalSince1970 }
      if !completed { go(.tutorial) }
      do { decks = try store.load() } catch { invalid = true }
    }
    .task { await shop.watch() }
    .task { await shop.load() }
    .onChange(of: scene) { _, phase in
      if phase != .active {
        engine.pause()
        fx.stop()
        fx.silence()
      } else {
        monitor()
      }
    }
    .onChange(of: partyMusic) { _, _ in monitor() }
    .onChange(of: route) { old, next in
      if old == .game || next == .game { rotate(next == .game) }
      monitor()
    }
    .onChange(of: practice.step) { _, _ in monitor() }
    .onChange(of: engine.phase) { _, p in
      monitor()
      if p == .summary && route == .game { finish() }
    }
    .task(id: flashID) {
      do {
        try await Task.sleep(for: .milliseconds(670))
        flash = nil
        outgoing = nil
      } catch {}
    }
    .sheet(isPresented: $sharing) { if let picture { ShareSheet(image: picture) } }
    .alert(l("invalid"), isPresented: $invalid) { Button(l("close")) {} }
  }
  func icon(_ name: String, _ action: @escaping () -> Void) -> some View {
    Button(action: action) {
      Image(systemName: name).font(rounded(18)).frame(width: 38, height: 38).surface(19)
        .frame(width: 44, height: 44).contentShape(Rectangle())
    }
  }
  func cta(_ text: String, _ symbol: String = "play.fill", _ action: @escaping () -> Void)
    -> some View
  {
    Button(action: action) {
      HStack {
        if !symbol.isEmpty { Image(systemName: symbol).font(rounded(15)) }
        Text(text).font(rounded(19)).lineLimit(1).minimumScaleFactor(0.55)
      }.foregroundStyle(.white).padding(.horizontal).frame(maxWidth: .infinity, minHeight: 56)
        .background(Color.coral, in: Capsule()).shadow(color: .coral.opacity(0.24), radius: 9, y: 5)
    }
  }
  func heading(_ title: String, _ back: Route = .home) -> some View {
    HStack {
      Text(title).font(rounded(28)).lineLimit(1).minimumScaleFactor(0.6)
      Spacer()
      icon("xmark") { go(back) }.accessibilityLabel(l("close")).accessibilityIdentifier("close")
    }.padding(.top, 6)
  }
  func tile(_ i: Int) -> some View {
    let d = Self.decks[i]
    let sub = second.isEmpty || !pro ? (lang == "zh-Hans" ? "en" : "zh-Hans") : second
    return Button {
      if shop.access.allows(d.id) {
        selected = i
        custom = nil
        go(.options)
      } else {
        go(.wall)
      }
    } label: {
      VStack(spacing: 0) {
        Badge(d.id, d.id == "travel" || d.id == "space" ? 89 : 82).frame(height: 83)
        Text(l(d.id)).font(rounded(18)).lineLimit(1).minimumScaleFactor(0.55)
        Text(tr(d.id, sub)).lineLimit(1).minimumScaleFactor(0.55).font(rounded(12, .medium)).foregroundStyle(.secondary)
      }.frame(maxWidth: .infinity, minHeight: 132)
        .background(
          RadialGradient(
            colors: [Color(glows[i]).opacity(dark ? 0.32 : 0.94), .clear],
            center: UnitPoint(x: 0.5, y: 0.32), startRadius: 7, endRadius: 78)
        )
        .clipShape(RoundedRectangle(cornerRadius: 21)).surface(21)
        .overlay(alignment: .topLeading) {
          if !pro {
            HStack(spacing: 3) {
              if !d.free { Image(systemName: "lock.fill").font(rounded(8)) }
              Text(d.free ? l("free").uppercased() : "Pro").font(rounded(10))
            }.padding(.horizontal, 7).frame(height: 18)
              .foregroundStyle(Color(d.free ? 0x11724d : 0x685f58))
              .background(Color(d.free ? 0xe2f5e9 : 0xf3f0ee), in: Capsule()).padding(9)
          }
        }
    }.accessibilityIdentifier("deck-" + d.id)
  }
  var home: some View {
    VStack(spacing: 10) {
      HStack(spacing: 5) {
        Text("Pass & Mime").font(rounded(32, .black)).tracking(-0.85).minimumScaleFactor(0.6)
          .lineLimit(1)
        Spacer()
        icon("questionmark") { go(.help) }.accessibilityIdentifier("help")
        icon("gearshape.fill") { go(.settings) }.accessibilityIdentifier("settings")
      }
      ScrollView {
        HStack {
          Text(l("choose")).font(rounded(18)).minimumScaleFactor(0.6)
          Spacer()
          Button {
            go(pro ? .custom : .wall)
          } label: {
            Label(
              pro
                ? l("custom")
                : [shop.access.price, l("unlock")].compactMap { $0 }.joined(separator: " "),
              systemImage: pro ? "plus.circle.fill" : "lock.fill"
            )
            .font(rounded(13, .bold)).padding(.horizontal, 10).padding(.vertical, 7)
            .foregroundStyle(Color(0xb23820)).background(Color(0xffe3d8), in: Capsule())
          }.frame(minHeight: 44)
        }
        LazyVGrid(
          columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible())], spacing: 10
        ) {
          ForEach(Self.decks.indices, id: \.self) { i in tile(i) }
        }
        if let record = try? JSONDecoder().decode(Score.self, from: best) {
          Button {
            previous = .home
            preview = record
            go(.preview)
          } label: {
            Label(l("best") + " · \(record.good)", systemImage: "square.and.arrow.up")
          }.padding()
        }
      }
      roundPicker
      cta(l("quick")) {
        selected = 0
        custom = nil
        teamCount = 0
        start()
      }.accessibilityIdentifier("quick")
    }.padding(.horizontal, 18).padding(.bottom, 16)
  }
  func menu(_ key: String, _ binding: Binding<String>, _ allowOff: Bool = false) -> some View {
    Menu {
      if allowOff { Button(l("off")) { binding.wrappedValue = "" } }
      ForEach(languages.indices, id: \.self) { i in
        Button(nativeNames[i]) { binding.wrappedValue = languages[i] }
      }
    } label: {
      HStack {
        Image(systemName: "globe").foregroundStyle(.blue)
        Text(l(key))
        Spacer()
        Text(languages.firstIndex(of: binding.wrappedValue).map { nativeNames[$0] } ?? l("off"))
          .foregroundStyle(.secondary)
        Image(systemName: "chevron.forward").font(.caption)
      }.frame(minHeight: 48).contentShape(Rectangle())
    }.accessibilityIdentifier(key)
  }
  var roundPicker: some View {
    HStack(spacing: 4) {
      ForEach(roundDurations, id: \.self) { seconds in
        Button {
          duration = seconds
        } label: {
          Text(seconds == 0 ? "∞" : String(seconds))
            .font(rounded(seconds == 0 ? 23 : 17))
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(duration == seconds ? Color(uiColor: .systemBackground) : .clear,
                        in: RoundedRectangle(cornerRadius: 12))
            .foregroundStyle(duration == seconds ? accent : .primary)
            .contentShape(Rectangle())
        }
        .accessibilityLabel(Score(duration: seconds).mode(lang))
        .accessibilityIdentifier("duration-\(seconds)")
        .accessibilityAddTraits(duration == seconds ? .isSelected : [])
      }
    }.padding(3).background(Color.secondary.opacity(0.12), in: RoundedRectangle(cornerRadius: 15))
  }
  var options: some View {
    VStack {
      heading(custom?.name ?? l(deck.id))
      ScrollView {
        Badge(art, 128)
        roundPicker
        Text(Score(duration: duration).mode(lang)).foregroundStyle(accent)
        Picker(l("tilt"), selection: $tilt) {
          Text(l("hybrid")).tag(true)
          Text(l("tap")).tag(false)
        }.pickerStyle(.segmented)
        VStack(spacing: 14) {
          if custom == nil {
            Toggle(l("taboo"), isOn: $taboo).accessibilityIdentifier("taboo")
            if taboo { Text(l("taboo_help")).font(rounded(14, .medium)) }
            if pro { menu("second", $second, true) } else { locked("second") }
            Toggle(l("family"), isOn: $family)
            if family { Toggle(l("simple"), isOn: $simple) }
          }
          if pro {
            Picker(l("teams"), selection: $teamCount) {
              Text(l("off")).tag(0)
              ForEach(2...4, id: \.self) { Text("\($0)").tag($0) }
            }.pickerStyle(.menu)
            Text(l("teams"))
            Button(l("custom")) { go(.custom) }
          } else {
            locked("teams")
            locked("custom")
          }
          if teamCount == 0 { TextField(l("player"), text: $player).textFieldStyle(.roundedBorder) }
        }.padding().surface().padding(.top)
      }
      cta(l("play")) { start() }.accessibilityIdentifier("play")
    }.padding(.horizontal, 18).padding(.bottom)
  }
  func locked(_ key: String) -> some View {
    Button {
      go(.wall)
    } label: {
      HStack {
        Text(l(key))
        Spacer()
        Label("Pro", systemImage: "lock.fill").foregroundStyle(accent)
      }
      .frame(minHeight: 44).contentShape(Rectangle())
    }
  }
}
