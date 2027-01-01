import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var apiDraft = ""
    @State private var sourcesOpen = false
    @State private var pricesOpen = false
    @State private var privacyOpen = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Text("Settings")
                    .duckHeading(34, tracking: -0.8)
                    .padding(.horizontal, 20)
                    .padding(.top, 8)

                settingsSection("Prices") {
                    NavigationLink {
                        CurrencyPickerView()
                    } label: {
                        SettingsRow(icon: "banknote", title: "Currency", value: app.currency, logo: .currencySymbol)
                    }
                    .buttonStyle(.plain)
                    settingsDivider
                    NavigationLink {
                        RegionPickerView()
                    } label: {
                        SettingsRow(
                            icon: "globe",
                            title: "Region",
                            value: RegionCatalog.names(app.regions),
                            logo: .regionFlag,
                            regions: app.regions
                        )
                    }
                    .buttonStyle(.plain)
                }

                settingsSection("About") {
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { pricesOpen.toggle() }
                    } label: {
                        SettingsRow(
                            icon: "chart.line.uptrend.xyaxis",
                            title: "How prices work",
                            disclosure: .plus(open: pricesOpen)
                        )
                    }
                    .buttonStyle(.plain)
                    if pricesOpen {
                        settingsDivider
                        pricesExplanation
                    }
                    settingsDivider
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { sourcesOpen.toggle() }
                    } label: {
                        SettingsRow(
                            icon: "storefront",
                            title: "Marketplace sources",
                            disclosure: .plus(open: sourcesOpen)
                        )
                    }
                    .buttonStyle(.plain)
                    if sourcesOpen {
                        settingsDivider
                        sourcesList
                    }
                    settingsDivider
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { privacyOpen.toggle() }
                    } label: {
                        SettingsRow(
                            icon: "hand.raised",
                            title: "Privacy",
                            disclosure: .plus(open: privacyOpen)
                        )
                    }
                    .buttonStyle(.plain)
                    if privacyOpen {
                        settingsDivider
                        privacyExplanation
                    }
                }

                settingsSection("Follow") {
                    Button {
                        openURL(URL(string: "https://www.linkedin.com/in/dangchan/")!)
                    } label: {
                        SettingsRow(icon: "link", title: "LinkedIn", logo: .linkedIn)
                    }
                    .buttonStyle(.plain)
                    settingsDivider
                    Button {
                        openURL(URL(string: "https://github.com/duckbat")!)
                    } label: {
                        SettingsRow(icon: "chevron.left.forwardslash.chevron.right", title: "GitHub", logo: .gitHub)
                    }
                    .buttonStyle(.plain)
                }

                settingsSection("Developer") {
                    VStack(alignment: .leading, spacing: 10) {
                        TextField("API base URL", text: $apiDraft)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .keyboardType(.URL)
                            .font(DuckTheme.sans(15))
                            .foregroundStyle(DuckTheme.ink)
                        Button("Use this address") {
                            app.applyAPIOverride(apiDraft)
                            Task { await app.loadLaunchData() }
                        }
                        .font(DuckTheme.sans(15, weight: .medium))
                        .foregroundStyle(DuckTheme.accentText)
                        Button("Reset to local default") {
                            app.applyAPIOverride("")
                            apiDraft = APIConfig.defaultBaseURL
                            Task { await app.loadLaunchData() }
                        }
                        .font(DuckTheme.sans(15, weight: .medium))
                        .foregroundStyle(DuckTheme.accentText)
                        Text("Default is \(APIConfig.defaultBaseURL). Local HTTP is allowed for the simulator.")
                            .font(DuckTheme.sans(12))
                            .foregroundStyle(DuckTheme.muted)
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 14)
                }

                Text("Watch catalog: Timepiecepedia (CC0). Prices are observations, not appraisals. DuckWatch is independent and not affiliated with any watch brand. Brand names, logos and photos belong to their owners.")
                    .font(DuckTheme.sans(13))
                    .foregroundStyle(DuckTheme.ink2)
                    .padding(.horizontal, 20)

                HStack(alignment: .center, spacing: 5) {
                    Text("Made by")
                    Link(destination: URL(string: "https://github.com/duckbat")!) {
                        Text("Khai")
                            .underline()
                    }
                    Text("🇫🇮")
                        .font(.system(size: 12))
                    Text(", with love and sleepless nights.")
                }
                .font(DuckTheme.sans(12))
                .foregroundStyle(DuckTheme.muted)
                .tint(DuckTheme.muted)
                .padding(.horizontal, 20)
                .padding(.bottom, 28)
            }
        }
        .duckPageScreen()
        .toolbar(.hidden, for: .navigationBar)
        .onAppear { apiDraft = app.apiBaseURL }
    }

    private var pricesExplanation: some View {
        explanationText([
            "Each watch page collects listings from classifieds, sale forums, eBay, shops and auction houses, about once a day. The market price is the median of listings that name this reference, in the selected currency and region.",
            "The iPhone app uses the same public DuckWatch APIs as the website. Cross-post matching is simpler here than on the website, so a price can differ by a little until that logic is shared.",
            "Catalog metadata comes from Timepiecepedia (CC0). DuckWatch is not affiliated with any watch brand.",
        ])
    }

    private var privacyExplanation: some View {
        explanationText([
            "Favourites, region, currency, recent searches and recently viewed watches stay on this iPhone. There is no account.",
            "The app asks the DuckWatch API for catalog data, photos and market prices.",
        ])
    }

    private func explanationText(_ paragraphs: [String]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(paragraphs, id: \.self) { paragraph in
                Text(paragraph)
                    .font(DuckTheme.sans(13))
                    .foregroundStyle(DuckTheme.ink2)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }

    private var sourcesList: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Each watch page shows which sources answered. Asking prices, store prices and reported sales are kept apart; estimates and open bids are never counted as sales.")
                .font(DuckTheme.sans(13))
                .foregroundStyle(DuckTheme.ink2)
            Text("Is a marketplace missing? Contact me at khai.chan@outlook.com and I’ll look into adding it.")
                .font(DuckTheme.sans(13))
                .foregroundStyle(DuckTheme.ink2)
            ForEach(MarketplaceSource.catalog) { source in
                Button {
                    openURL(source.url)
                } label: {
                    HStack(alignment: .top, spacing: 10) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(source.name)
                                .font(DuckTheme.sans(15, weight: .medium))
                                .foregroundStyle(DuckTheme.ink)
                            Text(source.detail)
                                .font(DuckTheme.sans(12))
                                .foregroundStyle(DuckTheme.ink2)
                        }
                        Spacer(minLength: 8)
                        Image(systemName: "arrow.up.right")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(DuckTheme.muted)
                    }
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }

    private var settingsDivider: some View {
        Rectangle()
            .fill(DuckTheme.line)
            .frame(height: 1)
    }

    private func settingsSection(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(DuckTheme.sans(13, weight: .semibold))
                .foregroundStyle(DuckTheme.muted)
                .padding(.horizontal, 20)
            VStack(spacing: 0, content: content)
                .background(Color.white, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(DuckTheme.line, lineWidth: 1)
                )
                .padding(.horizontal, 16)
        }
    }
}

