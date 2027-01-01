import SwiftUI

struct WaveShape: Shape {
    var shift: CGFloat = 0

    func path(in rect: CGRect) -> Path {
        var path = Path()
        let width = rect.width
        path.move(to: CGPoint(x: 0, y: waveAt(0, width: width)))
        var x: CGFloat = 0
        while x <= width {
            path.addLine(to: CGPoint(x: x, y: waveAt(x, width: width)))
            x += 2
        }
        path.addLine(to: CGPoint(x: width, y: rect.height))
        path.addLine(to: CGPoint(x: 0, y: rect.height))
        path.closeSubpath()
        return path
    }

    private func waveAt(_ x: CGFloat, width: CGFloat) -> CGFloat {
        let waveWidth: CGFloat = 720
        let curves: [[CGFloat]] = [
            [20, 4, 4, 20],
            [20, 36, 37, 24],
            [24, 11, 3, 13],
            [13, 23, 36, 20],
        ]
        let shifted = x - shift
        let inWave = ((shifted - (width - waveWidth) / 2).truncatingRemainder(dividingBy: waveWidth) + waveWidth)
            .truncatingRemainder(dividingBy: waveWidth)
        let curve = curves[min(3, Int(inWave / 180))]
        let t = (inWave.truncatingRemainder(dividingBy: 180)) / 180
        let u = 1 - t
        return curve[0] * u * u * u + 3 * curve[1] * u * u * t + 3 * curve[2] * u * t * t + curve[3] * t * t * t
    }
}

struct SiteFooterView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .trailing, spacing: 28) {
            column("Watches") {
                NavigationLink("Most tracked watches") { PopularListView() }
                NavigationLink("Brands") { BrandListView(brands: app.brands) }
                NavigationLink("Favourites") { FavoritesView() }
                NavigationLink("Museum") { MuseumView() }
            }
            column("About the prices") {
                NavigationLink("Marketplace sources") { AboutPricesView() }
                NavigationLink("How prices work") { AboutPricesView() }
                NavigationLink("Privacy") { PrivacyView() }
            }
            column("Follow") {
                Button("LinkedIn") { openURL(URL(string: "https://www.linkedin.com/in/dangchan/")!) }
                Button("GitHub") { openURL(URL(string: "https://github.com/duckbat")!) }
            }

            Image("LogoName")
                .resizable()
                .scaledToFit()
                .frame(width: 104)
                .frame(maxWidth: .infinity)
                .padding(.top, 8)

            VStack(alignment: .trailing, spacing: 16) {
                Rectangle().fill(DuckTheme.ink.opacity(0.15)).frame(height: 1)
                NavigationLink {
                    RegionPickerView()
                } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "globe")
                        Text("\(RegionCatalog.names(app.regions)) · \(app.currency)")
                    }
                    .font(DuckTheme.sans(13))
                    .foregroundStyle(DuckTheme.ink)
                }
                Text(legal)
                    .font(DuckTheme.sans(13))
                    .foregroundStyle(DuckTheme.ink)
                    .multilineTextAlignment(.trailing)
                    .lineSpacing(4)
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 88)
        .padding(.bottom, 28)
        .frame(maxWidth: .infinity, alignment: .trailing)
        .background(alignment: .top) {
            ZStack(alignment: .top) {
                footerPaint(rise: 12, shift: 230)
                toys
                footerPaint(rise: 0, shift: 0)
            }
        }
        .padding(.top, 36)
    }

    private var legal: String {
        "Watch catalog: Timepiecepedia (CC0). Prices are observations, not appraisals.\nDuckWatch is independent and not affiliated with any watch brand. Brand names, logos and photos belong to their owners."
    }

    private var toys: some View {
        TimelineView(.animation(minimumInterval: 1 / 30)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            GeometryReader { geo in
                Image("Sailboat")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 62, height: 62)
                    .position(
                        x: boatX(t: t, width: geo.size.width),
                        y: 18 + CGFloat(sin(t * 2.1) * 2.5)
                    )
                Image("Logo")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 62, height: 62)
                    .position(
                        x: duckX(t: t, width: geo.size.width),
                        y: 28 + CGFloat(sin(t * 2.1 + 1) * 2.5)
                    )
            }
        }
        .frame(height: 70)
        .allowsHitTesting(false)
    }

    private func boatX(t: TimeInterval, width: CGFloat) -> CGFloat {
        let travel = (width + 124)
        let raw = (width / 2 - 190) - CGFloat(t * 20)
        return raw.truncatingRemainder(dividingBy: travel) + (raw < -62 ? travel : 0)
    }

    private func duckX(t: TimeInterval, width: CGFloat) -> CGFloat {
        let travel = (width + 124)
        let raw = (width / 2 + 134) + CGFloat(t * 30)
        return raw.truncatingRemainder(dividingBy: travel)
    }

    private func footerPaint(rise: CGFloat, shift: CGFloat) -> some View {
        Image("PaintingFooter")
            .resizable()
            .scaledToFill()
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .clipped()
            .mask(WaveShape(shift: shift))
            .offset(y: -rise)
            .shadow(color: DuckTheme.ink.opacity(0.16), radius: 9, y: -5)
    }

    private func column(_ title: String, @ViewBuilder links: () -> some View) -> some View {
        VStack(alignment: .trailing, spacing: 6) {
            Text(title)
                .font(DuckTheme.sans(21, weight: .bold))
                .foregroundStyle(DuckTheme.ink)
            links()
                .font(DuckTheme.sans(15))
                .foregroundStyle(DuckTheme.ink)
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
    }
}
