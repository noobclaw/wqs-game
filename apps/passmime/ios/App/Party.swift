import SwiftUI

struct BounceCard<Content: View>: View {
  let content: Content
  @State private var settled = false
  var body: some View {
    content.scaleEffect(settled ? 1 : 0.92)
      .background(
        RadialGradient(colors: [Color.emerald.opacity(settled ? 0 : 0.45), .clear],
                       center: .center, startRadius: 10, endRadius: 260))
      .onAppear { withAnimation(.spring(duration: 0.45, bounce: 0.65)) { settled = true } }
  }
}

struct TurnCard<Content: View>: View {
  let old: Content
  let new: Content
  @State private var flipped = false
  var body: some View {
    ZStack {
      old.rotation3DEffect(.degrees(flipped ? -88 : 0), axis: (0, 1, 0))
        .offset(x: flipped ? -170 : 0).opacity(flipped ? 0 : 1)
        .animation(.easeIn(duration: 0.14), value: flipped)
      new.rotation3DEffect(.degrees(flipped ? 0 : 85), axis: (0, 1, 0))
        .opacity(flipped ? 1 : 0)
        .animation(.easeOut(duration: 0.16).delay(0.10), value: flipped)
    }.onAppear { flipped = true }
  }
}

struct Heartbeat: View {
  @State private var faded = false
  var body: some View {
    RoundedRectangle(cornerRadius: 30)
      .strokeBorder(Color(0xff4831), lineWidth: 24)
      .blur(radius: 16).opacity(faded ? 0.04 : 0.59)
      .ignoresSafeArea().allowsHitTesting(false)
      .onAppear { withAnimation(.easeOut(duration: 0.82)) { faded = true } }
  }
}

struct PartyShower: View {
  let stars: Bool
  @State private var start = Date.now
  @State private var done = false
  private var duration: Double { stars ? 2.4 : 0.66 }

  var body: some View {
    TimelineView(.animation(paused: done)) { frame in
      Canvas { context, size in
        let t = max(0, min(1, frame.date.timeIntervalSince(start) / duration))
        let palette: [Color] = [.coral, .emerald, .pink, .amber, .purple, .cyan]
        for i in 0..<54 {
          let a = Double(i) * 2.39996
          let speed = 0.35 + Double(i % 9) * 0.06
          let x = stars ? Double(i * 37 % 101) / 100 + sin(a + 7 * t) * 0.04
            : 0.5 + cos(a) * t * speed
          let y = stars ? (1.4 + speed) * t - Double(i % 7) * 0.13
            : 0.54 + (sin(a) * speed - 0.65) * t + 1.12 * t * t
          var piece = context
          piece.translateBy(x: size.width * x, y: size.height * y)
          piece.rotate(by: .radians(a + t * 9))
          piece.opacity = min(1, (1 - t) * 4)
          if stars {
            var star = Path()
            for j in 0..<10 {
              let theta = Double(j) * .pi / 5
              let radius = (j.isMultiple(of: 2) ? 14.0 : 6.0) * speed
              let point = CGPoint(x: cos(theta) * radius, y: sin(theta) * radius)
              if j == 0 { star.move(to: point) } else { star.addLine(to: point) }
            }
            star.closeSubpath()
            piece.fill(star, with: .color(Color(i % 2 == 0 ? 0xffce47 : 0xffa321)))
          } else {
            let strip = Path(roundedRect: CGRect(x: -3, y: -6, width: 6, height: 12), cornerRadius: 2)
            piece.fill(strip, with: .color(palette[i % palette.count]))
          }
        }
      }
    }.allowsHitTesting(false).accessibilityHidden(true)
      .task {
        try? await Task.sleep(for: .seconds(duration))
        done = true
      }
  }
}