enum SettingsLogo {
    case symbol
    case linkedIn
    case gitHub
    case currencySymbol
    case regionFlag
}

enum SettingsDisclosure {
    case arrow
    case plus(open: Bool)
}

struct SettingsRow: View {
    var icon: String
    var title: String
    var value: String? = nil
    var logo: SettingsLogo = .symbol
    var disclosure: SettingsDisclosure = .arrow
    var regions: [String] = []

    var body: some View {
        HStack(spacing: 12) {
            Group {
                switch logo {
                case .symbol:
                    Image(systemName: icon)
                        .font(.system(size: 20, weight: .light))
                        .foregroundStyle(DuckTheme.accentText)
                        .frame(width: 30, height: 30)
                case .linkedIn:
                    LinkedInMark()
                        .fill(SettingsBrand.linkedIn, style: FillStyle(eoFill: false))
                        .frame(width: 22, height: 22)
                        .frame(width: 30, height: 30)
                case .gitHub:
                    GitHubMark()
                        .fill(SettingsBrand.gitHub, style: FillStyle(eoFill: false))
                        .frame(width: 22, height: 22)
                        .frame(width: 30, height: 30)
                case .currencySymbol:
                    CurrencySymbolMark(code: value ?? "EUR")
                case .regionFlag:
                    RegionFlagMark(regions: regions)
                }
            }
            Text(title)
                .font(DuckTheme.sans(16, weight: .medium))
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(1)
            Spacer(minLength: 8)
            if let value, !value.isEmpty {
                Text(value)
                    .font(DuckTheme.sans(15))
                    .foregroundStyle(DuckTheme.ink2)
                    .lineLimit(1)
            }
            disclosureIcon
        }
        .padding(.horizontal, 14)
        .frame(minHeight: 48)
        .contentShape(Rectangle())
    }

