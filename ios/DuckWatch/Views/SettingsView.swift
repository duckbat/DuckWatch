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
            VStack(alignment: .leading, spacing: 18) {
                DuckPageTitle(title: "Settings")
                settingsCard {
                    NavigationLink {
                        CurrencyPickerView()
                    } label: {
                        SettingsRow(title: "Currency", value: app.currency)
                    }
                    .buttonStyle(.plain)
                    settingsDivider
                    NavigationLink {
                        RegionPickerView()
                    } label: {
                        SettingsRow(title: "Region", value: RegionCatalog.names(app.regions))
                    }
                    .buttonStyle(.plain)
                }

                settingsCard {
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { pricesOpen.toggle() }
                    } label: {
                        SettingsRow(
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

                settingsCard {
                    Button {
                        openURL(URL(string: "https://www.linkedin.com/in/dangchan/")!)
                    } label: {
                        SettingsRow(title: "LinkedIn")
                    }
                    .buttonStyle(.plain)
                    settingsDivider
                    Button {
                        openURL(URL(string: "https://github.com/duckbat")!)
                    } label: {
                        SettingsRow(title: "GitHub")
                    }
                    .buttonStyle(.plain)
                }

                settingsCard {
                    VStack(alignment: .leading, spacing: 10) {
                        TextField("API base URL", text: $apiDraft)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .keyboardType(.URL)
                            .font(DuckTheme.sans(14))
                            .foregroundStyle(DuckTheme.ink)
                        Button("Use this address") {
                            app.applyAPIOverride(apiDraft)
                            Task { await app.loadLaunchData() }
                        }
                        .font(DuckTheme.sans(14))
                        .foregroundStyle(DuckTheme.accentText)
                        Button("Reset to local default") {
                            app.applyAPIOverride("")
                            apiDraft = APIConfig.defaultBaseURL
                            Task { await app.loadLaunchData() }
                        }
                        .font(DuckTheme.sans(14))
                        .foregroundStyle(DuckTheme.accentText)
                        Text("Simulator uses \(APIConfig.defaultBaseURL). On a phone, run npm run dev on the Mac and enter that Mac’s Wi-Fi address with port 5173.")
                            .font(DuckTheme.sans(12))
                            .foregroundStyle(DuckTheme.muted)
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 14)
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text("Catalog: Timepiecepedia (CC0). Prices are observations, not appraisals. Not affiliated with any watch brand. Names, logos and photos belong to their owners.")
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
                }
                .font(DuckTheme.sans(12))
                .foregroundStyle(DuckTheme.muted)
                .tint(DuckTheme.muted)
                .padding(.horizontal, 20)
                .padding(.bottom, 108)
            }
        }
        .duckPageScreen()
        .ignoresSafeArea(edges: .top)
        .navigationTitle("Settings")
        .toolbar(.hidden, for: .navigationBar)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Settings")
        .onAppear { apiDraft = app.apiBaseURL }
    }

    private var pricesExplanation: some View {
        explanationText([
            "Prices come from classifieds, sale forums, eBay, shops and auction houses, collected about once a day. The market price is the median of listings for this reference, in your currency and region.",
            "Prices can differ a little from the website.",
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
                    .font(DuckTheme.sans(13, weight: .light))
                    .foregroundStyle(DuckTheme.ink2)
            }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 14)
    }

    private var sourcesList: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Asking prices, store prices and sales are kept apart. Estimates and open bids never count as sales.")
                .font(DuckTheme.sans(13, weight: .light))
                .foregroundStyle(DuckTheme.ink2)
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text("Missing a marketplace? ")
                    .font(DuckTheme.sans(13, weight: .light))
                    .foregroundStyle(DuckTheme.ink2)
                Button("khai.chan@outlook.com") {
                    openURL(URL(string: "mailto:khai.chan@outlook.com")!)
                }
                .font(DuckTheme.sans(13, weight: .light))
                .foregroundStyle(DuckTheme.accentText)
            }
            VStack(spacing: 0) {
                ForEach(Array(MarketplaceSource.catalog.enumerated()), id: \.element.id) { index, source in
                    if index > 0 {
                        Rectangle()
                            .fill(DuckTheme.line)
                            .frame(height: 1)
                    }
                    Button {
                        openURL(source.url)
                    } label: {
                        HStack(alignment: .center, spacing: 8) {
                            Text(source.name)
                                .font(DuckTheme.sans(13))
                                .foregroundStyle(DuckTheme.ink)
                                .lineLimit(1)
                                .layoutPriority(1)
                            Spacer(minLength: 8)
                            Text(source.detail)
                                .font(DuckTheme.sans(11, weight: .light))
                                .foregroundStyle(DuckTheme.muted)
                                .lineLimit(1)
                            Image(systemName: "arrow.up.right")
                                .font(.system(size: 11, weight: .semibold))
                                .foregroundStyle(DuckTheme.muted)
                        }
                        .frame(height: 40)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 14)
    }

    private var settingsDivider: some View {
        Rectangle()
            .fill(DuckTheme.line)
            .frame(height: 1)
            .padding(.leading, 20)
    }

    private func settingsCard(@ViewBuilder content: () -> some View) -> some View {
        VStack(spacing: 0, content: content)
            .duckCard()
            .padding(.horizontal, 16)
    }
}

