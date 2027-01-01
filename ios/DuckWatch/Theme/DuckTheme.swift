import SwiftUI

enum DuckTheme {
    static let ink = Color(red: 31 / 255, green: 30 / 255, blue: 27 / 255)
    static let ink2 = Color(red: 87 / 255, green: 85 / 255, blue: 79 / 255)
    static let muted = Color(red: 143 / 255, green: 140 / 255, blue: 133 / 255)
    static let line = Color(red: 232 / 255, green: 230 / 255, blue: 225 / 255)
    static let page = Color(red: 253 / 255, green: 252 / 255, blue: 249 / 255)
    static let surface = Color(red: 255 / 255, green: 252 / 255, blue: 241 / 255)
    static let paper = Color(red: 244 / 255, green: 243 / 255, blue: 239 / 255)
    static let accent = Color(red: 255 / 255, green: 201 / 255, blue: 40 / 255)
    static let accentText = Color(red: 138 / 255, green: 98 / 255, blue: 0 / 255)
    static let live = Color(red: 47 / 255, green: 125 / 255, blue: 87 / 255)
    static let danger = Color(red: 176 / 255, green: 71 / 255, blue: 47 / 255)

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

    static func heading(_ size: CGFloat) -> Font {
        .custom("Inter-SemiBold", size: size)
    }

    private static func face(_ weight: Font.Weight) -> String {
        switch weight {
        case .bold, .heavy, .black: return "Inter-Bold"
        case .semibold: return "Inter-SemiBold"
        case .medium: return "Inter-Medium"
        default: return "Inter-Regular"
        }
    }
}

extension View {
    /// Frosted material for floating chrome. iOS 26 tab bars already use liquid glass.
    func duckGlass(cornerRadius: CGFloat = 22) -> some View {
        background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
    }

    func duckSearchGlass() -> some View {
        background(.white.opacity(0.45), in: Capsule())
            .overlay(Capsule().stroke(.white.opacity(0.7), lineWidth: 1))
            .shadow(color: DuckTheme.ink.opacity(0.28), radius: 14, y: 10)
            .background(.ultraThinMaterial, in: Capsule())
    }

    func duckPaper(cornerRadius: CGFloat = 4) -> some View {
        background(DuckTheme.paper, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
            .shadow(color: Color(red: 60 / 255, green: 44 / 255, blue: 20 / 255).opacity(0.3), radius: 4.5, y: 5)
    }

    func duckHeading(_ size: CGFloat, tracking: CGFloat) -> some View {
        font(DuckTheme.heading(size)).tracking(tracking).foregroundStyle(DuckTheme.ink)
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

struct DuckStatusView: View {
    enum Kind {
        case love
        case offline
    }

    var kind: Kind
    var title: String
    var detail: String?

    var body: some View {
        VStack(spacing: 14) {
            ZStack(alignment: .top) {
                Image(kind == .love ? "DuckLove" : "DuckSad")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 148, height: 136)
                if kind == .offline {
                    Image(systemName: "wifi.slash")
                        .font(.system(size: 26, weight: .semibold))
                        .foregroundStyle(DuckTheme.ink)
                        .offset(y: -10)
                }
            }
            .padding(.top, 8)
            Text(title)
                .font(DuckTheme.sans(17, weight: .semibold))
                .foregroundStyle(DuckTheme.ink)
                .multilineTextAlignment(.center)
            if let detail, !detail.isEmpty {
                Text(detail)
                    .font(DuckTheme.sans(14))
                    .foregroundStyle(DuckTheme.ink2)
                    .multilineTextAlignment(.center)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(.horizontal, 28)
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