    @ViewBuilder
    private var disclosureIcon: some View {
        switch disclosure {
        case .arrow:
            Image(systemName: "chevron.forward")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(DuckTheme.muted)
        case .plus(let open):
            Image(systemName: "plus")
                .font(.system(size: 15, weight: .light))
                .foregroundStyle(DuckTheme.muted)
                .rotationEffect(.degrees(open ? 45 : 0))
        }
    }
}

struct MarketplaceSource: Identifiable {
    var id: String
    var name: String
    var detail: String
    var url: URL

    static let catalog: [MarketplaceSource] = [
        source("kellotux", "Kellotux.com", "Second-hand listings · Finland", "https://kellotux.com"),
        source("laatukellot", "Laatukellot.fi", "New and used store prices · Finland", "https://www.laatukellot.fi"),
        source("keskisenkello", "Keskisen Kello", "New-watch store prices · Finland", "https://www.keskisenkello.fi"),
        source("commitginza", "Commit Ginza", "New and used store prices · Japan", "https://commit-watch.co.jp/en"),
        source("watches28", "28 Watches", "New and used store prices · Hong Kong", "https://en.28watches.com"),
        source("huuto", "Huuto.net sold listings", "Ended listings, with the last asking price · Finland", "https://www.huuto.net"),
        source("phillips", "Phillips auctions", "Auction results (blocks automated access)", "https://www.phillips.com"),
        source("antiquorum", "Antiquorum", "Reported sales", "https://catalog.antiquorum.swiss"),
        source("christies", "Christie’s", "Reported sales · selected catalogues", "https://onlineonly.christies.com"),
        source("auctionet", "Auctionet", "Reported sales · winning bid", "https://auctionet.com"),
        source("ebay-new", "eBay new (dealers)", "New-watch dealer prices", "https://www.ebay.com"),
        source("ebay", "eBay", "Asking prices", "https://www.ebay.com"),
        source("ebay-sold", "eBay sold", "Sold prices (not available yet)", "https://www.ebay.com"),
        source("reddit", "Reddit · r/Watchexchange", "Via WatchRecon", "https://www.reddit.com/r/Watchexchange/"),
        source("tori", "Tori.fi", "Asking prices · Finland", "https://www.tori.fi"),
        source("finn", "FINN.no", "Asking prices · Norway", "https://www.finn.no"),
        source("blocket", "Blocket", "Asking prices · Sweden", "https://www.blocket.se"),
        source("dba", "DBA", "Asking prices · Denmark", "https://www.dba.dk"),
        source("watchrecon", "WatchRecon (sale forums)", "Forum asking prices", "https://www.watchrecon.com"),
        source("omegaforums", "Omega Forums", "Forum asking prices", "https://omegaforums.net/forums/private-watch-sales/"),
        source("relojesespeciales", "Relojes Especiales", "Forum asking prices · Spain", "https://relojes-especiales.com/categories/%C3%81rea-de-compra-venta.39/"),
        source("forumamontres", "ForumAMontres", "Forum asking prices · France", "https://forumamontres.forumactif.com/f34-petites-annonces-de-fam-ventes-et-echanges"),
        source("uhrforum", "Uhrforum", "Forum asking prices · Germany", "https://uhrforum.de/forums/angebote.11/"),
        source("zegarkiclub", "KMZiZ", "Forum asking prices · Poland", "https://zegarkiclub.pl/forum/forum/116-sprzedam/"),
        source("kellofoorumi", "Kellofoorumi", "Forum asking prices · Finland", "https://kellofoorumi.fi/forums/yksityisten-ilmoitukset.8/"),
        source("klocksnack", "Klocksnack", "Forum asking prices · Sweden", "https://klocksnack.se/forums/handla-s%C3%A4ljes-bytes-k%C3%B6pes.11/"),
        source("tidssonen", "Tidssonen", "Forum asking prices · Norway", "https://www.tidssonen.no/forum/forums/marked-%E2%80%93-klokker.9/"),
        source("timezone", "TimeZone", "Via WatchRecon", "https://forums.timezone.com"),
        source("watchuseek", "WatchUSeek", "Forum asking prices", "https://www.watchuseek.com/forums/watches-private-sellers-and-sponsors.29/"),
    ]

