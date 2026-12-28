import StoreKit
import SwiftUI

private struct CountdownNumber: View {
  let number: Int
  let animate: Bool
  @State private var settled = false

  var body: some View {
    Text("\(number)").font(rounded(100, .black)).foregroundStyle(Color.coral)
      .scaleEffect(animate && !settled ? 0.64 : 1)
      .onAppear {
        if animate {
          withAnimation(.spring(response: 0.34, dampingFraction: 0.52)) { settled = true }
        }
      }
  }
}

extension Hub {
  func start(again: Bool = false) {
    guard shop.access.allows(custom == nil ? deck.id : "custom") else {
      go(.wall)
      return
    }
    if !pro { teamCount = 0 }
    if !again || !pro { board = TeamScoreboard(teamCount) }
    let cards =
      custom?.words.map { Card($0) }
      ?? deck.cards(lang, pro ? second : "", simple: family && simple, taboo: taboo)
    engine = GameEngine(cards, duration: duration, seed: .random(in: 0...UInt32.max))
    flash = nil
    engine.start()
    go(.game)
    if !engine.untimed { play("tick") }
  }
  func monitor() {
    fx.stop()
    fx.party(volume: partyMusicVolume(
      foreground: scene == .active, enabled: partyMusic, inGame: route == .game, phase: engine.phase))
    let training = route == .tutorial && practice.step == 2
    if scene == .active && (training || (route == .game && engine.phase == .active && tilt)) {
      fx.listen(sensitivity) { answer($0) }
    }
  }
  func answer(_ outcome: Outcome) {
    guard scene == .active else { return }
    if route == .tutorial && practice.step == 2 {
      practice.tryMove(outcome)
    } else if route == .game && engine.phase == .active {
      outgoing = engine.current
      engine.answer(outcome)
    } else {
      return
    }
    flash = outcome
    flashID += 1
    let celebrating = route == .game && engine.onStreak
    play(outcome == .passed ? "skip" : (celebrating ? "streak" : "win"))
  }
  func finish() {
    play(engine.highScore ? "fanfare" : "bell")
    let name = board.totals.isEmpty ? player : l("team") + " \(board.turn+1)"
    score = Score(
      deck: art, title: custom?.name ?? "", name: name, good: engine.correctCount,
      passed: engine.passCount, duration: duration, taboo: taboo && custom == nil)
    board.record(score.good)
    rounds += 1
    if score.good > ((try? JSONDecoder().decode(Score.self, from: best))?.good ?? -1) {
      best = (try? JSONEncoder().encode(score)) ?? best
    }
    go(.summary)
    let now = Date.now.timeIntervalSince1970
    if ReviewPromptGate.eligible(
      now: now, installed: installed, rounds: rounds, last: last == 0 ? nil : last)
    {
      last = now
      requestReview()
    }
  }
  func zone(_ correct: Bool) -> some View {
    let tint: Color = correct ? .emerald : .amber
    return Button {
      answer(correct ? .correct : .passed)
    } label: {
      Image(systemName: correct ? "checkmark" : "forward.end.fill").font(rounded(21))
        .foregroundStyle(tint).frame(width: 52, height: 52).background(
          tint.opacity(0.14), in: Circle()
        )
        .padding(.horizontal, 10).frame(
          maxWidth: .infinity, maxHeight: .infinity, alignment: correct ? .trailing : .leading
        )
        .contentShape(Rectangle())
    }.accessibilityLabel(l(correct ? "correct" : "pass")).accessibilityIdentifier(
      correct ? "got" : "pass")
  }
  var zones: some View {
    HStack(spacing: 0) {
      zone(false)
      zone(true)
    }.environment(\.layoutDirection, .leftToRight)
  }
  func streakPill(_ count: Int, medal: Bool = false) -> some View {
    let label = l(medal ? "streak" : "on_fire")
    return HStack(spacing: 4) {
      Text("🔥")
      if medal { Text(label) }
      Text("\(count)").monospacedDigit()
    }.font(rounded(16)).lineLimit(1).minimumScaleFactor(0.65)
      .padding(.horizontal, 10).frame(height: 32)
      .foregroundStyle(Color(0x792200))
      .background(LinearGradient(colors: [Color(0xffdf69), Color(0xff9963)],
                                 startPoint: .topLeading, endPoint: .bottomTrailing), in: Capsule())
      .accessibilityElement(children: .ignore).accessibilityLabel(label + " \(count)")
  }
  var clock: some View {
    Button {
      engine.pause()
    } label: {
      HStack {
        if engine.untimed {
          Image(systemName: "infinity").frame(width: 40, height: 40)
        } else {
          ZStack {
            Circle().stroke(Color.amber.opacity(0.18), lineWidth: 4)
            Circle().trim(from: 0, to: CGFloat(engine.remaining) / CGFloat(duration))
              .stroke(Color.coral, style: StrokeStyle(lineWidth: 4, lineCap: .round)).rotationEffect(
                .degrees(-90))
            Text(String(format: "%d:%02d", engine.remaining / 60, engine.remaining % 60)).font(
              rounded(13))
          }.frame(width: 40, height: 40)
        }
        Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.emerald)
        Text("\(engine.correctCount)").font(rounded(21))
        if engine.onStreak { streakPill(engine.currentStreak) }
      }.padding(.vertical, 6).padding(.horizontal, 10).surface(26)
    }.accessibilityIdentifier("pause")
  }
  func clue(_ card: Card) -> some View {
    let rtl = lang == "ar"
    return VStack(spacing: 5) {
      Text(card.word).font(rounded(76, .black)).lineLimit(2).minimumScaleFactor(0.18)
        .frame(maxWidth: .infinity, alignment: rtl ? .leading : .center)
      if !card.subtitle.isEmpty {
        Text(card.subtitle).font(rounded(32, .semibold)).lineLimit(2).minimumScaleFactor(0.35)
          .foregroundStyle(.secondary)
      }
      if card.taboo.count == 2 {
        HStack(spacing: 10) {
          ForEach(card.taboo, id: \.self) { word in
            Text(l("forbidden") + " · " + word).font(rounded(21))
              .lineLimit(2).minimumScaleFactor(0.5)
              .frame(maxWidth: .infinity, minHeight: 32, alignment: rtl ? .leading : .center)
              .padding(.horizontal, 12).padding(.vertical, 4).foregroundStyle(.white)
              .background(Color(0xbd263e), in: RoundedRectangle(cornerRadius: 14))
          }
        }.layoutPriority(1).accessibilityElement(children: .combine).accessibilityIdentifier("forbidden")
      }
    }.multilineTextAlignment(rtl ? .leading : .center).padding(.horizontal, 72)
  }
  var endButton: some View {
    Button(l("end_round")) { engine.endFreePlay() }
      .padding(.horizontal, 16).frame(minHeight: 44).surface(22).accessibilityIdentifier("end-round")
  }
  var game: some View {
    ZStack {
      switch engine.phase {
      case .countdown(let n):
        VStack {
          if !board.totals.isEmpty { Text(l("team") + " \(board.turn+1)") }
          CountdownNumber(number: n, animate: animate).id(n)
        }
      case .active:
        if animate && engine.lastTen { Heartbeat().id(engine.remaining) }
        VStack(spacing: 5) {
          HStack {
            clock
            if engine.untimed { endButton }
          }.padding(.top, 8)
          ZStack {
            if let current = engine.current {
              ZStack {
                if animate && flash == .passed, let outgoing {
                  TurnCard(old: clue(outgoing), new: clue(current)).id(flashID)
                } else if animate && flash == .correct {
                  BounceCard(content: clue(current)).id(flashID)
                } else {
                  clue(current)
                }
              }.allowsHitTesting(false)
            }
            zones
          }.clipped()
        }
        if animate && flash == .correct { PartyShower(stars: false).id(flashID) }
      case .paused:
        VStack(spacing: 22) {
          Text(l("paused")).font(rounded(32))
          cta(l("resume")) { engine.resume() }.accessibilityIdentifier("resume")
          if engine.untimed { endButton }
          Button(l("home")) { go(.home) }
        }.frame(maxWidth: 330)
      default: EmptyView()
      }
    }.frame(maxWidth: .infinity, maxHeight: .infinity).persistentSystemOverlays(.hidden)
      .task(id: engine.phase == .paused) {
        guard !engine.untimed, engine.phase != .paused else { return }
        var deadline = ContinuousClock.now
        while !Task.isCancelled && route == .game {
          deadline += .seconds(1)
          do { try await Task.sleep(until: deadline, clock: .continuous) } catch { return }
          guard scene == .active else {
            engine.pause()
            return
          }
          engine.tick()
          if case .countdown = engine.phase { play("tick") }
          if engine.lastTen { play("tick") }
        }
      }
  }
  var summary: some View {
    VStack(spacing: 10) {
      heading(l("complete"))
      if engine.bestStreak >= 3 {
        streakPill(engine.bestStreak, medal: true).accessibilityIdentifier("best-streak")
      }
      ZStack {
        Confetti()
        Badge("star", 99)
      }.frame(height: 90)
      HStack {
        Label("\(score.good) " + l("correct"), systemImage: "checkmark.circle.fill")
          .foregroundStyle(Color.emerald)
        Text("·")
        Label("\(score.passed) " + l("passed"), systemImage: "minus.circle.fill").foregroundStyle(
          Color.amber)
      }.font(rounded(19)).lineLimit(1).minimumScaleFactor(0.55).padding(12).surface(24)
      if !board.totals.isEmpty {
        HStack {
          ForEach(board.totals.indices, id: \.self) { i in
            Text(l("team") + " \(i+1) · \(board.totals[i])").foregroundStyle(
              i == board.turn ? accent : .primary)
          }
        }.font(rounded(14)).lineLimit(1).minimumScaleFactor(0.5)
      }
      HStack {
        Text(custom?.name ?? l(deck.id))
        Spacer()
        if score.taboo == true { Text(l("taboo")).padding(7).background(Color.red.opacity(0.15), in: Capsule()) }
        Text(score.mode(lang)).padding(7).background(Color.amber.opacity(0.18), in: Capsule())
      }.font(rounded(14)).lineLimit(2).minimumScaleFactor(0.6)
      ScrollView {
        LazyVStack {
          ForEach(engine.results.indices, id: \.self) { i in
            let row = engine.results[i]
            HStack {
              Image(
                systemName: row.outcome == .correct ? "checkmark.circle.fill" : "minus.circle.fill"
              )
              .foregroundStyle(row.outcome == .correct ? Color.emerald : Color.amber)
              Text(row.word)
              Spacer()
              Text(row.card.subtitle).foregroundStyle(.secondary)
            }.frame(minHeight: 23)
            Divider()
          }
        }.padding()
      }.surface()
      cta(l("again"), "arrow.clockwise") { start(again: true) }.accessibilityIdentifier("again")
      Button {
        preview = score
        previous = .summary
        go(.preview)
      } label: {
        Label(l("share"), systemImage: "square.and.arrow.up").foregroundStyle(accent).frame(
          minHeight: 44)
      }
    }.padding(.horizontal, 18)
      .overlay { if animate && engine.highScore { PartyShower(stars: true) } }
  }
  var sharingView: some View {
    let card = ResultCard(score: preview, lang: lang, hide: hide)
    return VStack {
      heading(l("preview"), previous)
      GeometryReader { g in
        if let image = card.render() {
          Image(uiImage: image).resizable().scaledToFit().frame(
            width: g.size.width, height: g.size.height)
        }
      }
      Text("1080 × 1350 px").font(rounded(13)).foregroundStyle(.secondary)
      Toggle(l("hide"), isOn: $hide).padding().surface().padding(.vertical)
      cta(l("share"), "square.and.arrow.up") {
        picture = card.render()
        sharing = picture != nil
      }
    }.padding(.horizontal, 18).padding(.bottom)
  }
}
