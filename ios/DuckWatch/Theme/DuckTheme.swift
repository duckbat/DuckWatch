import SwiftUI

enum DuckTheme {
    static let ink = Color(red: 31 / 255, green: 30 / 255, blue: 27 / 255)
    static let ink2 = Color(red: 87 / 255, green: 85 / 255, blue: 79 / 255)
    static let muted = Color(red: 143 / 255, green: 140 / 255, blue: 133 / 255)
    static let line = Color(red: 232 / 255, green: 230 / 255, blue: 225 / 255)
    static let page = Color(red: 253 / 255, green: 252 / 255, blue: 249 / 255)
    static let surface = Color(red: 255 / 255, green: 252 / 255, blue: 241 / 255)
    static let paper = Color(red: 244 / 255, green: 243 / 255, blue: 239 / 255)
    static let card = Color.white
    static let accent = Color(red: 255 / 255, green: 201 / 255, blue: 40 / 255)
    static let accentText = Color(red: 138 / 255, green: 98 / 255, blue: 0 / 255)
    static let live = Color(red: 47 / 255, green: 125 / 255, blue: 87 / 255)
    static let danger = Color(red: 176 / 255, green: 71 / 255, blue: 47 / 255)
    static let cardRadius: CGFloat = 25
    static let duckGrey = Color(red: 186 / 255, green: 182 / 255, blue: 177 / 255)

    static let currencies = [
        "EUR", "USD", "GBP", "CHF", "NOK", "SEK", "DKK", "PLN", "CAD", "AUD",
        "JPY", "CNY", "HKD", "SGD", "KRW", "TWD", "INR", "AED", "THB", "MYR",
        "IDR", "VND", "PHP",
    ]

    static let popularSearches = [
        "Rolex Submariner",
        "Omega Speedmaster",
        "Tudor Black Bay",
        "Rolex Datejust 36",
        "Cartier Santos",
        "Seiko Prospex",
    ]

    static func sans(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
        .custom(face(weight), size: size)
    }

    static func boldItalic(_ size: CGFloat) -> Font {
        .custom("Inter-BoldItalic", size: size)
    }

    static func heading(_ size: CGFloat) -> Font {
        .custom("Inter-SemiBold", size: size)
    }

    static func title(_ size: CGFloat) -> Font {
        .custom("Inter-Bold", size: size)
    }

    private static func face(_ weight: Font.Weight) -> String {
        switch weight {
        case .bold, .heavy, .black: return "Inter-Bold"
        case .semibold: return "Inter-SemiBold"
        case .medium: return "Inter-Medium"
        case .light, .thin, .ultraLight: return "Inter-Light"
        default: return "Inter-Regular"
        }
    }
}

extension View {
    /// Frosted material for floating chrome. iOS 26 tab bars already use liquid glass.
    @ViewBuilder
    func duckGlass(cornerRadius: CGFloat = 22) -> some View {
        if #available(iOS 26, *) {
            glassEffect(.regular, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
        } else {
            background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
        }
    }

    @ViewBuilder
    func duckGlassCircle() -> some View {
        if #available(iOS 26, *) {
            glassEffect(.regular.interactive(), in: Circle())
        } else {
            background(.ultraThinMaterial, in: Circle())
                .overlay(Circle().stroke(Color.white.opacity(0.7), lineWidth: 0.5))
                .shadow(color: Color.black.opacity(0.08), radius: 8, y: 2)
        }
    }

    @ViewBuilder
    func duckGlassCapsule() -> some View {
        if #available(iOS 26, *) {
            glassEffect(.regular.interactive(), in: Capsule())
        } else {
            background(.ultraThinMaterial, in: Capsule())
                .overlay(Capsule().stroke(Color.white.opacity(0.7), lineWidth: 0.5))
                .shadow(color: Color.black.opacity(0.08), radius: 8, y: 2)
        }
    }

    /// A thick card lying on the page, like the website's `paper`.
    func duckPaper() -> some View {
        background { DuckPaper() }
    }

    func duckCard(cornerRadius: CGFloat = DuckTheme.cardRadius) -> some View {
        background(DuckTheme.card, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
            .shadow(color: Color.black.opacity(0.06), radius: 18, y: 6)
    }

    func duckHeading(_ size: CGFloat, tracking: CGFloat) -> some View {
        font(DuckTheme.heading(size)).tracking(tracking).foregroundStyle(DuckTheme.ink)
    }

    func duckPageTitle(_ size: CGFloat = 34) -> some View {
        font(DuckTheme.title(size)).tracking(-0.8).foregroundStyle(DuckTheme.ink)
    }

    func duckPageScreen() -> some View {
        background(DuckTheme.page.ignoresSafeArea())
    }

    @ViewBuilder
    func duckHideScrollEdge() -> some View {
        if #available(iOS 26, *) {
            scrollEdgeEffectHidden()
        } else {
            self
        }
    }
}

/// The page colour behind a list row that can be tapped. It darkens while the row is held.
struct DuckRowBackground: View {
    var body: some View {
        DuckTheme.page.overlay(DuckRowPressTint())
    }
}

/// A row background of our own replaces the system's, and the pressed look goes with it.
/// SwiftUI does not tell a background that its row is held, so this asks the cell it sits in.
struct DuckRowPressTint: UIViewRepresentable {
    func makeUIView(context: Context) -> TintView { TintView() }
    func updateUIView(_ view: TintView, context: Context) {}

    final class TintView: UIView {
        private static let pressed = UIColor(DuckTheme.ink).withAlphaComponent(0.08)
        private var held = false

        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
        }

