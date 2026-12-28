import ImageIO
import SwiftUI

extension Color {
  init(_ hex: Int) {
    self.init(
      red: Double(hex >> 16) / 255, green: Double((hex >> 8) & 255) / 255,
      blue: Double(hex & 255) / 255)
  }
  static let coral = Color(0xE85D3F), emerald = Color(0x1E9E63), amber = Color(0xE09F1F)
  static let ink = Color(0x1F242D)
}
let glows = [0xffe7bd, 0xffe0ce, 0xffdac8, 0xffdadb, 0xe2defc, 0xeddcff, 0xd6edfe, 0xffeac2, 0xd4f1f8,
             0xffeec9, 0xbdf6ef, 0xffefb5, 0xc7edff, 0xffdbca, 0xffdadc, 0xd8e0ff, 0xecd6ff, 0xbcedfa]

func rounded(_ size: CGFloat, _ weight: Font.Weight = .heavy) -> Font {
  .system(size: size, weight: weight, design: .rounded)
}
extension View {
  func surface(_ radius: CGFloat = 22) -> some View {
    background(
      Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: radius)
    )
    .shadow(color: Color.ink.opacity(0.08), radius: 9, y: 4)
  }
}
struct Badge: View {
  static let images: [String: CGImage] = {
    let names = [
      "animals", "food", "sports", "awkward", "movies", "music", "travel", "feelings", "space", "star",
      "masks", "linen", "history", "professions", "inventions", "nature", "festivals", "kitchen",
      "school", "fantasy", "impressions",
    ]
    return Dictionary(
      uniqueKeysWithValues: names.compactMap { name -> (String, CGImage)? in
        guard let path = Bundle.main.url(forResource: name, withExtension: "png"),
          let source = CGImageSourceCreateWithURL(path as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
        else { return nil }
        return (name, image)
      })
  }()
  let key: String
  let size: CGFloat
  init(_ key: String, _ size: CGFloat) {
    self.key = key
    self.size = size
  }
  var body: some View {
    if let image = Self.images[key] {
      Image(decorative: image, scale: 1).resizable().scaledToFit().frame(width: size, height: size)
        .shadow(color: Color(0x642c1c).opacity(0.19), radius: size * 0.06, y: size * 0.045)
    }
  }
}
struct Confetti: View {
  var body: some View {
    Canvas { ctx, size in
      for i in 0..<18 {
        let a = Double(i % 9) * .pi / 8
        var layer = ctx
        layer.translateBy(
          x: size.width / 2 + (i < 9 ? 1 : -1) * (59 + 43 * sin(a)),
          y: size.height / 2 + 39 * cos(a))
        layer.rotate(by: .radians(Double(i) * 1.15))
        layer.fill(
          Path(roundedRect: CGRect(x: -2, y: -4, width: 4, height: 8), cornerRadius: 2),
          with: .color([Color.coral, .amber, .emerald, Color(0x8291e2)][i % 4]))
      }
    }
  }
}
struct ResultCard: View {
  let score: Score
  let lang: String
  let hide: Bool
  var body: some View {
    ZStack {
      LinearGradient(
        colors: [Color(0xffe2ac), Color(0xfff5df)], startPoint: .top, endPoint: .bottom)
      Canvas { context, _ in
        context.translateBy(x: 180, y: 156)
        for _ in 0..<24 {
          context.rotate(by: .degrees(15))
          var path = Path()
          path.move(to: .zero)
          path.addLine(to: CGPoint(x: -20, y: -350))
          path.addLine(to: CGPoint(x: 20, y: -350))
          context.fill(path, with: .color(.white.opacity(0.24)))
        }
      }
      VStack(spacing: 0) {
        Text("Pass & Mime").font(rounded(23, .black)).frame(height: 60)
        ZStack {
          Confetti().scaleEffect(1.25)
          Badge(score.deck, 188)
          Badge("star", 49).offset(x: -107, y: 57)
          Badge("star", 49).offset(x: 108, y: 0)
        }.frame(height: 184)
        VStack(spacing: 3) {
          Text(hide || score.name.isEmpty ? tr("complete", lang) : score.name).foregroundStyle(
            Color(0xb23820))
          Text("\(score.good) / \(score.good+score.passed)").font(rounded(58, .black)).environment(
            \.layoutDirection, .leftToRight)
          HStack {
            Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.emerald)
            Text("\(score.good) " + tr("correct", lang))
            Image(systemName: "minus.circle.fill").foregroundStyle(Color.amber)
            Text("\(score.passed) " + tr("passed", lang))
          }.font(rounded(15, .bold))
        }.padding(.horizontal, 12).frame(width: 320, height: 148).background(
          .white, in: RoundedRectangle(cornerRadius: 27))
        Text(
          (score.title.isEmpty ? tr(score.deck, lang) : score.title) + "  ·  " + score.mode(lang)
            + (score.taboo == true ? "  ·  " + tr("taboo", lang) : "")
        )
        .font(rounded(16)).frame(height: 58)
      }.padding(.horizontal, 18)
    }.frame(width: 360, height: 450).clipped().font(rounded(18)).lineLimit(1).minimumScaleFactor(
      0.4
    )
    .foregroundStyle(Color.ink).environment(
      \.layoutDirection, lang == "ar" ? .rightToLeft : .leftToRight)
  }
  @MainActor func render() -> UIImage? {
    let renderer = ImageRenderer(content: self)
    renderer.scale = 3
    return renderer.uiImage
  }
}
struct ShareSheet: UIViewControllerRepresentable {
  let image: UIImage
  func makeUIViewController(context: Context) -> UIActivityViewController {
    UIActivityViewController(activityItems: [image], applicationActivities: nil)
  }
  func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
