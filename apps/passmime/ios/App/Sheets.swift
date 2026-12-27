import StoreKit
import SwiftUI
import UniformTypeIdentifiers

extension Hub {
  func replay() {
    practice = Practice()
    go(.tutorial)
  }
  func dismissGuide() {
    completed = true
    go(.home)
  }
  var tutorial: some View {
    ZStack {
      Color.black.opacity(0.66).ignoresSafeArea()
      ScrollView {
        VStack(spacing: 16) {
          HStack {
            Text("\(practice.step) / 3").font(rounded(20))
            Spacer()
            Button(l("skip")) { dismissGuide() }.frame(minHeight: 44).accessibilityIdentifier(
              "skip")
          }.foregroundStyle(.white).environment(\.layoutDirection, .leftToRight)
          Image(systemName: "arrow.down.circle.fill").font(.largeTitle).foregroundStyle(Color.amber)
            .offset(y: animate && pulse ? 5 : -3).onAppear {
              guard animate else { return }
              withAnimation(.easeInOut(duration: 0.62).repeatForever()) { pulse = true }
            }
          VStack(spacing: 16) {
            if practice.step == 1 {
              Text(l("pick")).font(rounded(20)).multilineTextAlignment(.center)
              Button {
                practice.pick()
              } label: {
                VStack {
                  Badge("animals", 124)
                  Text(l("animals")).font(rounded(20))
                }
                .frame(maxWidth: .infinity).padding().background(
                  Color.amber.opacity(0.14), in: RoundedRectangle(cornerRadius: 20))
              }.accessibilityIdentifier("pick")
              Label(
                l("second") + " · " + (lang == "en" ? "العربية" : "English"), systemImage: "globe")
            } else if practice.step == 2 {
              Text(l(practice.got ? "left" : "right")).font(rounded(19)).multilineTextAlignment(
                .center)
              ZStack {
                clue(
                  Self.decks[0].cards(lang, lang == "en" ? "ar" : "en", simple: false)[
                    practice.got ? 1 : 0])
                zones
              }.frame(height: 210)
            } else {
              Text(l("complete")).font(rounded(22))
              if let image = ResultCard(score: Score(good: 1, passed: 1), lang: lang, hide: true)
                .render()
              {
                Image(uiImage: image).resizable().scaledToFit().frame(maxHeight: 350)
              }
              cta(l("finish"), "checkmark") { dismissGuide() }.accessibilityIdentifier("done")
            }
          }.padding().surface().overlay(
            RoundedRectangle(cornerRadius: 22).stroke(Color.amber, lineWidth: 3))
        }.padding(20)
      }
    }
  }
  var help: some View {
    ScrollView {
      VStack(spacing: 22) {
        heading(l("help"))
        Badge("masks", 160)
        ForEach(["pick", "right", "left"], id: \.self) { key in
          Label(
            l(key),
            systemImage: key == "pick"
              ? "rectangle.landscape.rotate"
              : key == "right" ? "checkmark.circle.fill" : "minus.circle.fill"
          )
          .padding().frame(maxWidth: .infinity, alignment: .leading).surface()
        }
        cta(l("replay"), "arrow.clockwise") { replay() }.accessibilityIdentifier("replay")
      }.padding(.horizontal, 18)
    }
  }
  var restore: some View {
    Button {
      Task { await shop.restore() }
    } label: {
      Label(l("restore"), systemImage: "arrow.clockwise").foregroundStyle(accent).frame(
        minHeight: 48)
    }.disabled(shop.busy)
  }
  var reviewLink: URL {
    if let id = Bundle.main.object(forInfoDictionaryKey: "StoreItemID") as? String, Int64(id) != nil
    {
      return URL(string: "https://apps.apple.com/app/id" + id + "?action=write-review")!
    }
    return URL(
      string: "https://apps.apple.com/us/search?term=Pass%20%26%20Mime%20Family%20Charades")!
  }
  var settings: some View {
    ScrollView {
      VStack(spacing: 18) {
        heading(l("settings"))
        VStack {
          menu("language", $lang)
          Divider()
          Link(destination: URL(string: "https://bigpump.cc/privacy/")!) {
            HStack {
              Image(systemName: "hand.raised.fill").foregroundStyle(Color.emerald)
              VStack(alignment: .leading) {
                Text(l("privacy"))
                Text(verbatim: "https://bigpump.cc/privacy/").font(.footnote)
              }
              Spacer()
              Image(systemName: "arrow.up.right")
            }.frame(minHeight: 48)
          }
        }.padding().surface()
        VStack(spacing: 14) {
          Toggle(isOn: $partyMusic) { Label(l("party_music"), systemImage: "music.note") }
          Toggle(isOn: $reduceMotion) { Label(l("reduce_motion"), systemImage: "figure.stand") }
          Toggle(isOn: $sound) { Label(l("sound"), systemImage: "speaker.wave.2.fill") }
          Divider()
          Toggle(isOn: $haptics) { Label(l("haptics"), systemImage: "waveform") }
          Divider()
          HStack {
            Label(l("tilt"), systemImage: "iphone.radiowaves.left.and.right")
            Spacer()
            Text(l(["low", "medium", "high"][Int(sensitivity)])).foregroundStyle(.secondary)
          }
          Slider(value: $sensitivity, in: 0...2, step: 1)
          HStack {
            Text(l("low"))
            Spacer()
            Text(l("high"))
          }.font(.caption)
        }.padding().surface()
        VStack(alignment: .leading) {
          Button {
            replay()
          } label: {
            Label(l("replay"), systemImage: "questionmark.circle.fill").frame(minHeight: 44)
          }
          Divider()
          Link(destination: reviewLink) {
            Label(l("rate"), systemImage: "star.fill").frame(minHeight: 44)
          }
        }.padding(.horizontal).padding(.vertical, 6).surface()
        restore.frame(maxWidth: .infinity).surface()
        if !shop.access.message.isEmpty { Text(l(shop.access.message)) }
        Text("Pass & Mime").foregroundStyle(.secondary)
      }.padding(.horizontal, 18)
    }
  }
  var paywall: some View {
    ScrollView {
      VStack(spacing: 14) {
        heading("")
        Badge("masks", 178)
        VStack(spacing: 0) {
          Text(l("once"))
          Text(l("forever"))
          Text(l("ads")).foregroundStyle(Color.coral)
        }.font(rounded(33, .black)).multilineTextAlignment(.center)
        VStack(alignment: .leading) {
          ForEach(0..<4, id: \.self) { i in
            HStack {
              Image(
                systemName: ["square.grid.2x2.fill", "plus.circle.fill", "globe", "person.2.fill"][
                  i]
              )
              .foregroundStyle([Color.coral, .purple, .blue, .emerald][i]).frame(width: 36)
              Text(l(["catalog", "unlimited", "dual", "teams"][i]))
            }.frame(minHeight: 41)
          }
        }.padding().frame(maxWidth: .infinity, alignment: .leading).surface()
        Text(l("payment")).foregroundStyle(.secondary)
        if shop.busy {
          ProgressView()
        } else if pro {
          Text(l("owned"))
        } else if shop.access.message == "error" || shop.access.price == nil {
          Text(l("error"))
          cta(l("retry"), "arrow.clockwise") { Task { await shop.load() } }
        } else if let price = shop.access.price {
          cta(l("buy") + " — " + price, "") { Task { await shop.buy() } }
        }
        if ["none", "pending"].contains(shop.access.message) { Text(l(shop.access.message)) }
        restore
      }.padding(.horizontal, 18)
    }.task { if shop.access.price == nil { await shop.load() } }
  }
  var editor: some View {
    ScrollView {
      VStack(spacing: 16) {
        heading(l("custom"))
        ForEach(decks, id: \.name) { d in
          Button {
            custom = d
            go(.options)
          } label: {
            HStack {
              Text(d.name)
              Spacer()
              Text("\(d.words.count)")
              Image(systemName: "play.fill")
            }
            .padding().surface()
          }
        }
        TextField(l("name"), text: $draft).textFieldStyle(.roundedBorder)
        TextField(l("words"), text: $words, axis: .vertical).lineLimit(5...12).textFieldStyle(
          .roundedBorder)
        cta(l("save"), "plus") {
          guard pro else {
            go(.wall)
            return
          }
          do {
            decks = try store.save(
              decks + [CustomDeck(name: draft, words: words.components(separatedBy: .newlines))])
            draft = ""
            words = ""
          } catch { invalid = true }
        }
        HStack {
          Button(l("backup")) {
            do {
              backup = BackupDocument(try store.export(decks))
              exporting = true
            } catch { invalid = true }
          }
          Spacer()
          Button(l("load")) { importing = true }
        }.padding().surface()
      }.padding()
    }
    .fileExporter(
      isPresented: $exporting, document: backup, contentType: .json, defaultFilename: "PassMime"
    ) {
      if case .failure = $0 { invalid = true }
    }
    .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
      do {
        let url = try result.get()
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        decks = try store.restore(Data(contentsOf: url))
      } catch { invalid = true }
    }
  }
}