    private static func source(_ id: String, _ name: String, _ detail: String, _ url: String) -> MarketplaceSource {
        MarketplaceSource(id: id, name: name, detail: detail, url: URL(string: url)!)
    }
}

struct CurrencyPickerView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                Text("Prices are shown in this currency.")
                    .font(DuckTheme.sans(13))
                    .foregroundStyle(DuckTheme.ink2)
                    .padding(.horizontal, 20)

                pickerCard {
                    ForEach(Array(DuckTheme.currencies.enumerated()), id: \.element) { index, currency in
                        if index > 0 { pickerDivider }
                        Button {
                            app.setCurrency(currency)
                        } label: {
                            HStack(spacing: 12) {
                                CurrencySymbolMark(code: currency)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(currency)
                                        .font(DuckTheme.sans(16, weight: .medium))
                                        .foregroundStyle(DuckTheme.ink)
                                    Text(currencyName(currency))
                                        .font(DuckTheme.sans(13))
                                        .foregroundStyle(DuckTheme.ink2)
                                }
                                Spacer(minLength: 8)
                                if app.currency == currency {
                                    Image(systemName: "checkmark")
                                        .font(.system(size: 15, weight: .semibold))
                                        .foregroundStyle(DuckTheme.accentText)
                                }
                            }
                            .padding(.horizontal, 14)
                            .frame(minHeight: 58)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(app.currency == currency ? .isSelected : [])
                    }
                }
            }
            .padding(.top, 8)
            .padding(.bottom, 28)
        }
        .duckPageScreen()
        .navigationTitle("Currency")
        .navigationBarTitleDisplayMode(.large)
        .toolbar(.visible, for: .navigationBar)
        .toolbarBackground(DuckTheme.page, for: .navigationBar)
    }

    private func currencyName(_ code: String) -> String {
        Locale.current.localizedString(forCurrencyCode: code) ?? code
    }
}

struct RegionPickerView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                Text("Choose where the sellers are. You can pick more than one.")
                    .font(DuckTheme.sans(13))
                    .foregroundStyle(DuckTheme.ink2)
                    .padding(.horizontal, 20)

                pickerCard {
                    regionRow(id: nil, title: "All world", selected: app.regions.isEmpty) {
                        app.clearRegions()
                    }
                    ForEach(RegionCatalog.choices, id: \.id) { region in
                        pickerDivider
                        regionRow(id: region.id, title: region.name, selected: app.regions.contains(region.id)) {
                            app.toggleRegion(region.id)
                        }
                    }
                }
            }
            .padding(.top, 8)
            .padding(.bottom, 28)
        }
        .duckPageScreen()
        .navigationTitle("Region")
        .navigationBarTitleDisplayMode(.large)
        .toolbar(.visible, for: .navigationBar)
        .toolbarBackground(DuckTheme.page, for: .navigationBar)
    }

    private func regionRow(id: String?, title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                RegionFlagMark(regions: id.map { [$0] } ?? [])
                Text(title)
                    .font(DuckTheme.sans(16, weight: .medium))
                    .foregroundStyle(DuckTheme.ink)
                Spacer(minLength: 8)
                if selected {
                    Image(systemName: "checkmark")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(DuckTheme.accentText)
                }
            }
            .padding(.horizontal, 14)
            .frame(minHeight: 52)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

private var pickerDivider: some View {
    Rectangle()
        .fill(DuckTheme.line)
        .frame(height: 1)
}

private func pickerCard<Content: View>(@ViewBuilder content: () -> Content) -> some View {
    VStack(spacing: 0, content: content)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(DuckTheme.line, lineWidth: 1)
        )
        .padding(.horizontal, 16)
}

private enum SettingsBrand {
    static let linkedIn = Color(red: 10 / 255, green: 102 / 255, blue: 194 / 255)
    static let gitHub = Color(red: 24 / 255, green: 23 / 255, blue: 23 / 255)
}

private struct CurrencySymbolMark: View {
    var code: String

    var body: some View {
        let symbol = CurrencySymbols.symbol(for: code)
        Text(symbol)
            .font(DuckTheme.sans(symbol.count > 2 ? 11 : 16, weight: .semibold))
            .foregroundStyle(DuckTheme.accentText)
            .minimumScaleFactor(0.5)
            .lineLimit(1)
            .frame(width: 30, height: 30)
    }
}