        @available(*, unavailable)
        required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            setHeld(false)
            guard window != nil else { return }
            var parent = superview
            while let view = parent, !(view is UICollectionViewCell) { parent = view.superview }
            guard let cell = parent as? UICollectionViewCell else { return }
            cell.configurationUpdateHandler = { [weak self] _, state in
                self?.setHeld(state.isHighlighted)
            }
        }

        private func setHeld(_ value: Bool) {
            guard value != held else { return }
            held = value
            if value {
                backgroundColor = Self.pressed
            } else {
                UIView.animate(withDuration: 0.25, delay: 0, options: .allowUserInteraction) {
                    self.backgroundColor = .clear
                }
            }
        }
    }
}

private struct DuckPaper: View {
    var body: some View {
        Rectangle()
            .fill(DuckTheme.paper)
            .overlay(alignment: .top) {
                Color.white.frame(height: 1)
            }
            .background(alignment: .bottom) {
                Color(red: 211 / 255, green: 208 / 255, blue: 200 / 255)
                    .frame(height: 1)
                    .offset(y: 1)
            }
            .background {
                Image(uiImage: PaperShadow.image)
                    .resizable(capInsets: PaperShadow.caps, resizingMode: .stretch)
                    .padding(-PaperShadow.margin)
            }
            .allowsHitTesting(false)
    }
}

/// The website's `0 5px 9px -3px rgb(60 44 20 / 0.3)`, drawn once and stretched under every card, so scrolling never blurs.
private enum PaperShadow {
    static let margin: CGFloat = 16
    /// How far into the card its corners still change the shadow.
    private static let corner: CGFloat = 22
    static let caps = EdgeInsets(
        top: margin + corner,
        leading: margin + corner,
        bottom: margin + corner,
        trailing: margin + corner
    )

    static let image: UIImage = {
        let scale = 3
        let card = 2 * Double(corner) + 1
        let side = Int(card + 2 * Double(margin)) * scale
        let sigma = 4.5
        let spread = -3.0
        let drop = 5.0
        // A blurred rectangle is the product of its two blurred sides.
        func blurred(_ pixel: Int, offset: Double) -> Double {
            let point = (Double(pixel) + 0.5) / Double(scale) - Double(margin) - offset
            let spreadOut = sigma * 2.0.squareRoot()
            return (erf((point + spread) / spreadOut) - erf((point - card - spread) / spreadOut)) / 2
        }
        let across = (0..<side).map { blurred($0, offset: 0) }
        let down = (0..<side).map { blurred($0, offset: drop) }
        var pixels = [UInt8]()
        pixels.reserveCapacity(side * side * 4)
        for y in down {
            for x in across {
                let alpha = max(0, 0.3 * x * y)
                for channel in [60.0, 44.0, 20.0, 255.0] {
                    pixels.append(UInt8((channel * alpha).rounded()))
                }
            }
        }
        guard
            let provider = CGDataProvider(data: Data(pixels) as CFData),
            let space = CGColorSpace(name: CGColorSpace.sRGB),
            let image = CGImage(
                width: side,
                height: side,
                bitsPerComponent: 8,
                bitsPerPixel: 32,
                bytesPerRow: side * 4,
                space: space,
                bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
                provider: provider,
                decode: nil,
                shouldInterpolate: true,
                intent: .defaultIntent
            )
        else { return UIImage() }
        return UIImage(cgImage: image, scale: CGFloat(scale), orientation: .up)
    }()
}

struct DuckStatusView: View {
    enum Kind {
        case love
        case offline
    }

    var kind: Kind
    var title: String
    var retry: (() -> Void)?

    private let duckWidth: CGFloat = 148
    private let duckHeight: CGFloat = 136
    private let markSize: CGFloat = 28

    var body: some View {
        VStack(spacing: 14) {
            duckMark
            .padding(.top, 8)
            Text(title)
                .font(DuckTheme.sans(17, weight: .semibold))
                .foregroundStyle(DuckTheme.ink)
                .multilineTextAlignment(.center)
            if let retry {
                DuckGlassTextButton(title: "Try again", action: retry)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(.horizontal, 28)
    }

    /// Head peak on DuckSad.png is right of centre. Sit the mark on that point, 4pt above the head.
    private var duckMark: some View {
        let headX = duckWidth * (365.5 / 624)
        let headY = duckHeight * (3 / 577)
        let clearance: CGFloat = 4
        return ZStack(alignment: .topLeading) {
            Image(kind == .love ? "DuckLove" : "DuckSad")
                .resizable()
                .scaledToFit()
                .frame(width: duckWidth, height: duckHeight)
            if kind == .offline {
                Image(systemName: "wifi.slash")
                    .font(.system(size: markSize, weight: .semibold))
                    .foregroundStyle(
                        DuckTheme.duckGrey.shadow(.inner(color: .black.opacity(0.55), radius: 1.1, y: 1))
                    )
                    .frame(width: markSize, height: markSize)
                    .position(x: headX, y: headY - clearance - markSize / 2)
                    .accessibilityHidden(true)
            }
        }
        .frame(width: duckWidth, height: duckHeight)
        .padding(.top, kind == .offline ? markSize : 0)
    }
}

func money(_ value: Double?, currency: String) -> String {
    guard let value else { return "—" }
    let formatter = NumberFormatter()
    formatter.numberStyle = .currency
    formatter.currencyCode = currency
    formatter.maximumFractionDigits = 0
    return formatter.string(from: NSNumber(value: value)) ?? "—"
}
