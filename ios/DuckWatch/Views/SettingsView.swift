import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var apiDraft = ""
    @State private var sourcesOpen = false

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
                        SettingsRow(icon: "coloncurrencysign", title: "Currency", value: app.currency, tint: DuckTheme.accent, iconColor: DuckTheme.ink)
                    }
                    .buttonStyle(.plain)
                    settingsDivider
                    NavigationLink {
                        RegionPickerView()
                    } label: {
                        SettingsRow(icon: "globe", title: "Region", value: RegionCatalog.names(app.regions), tint: DuckTheme.ink, iconColor: DuckTheme.accent)
                    }
                    .buttonStyle(.plain)
                }

                settingsSection("About") {
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { sourcesOpen.toggle() }
                    } label: {
                        SettingsRow(
                            icon: "storefront",
                            title: "Marketplace sources",
                            tint: DuckTheme.accentText,
                            iconColor: DuckTheme.page,
                            chevron: sourcesOpen ? "chevron.down" : "chevron.forward"
                        )
                    }
                    .buttonStyle(.plain)
                    if sourcesOpen {
                        settingsDivider
                        sourcesList
                    }
                    settingsDivider
                    NavigationLink {
                        AboutPricesView()
                    } label: {
                        SettingsRow(icon: "chart.line.uptrend.xyaxis", title: "How prices work", tint: DuckTheme.accent, iconColor: DuckTheme.ink)
                    }
                    .buttonStyle(.plain)
                    settingsDivider
                    NavigationLink {
                        PrivacyView()
                    } label: {
                        SettingsRow(icon: "hand.raised", title: "Privacy", tint: DuckTheme.ink, iconColor: DuckTheme.page)
                    }
                    .buttonStyle(.plain)
                }

                settingsSection("Follow") {
                    Button {
                        openURL(URL(string: "https://www.linkedin.com/in/dangchan/")!)
                    } label: {
                        SettingsRow(icon: "link", title: "LinkedIn", tint: DuckTheme.accentText, iconColor: DuckTheme.page)
                    }
                    .buttonStyle(.plain)
                    settingsDivider
                    Button {
                        openURL(URL(string: "https://github.com/duckbat")!)
                    } label: {
                        SettingsRow(icon: "chevron.left.forwardslash.chevron.right", title: "GitHub", tint: DuckTheme.ink, iconColor: DuckTheme.accent)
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

                Text("Made by Khai, with love and sleepless nights.")
                    .font(DuckTheme.sans(12))
                    .foregroundStyle(DuckTheme.muted)
                    .padding(.horizontal, 20)
                    .padding(.bottom, 28)
            }
        }
        .duckPageScreen()
        .toolbar(.hidden, for: .navigationBar)
        .onAppear { apiDraft = app.apiBaseURL }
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
            .padding(.leading, 58)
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

struct SettingsRow: View {
    var icon: String
    var title: String
    var value: String? = nil
    var tint: Color
    var iconColor: Color
    var chevron: String = "chevron.forward"

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(iconColor)
                .frame(width: 30, height: 30)
                .background(tint, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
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
            Image(systemName: chevron)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(DuckTheme.muted)
        }
        .padding(.horizontal, 14)
        .frame(minHeight: 48)
        .contentShape(Rectangle())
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
        List(DuckTheme.currencies, id: \.self) { currency in
            Button {
                app.setCurrency(currency)
            } label: {
                HStack {
                    Text(currency)
                    Spacer()
                    if app.currency == currency {
                        Image(systemName: "checkmark")
                    }
                }
            }
            .foregroundStyle(DuckTheme.ink)
        }
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .navigationTitle("Currency")
    }
}

struct RegionPickerView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        List {
            Button("All world") { app.clearRegions() }
            ForEach(RegionCatalog.choices, id: \.id) { region in
                Button {
                    app.toggleRegion(region.id)
                } label: {
                    HStack {
                        Text(region.name)
                        Spacer()
                        if app.regions.contains(region.id) {
                            Image(systemName: "checkmark")
                        }
                    }
                }
                .foregroundStyle(DuckTheme.ink)
            }
        }
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .navigationTitle("Region")
    }
}

struct AboutPricesView: View {
    var body: some View {
        List {
            Text("Each watch page collects listings from classifieds, sale forums, eBay, shops and auction houses, about once a day. The market price is the median of listings that name this reference, in the selected currency and region.")
            Text("The iPhone app uses the same public DuckWatch APIs as the website. Cross-post matching is simpler here than on the website, so a price can differ by a little until that logic is shared.")
            Text("Catalog metadata comes from Timepiecepedia (CC0). DuckWatch is not affiliated with any watch brand.")
        }
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .navigationTitle("How prices work")
    }
}

struct PrivacyView: View {
    var body: some View {
        List {
            Text("Favourites, region, currency, recent searches and recently viewed watches stay on this iPhone. There is no account.")
            Text("The app asks the DuckWatch API for catalog data, photos and market prices.")
        }
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .navigationTitle("Privacy")
    }
}