enum SettingsDisclosure {
    case arrow
    case plus(open: Bool)
}

struct SettingsRow: View {
    var title: String
    var value: String? = nil
    var disclosure: SettingsDisclosure = .arrow

    var body: some View {
        HStack(spacing: 12) {
            Text(title)
                .font(DuckTheme.sans(14))
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(1)
            Spacer(minLength: 8)
            if let value, !value.isEmpty {
                Text(value)
                    .font(DuckTheme.sans(13))
                    .foregroundStyle(DuckTheme.ink2)
                    .lineLimit(1)
            }
            disclosureIcon
        }
        .padding(.horizontal, 20)
        .frame(minHeight: 53)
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
        source("kellotux", "Kellotux.com", "Second-hand · Finland", "https://kellotux.com"),
        source("laatukellot", "Laatukellot.fi", "Store · Finland", "https://www.laatukellot.fi"),
        source("keskisenkello", "Keskisen Kello", "Store, new · Finland", "https://www.keskisenkello.fi"),
        source("commitginza", "Commit Ginza", "Store · Japan", "https://commit-watch.co.jp/en"),
        source("watches28", "28 Watches", "Store · Hong Kong", "https://en.28watches.com"),
        source("huuto", "Huuto.net", "Ended listings · Finland", "https://www.huuto.net"),
        source("phillips", "Phillips", "Auctions, blocks access", "https://www.phillips.com"),
        source("antiquorum", "Antiquorum", "Auction sales", "https://catalog.antiquorum.swiss"),
        source("christies", "Christie’s", "Auction sales, selected", "https://onlineonly.christies.com"),
        source("auctionet", "Auctionet", "Auction sales", "https://auctionet.com"),
        source("ebay-new", "eBay new", "Dealer prices", "https://www.ebay.com"),
        source("ebay", "eBay", "Asking prices", "https://www.ebay.com"),
        source("ebay-sold", "eBay sold", "Not available yet", "https://www.ebay.com"),
        source("reddit", "r/Watchexchange", "Via WatchRecon", "https://www.reddit.com/r/Watchexchange/"),
        source("tori", "Tori.fi", "Asking · Finland", "https://www.tori.fi"),
        source("finn", "FINN.no", "Asking · Norway", "https://www.finn.no"),
        source("blocket", "Blocket", "Asking · Sweden", "https://www.blocket.se"),
        source("dba", "DBA", "Asking · Denmark", "https://www.dba.dk"),
        source("watchrecon", "WatchRecon", "Sale forums", "https://www.watchrecon.com"),
        source("omegaforums", "Omega Forums", "Forum", "https://omegaforums.net/forums/private-watch-sales/"),
        source("relojesespeciales", "Relojes Especiales", "Forum · Spain", "https://relojes-especiales.com/categories/%C3%81rea-de-compra-venta.39/"),
        source("forumamontres", "ForumAMontres", "Forum · France", "https://forumamontres.forumactif.com/f34-petites-annonces-de-fam-ventes-et-echanges"),
        source("uhrforum", "Uhrforum", "Forum · Germany", "https://uhrforum.de/forums/angebote.11/"),
        source("zegarkiclub", "KMZiZ", "Forum · Poland", "https://zegarkiclub.pl/forum/forum/116-sprzedam/"),
        source("kellofoorumi", "Kellofoorumi", "Forum · Finland", "https://kellofoorumi.fi/forums/yksityisten-ilmoitukset.8/"),
        source("klocksnack", "Klocksnack", "Forum · Sweden", "https://klocksnack.se/forums/handla-s%C3%A4ljes-bytes-k%C3%B6pes.11/"),
        source("tidssonen", "Tidssonen", "Forum · Norway", "https://www.tidssonen.no/forum/forums/marked-%E2%80%93-klokker.9/"),
        source("timezone", "TimeZone", "Via WatchRecon", "https://forums.timezone.com"),
        source("watchuseek", "WatchUSeek", "Forum", "https://www.watchuseek.com/forums/watches-private-sellers-and-sponsors.29/"),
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
                pickerCard {
                    ForEach(Array(DuckTheme.currencies.enumerated()), id: \.element) { index, currency in
                        if index > 0 { pickerDivider }
                        Button {
                            app.setCurrency(currency)
                        } label: {
                            HStack(spacing: 12) {
                                Image(PhosphorCurrency.assetName(for: currency))
                                    .renderingMode(.template)
                                    .resizable()
                                    .scaledToFit()
                                    .foregroundStyle(SettingsBrand.rowIcon)
                                    .frame(width: 22, height: 22)
                                    .frame(width: 30, height: 30)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(currency)
                                        .font(DuckTheme.sans(14))
                                        .foregroundStyle(DuckTheme.ink)
                                    Text(currencyName(currency))
                                        .font(DuckTheme.sans(12))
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
            .padding(.top, 4)
            .padding(.bottom, 28)
        }
        .duckPageScreen()
        .navigationTitle("Currency")
        .navigationBarTitleDisplayMode(.large)
        .toolbar(.visible, for: .navigationBar)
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
                pickerCard {
                    regionRow(title: "All world", selected: app.regions.isEmpty) {
                        app.clearRegions()
                    }
                    ForEach(RegionCatalog.choices, id: \.id) { region in
                        pickerDivider
                        regionRow(title: region.name, selected: app.regions.contains(region.id)) {
                            app.toggleRegion(region.id)
                        }
                    }
                }
            }
            .padding(.top, 4)
            .padding(.bottom, 28)
        }
        .duckPageScreen()
        .navigationTitle("Region")
        .navigationBarTitleDisplayMode(.large)
        .toolbar(.visible, for: .navigationBar)
    }

    private func regionRow(title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Image(systemName: "globe")
                    .font(.system(size: 20, weight: .light))
                    .foregroundStyle(SettingsBrand.rowIcon)
                    .frame(width: 30, height: 30)
                Text(title)
                    .font(DuckTheme.sans(14))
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
        .padding(.leading, 56)
}

private func pickerCard<Content: View>(@ViewBuilder content: () -> Content) -> some View {
    VStack(spacing: 0, content: content)
        .duckCard()
        .padding(.horizontal, 16)
}

private enum SettingsBrand {
    static let rowIcon = DuckTheme.accentText.opacity(0.6)
}

private enum PhosphorCurrency {
    static func assetName(for code: String) -> String {
        switch code.uppercased() {
        case "EUR": return "PhosphorCurrencyEur"
        case "GBP": return "PhosphorCurrencyGbp"
        case "JPY": return "PhosphorCurrencyJpy"
        case "CNY": return "PhosphorCurrencyCny"
        case "INR": return "PhosphorCurrencyInr"
        case "KRW": return "PhosphorCurrencyKrw"
        case "USD": return "PhosphorCurrencyDollar"
        default: return "PhosphorMoney"
        }
    }
}