private enum CurrencySymbols {
    static func symbol(for code: String) -> String {
        switch code.uppercased() {
        case "EUR": return "€"
        case "USD": return "$"
        case "GBP": return "£"
        case "CHF": return "Fr"
        case "NOK", "SEK", "DKK": return "kr"
        case "PLN": return "zł"
        case "CAD": return "C$"
        case "AUD": return "A$"
        case "JPY", "CNY": return "¥"
        case "HKD": return "HK$"
        case "SGD": return "S$"
        case "KRW": return "₩"
        case "TWD": return "NT$"
        case "INR": return "₹"
        case "AED": return "د.إ"
        case "THB": return "฿"
        case "MYR": return "RM"
        case "IDR": return "Rp"
        case "VND": return "₫"
        case "PHP": return "₱"
        default: return code
        }
    }
}

private struct RegionFlagMark: View {
    var regions: [String]

    var body: some View {
        Text(RegionCatalog.flag(for: regions))
            .font(.system(size: regions == ["Nordic"] ? 12 : 22))
            .minimumScaleFactor(0.6)
            .lineLimit(1)
            .frame(width: regions == ["Nordic"] ? 58 : 30, height: 30)
    }
}

private struct LinkedInMark: Shape {
    func path(in rect: CGRect) -> Path {
        SVGPath.make(
            "M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM2.8 9.8h4.4V22H2.8V9.8zm7 0H14v1.7h.06c.59-1.1 2.02-2.2 4.16-2.2 4.38 0 5.28 2.7 5.28 6.3V22h-4.4v-5.7c0-1.36-.03-3.1-1.95-3.1-1.96 0-2.26 1.48-2.26 3V22H9.8V9.8z",
            viewBox: CGSize(width: 24, height: 24),
            in: rect
        )
    }
}

private struct GitHubMark: Shape {
    func path(in rect: CGRect) -> Path {
        SVGPath.make(
            "M12 .3a12 12 0 0 0-3.8 23.38c.6.12.82-.26.82-.57l-.02-2.04c-3.34.73-4.04-1.6-4.04-1.6-.55-1.4-1.33-1.77-1.33-1.77-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.02 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.81 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3",
            viewBox: CGSize(width: 24, height: 24),
            in: rect
        )
    }
}

private enum SVGPath {
    static func make(_ data: String, viewBox: CGSize, in rect: CGRect) -> Path {
        var path = Path()
        var i = data.startIndex
        var cmd: Character = "M"
        var cx = 0.0
        var cy = 0.0
        var startX = 0.0
        var startY = 0.0

        func skip() {
            while i < data.endIndex, data[i] == " " || data[i] == "," { i = data.index(after: i) }
        }
        func number() -> Double {
            skip()
            let start = i
            if i < data.endIndex, data[i] == "-" || data[i] == "+" { i = data.index(after: i) }
            var seenDot = false
            while i < data.endIndex {
                if data[i].isNumber {
                    i = data.index(after: i)
                } else if data[i] == ".", !seenDot {
                    seenDot = true
                    i = data.index(after: i)
                } else {
                    break
                }
            }
            return Double(data[start..<i]) ?? 0
        }
        func flag() -> Bool {
            skip()
            guard i < data.endIndex else { return false }
            let on = data[i] == "1"
            i = data.index(after: i)
            return on
        }
        func point(_ x: Double, _ y: Double) -> CGPoint {
            CGPoint(
                x: rect.minX + CGFloat(x / viewBox.width) * rect.width,
                y: rect.minY + CGFloat(y / viewBox.height) * rect.height
            )
        }

        while i < data.endIndex {
            skip()
            guard i < data.endIndex else { break }
            if data[i].isLetter {
                cmd = data[i]
                i = data.index(after: i)
            }
            switch cmd {
            case "M":
                cx = number(); cy = number()
                startX = cx; startY = cy
                path.move(to: point(cx, cy))
                cmd = "L"
            case "m":
                cx += number(); cy += number()
                startX = cx; startY = cy
                path.move(to: point(cx, cy))
                cmd = "l"
            case "L":
                cx = number(); cy = number()
                path.addLine(to: point(cx, cy))
            case "l":
                cx += number(); cy += number()
                path.addLine(to: point(cx, cy))
            case "H":
                cx = number()
                path.addLine(to: point(cx, cy))
            case "h":
                cx += number()
                path.addLine(to: point(cx, cy))
            case "V":
                cy = number()
                path.addLine(to: point(cx, cy))
            case "v":
                cy += number()
                path.addLine(to: point(cx, cy))
            case "C":
                let x1 = number(), y1 = number(), x2 = number(), y2 = number()
                cx = number(); cy = number()
                path.addCurve(to: point(cx, cy), control1: point(x1, y1), control2: point(x2, y2))
            case "c":
                let x1 = cx + number(), y1 = cy + number()
                let x2 = cx + number(), y2 = cy + number()
                cx += number(); cy += number()
                path.addCurve(to: point(cx, cy), control1: point(x1, y1), control2: point(x2, y2))
            case "A":
                let rx = number(), ry = number(), rotation = number()
                let large = flag(), sweep = flag()
                let x = number(), y = number()
                addArc(&path, from: point(cx, cy), to: point(x, y), rx: rx, ry: ry, rotation: rotation, large: large, sweep: sweep, viewBox: viewBox, rect: rect)
                cx = x; cy = y
            case "a":
                let rx = number(), ry = number(), rotation = number()
                let large = flag(), sweep = flag()
                let x = cx + number(), y = cy + number()
                addArc(&path, from: point(cx, cy), to: point(x, y), rx: rx, ry: ry, rotation: rotation, large: large, sweep: sweep, viewBox: viewBox, rect: rect)
                cx = x; cy = y
            case "Z", "z":
                path.closeSubpath()
                cx = startX; cy = startY
            default:
                i = data.index(after: i)
            }
        }
        return path
    }

