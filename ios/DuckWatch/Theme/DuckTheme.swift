import SwiftUI

enum DuckTheme {
    static let ink = Color(red: 0.122, green: 0.118, blue: 0.106)
    static let ink2 = Color(red: 0.341, green: 0.333, blue: 0.310)
    static let muted = Color(red: 0.561, green: 0.549, blue: 0.522)
    static let line = Color(red: 0.910, green: 0.902, blue: 0.882)
    static let page = Color(red: 0.992, green: 0.988, blue: 0.976)
    static let surface = Color(red: 1.000, green: 0.988, blue: 0.945)
    static let accent = Color(red: 1.000, green: 0.788, blue: 0.157)
    static let accentText = Color(red: 0.541, green: 0.384, blue: 0.000)
    static let live = Color(red: 0.184, green: 0.490, blue: 0.341)
    static let danger = Color(red: 0.690, green: 0.278, blue: 0.184)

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
}

extension View {
    /// Frosted material for floating chrome. iOS 26 tab bars already use liquid glass.
    func duckGlass(cornerRadius: CGFloat = 22) -> some View {
        background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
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