    private static func addArc(
        _ path: inout Path,
        from: CGPoint,
        to: CGPoint,
        rx: Double,
        ry: Double,
        rotation: Double,
        large: Bool,
        sweep: Bool,
        viewBox: CGSize,
        rect: CGRect
    ) {
        let sx = Double(rect.width / viewBox.width)
        let sy = Double(rect.height / viewBox.height)
        var rx = abs(rx) * sx
        var ry = abs(ry) * sy
        if rx < 0.001 || ry < 0.001 {
            path.addLine(to: to)
            return
        }
        let phi = rotation * .pi / 180
        let cosPhi = cos(phi), sinPhi = sin(phi)
        let dx = (Double(from.x) - Double(to.x)) / 2
        let dy = (Double(from.y) - Double(to.y)) / 2
        let x1 = cosPhi * dx + sinPhi * dy
        let y1 = -sinPhi * dx + cosPhi * dy
        var rxSq = rx * rx, rySq = ry * ry
        let lambda = (x1 * x1) / rxSq + (y1 * y1) / rySq
        if lambda > 1 {
            let scale = sqrt(lambda)
            rx *= scale; ry *= scale
            rxSq = rx * rx; rySq = ry * ry
        }
        let sign: Double = large == sweep ? -1 : 1
        let num = max(0, rxSq * rySq - rxSq * y1 * y1 - rySq * x1 * x1)
        let den = rxSq * y1 * y1 + rySq * x1 * x1
        let coef = den == 0 ? 0 : sign * sqrt(num / den)
        let cx1 = coef * (rx * y1) / ry
        let cy1 = coef * -(ry * x1) / rx
        let cx = cosPhi * cx1 - sinPhi * cy1 + (Double(from.x) + Double(to.x)) / 2
        let cy = sinPhi * cx1 + cosPhi * cy1 + (Double(from.y) + Double(to.y)) / 2
        func angle(_ ux: Double, _ uy: Double, _ vx: Double, _ vy: Double) -> Double {
            let dot = ux * vx + uy * vy
            let len = sqrt(ux * ux + uy * uy) * sqrt(vx * vx + vy * vy)
            var ang = acos(min(1, max(-1, dot / len)))
            if ux * vy - uy * vx < 0 { ang = -ang }
            return ang
        }
        let theta1 = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry)
        var delta = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry)
        if !sweep && delta > 0 { delta -= 2 * .pi }
        if sweep && delta < 0 { delta += 2 * .pi }
        let steps = max(8, Int(ceil(abs(delta) / (.pi / 8))))
        for step in 1...steps {
            let t = theta1 + delta * Double(step) / Double(steps)
            let x = cx + rx * cos(t) * cosPhi - ry * sin(t) * sinPhi
            let y = cy + rx * cos(t) * sinPhi + ry * sin(t) * cosPhi
            path.addLine(to: CGPoint(x: x, y: y))
        }
    }
}
