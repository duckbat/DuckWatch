import SwiftUI

struct WatchDetailView: View {
    @Environment(AppModel.self) private var app
    var model: WatchModel

    @State private var current: WatchModel
    @State private var variants: [WatchModel] = []
    @State private var live: LiveMarket?
    @State private var history: [HistoryDay] = []
    @State private var similar: [LiveListing] = []
    @State private var showSimilar = false
    @State private var showSpecs = false
    @State private var priceMode: PriceMode = .median
    @State private var storeMode: PriceMode = .median
    @State private var error: String?
    @State private var loading = true

    init(model: WatchModel) {
        self.model = model
        _current = State(initialValue: model)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                WatchCanvasView(model: current, height: 280)
                MuseumLabelView(model: current)
                if let source = current.imageSource {
                    Text("Photo: \(source)")
                        .font(.caption)
                        .foregroundStyle(DuckTheme.muted)
                }
                Button("Model specifications") { showSpecs = true }
                    .font(.subheadline)

                if variants.count > 1 {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach(variants) { variant in
                                Button {
                                    current = variant
                                    Task { await loadMarket() }
                                } label: {
                                    Text(variant.label ?? variant.reference)
                                        .font(.caption.weight(.medium))
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 8)
                                        .background(variant.id == current.id ? DuckTheme.accent : DuckTheme.surface, in: Capsule())
                                        .foregroundStyle(DuckTheme.ink)
                                }
                            }
                        }
                    }
                }

                priceCard(
                    title: "Market price",
                    value: priceMode == .median ? prices.marketMedian : prices.marketLowest,
                    count: prices.marketCount,
                    mode: $priceMode
                )
                priceCard(
                    title: "Store price",
                    value: storeMode == .median ? prices.storeMedian : prices.storeLowest,
                    count: prices.offers.count,
                    mode: $storeMode
                )

                VStack(alignment: .leading, spacing: 8) {
                    Text("Price history")
                        .font(.headline)
                    PriceChartView(days: history, currency: app.currency, fx: app.fx)
                }
                .padding(16)
                .duckPaper(cornerRadius: 8)

                listingSection(title: "Listings", items: prices.listings)
                listingSection(title: "Shop offers", items: prices.offers)

                if (live?.otherSimilar ?? 0) > 0 {
                    Button(showSimilar ? "Hide similar listings" : "Show similar listings") {
                        showSimilar.toggle()
                        if showSimilar { Task { await loadSimilar() } }
                    }
                    if showSimilar {
                        listingSection(title: "Similar models", items: similar)
                    }
                }

                if let sources = live?.sources, !sources.isEmpty {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Sources")
                            .font(.headline)
                        ForEach(sources) { source in
                            HStack {
                                Text(source.name)
                                Spacer()
                                Text(source.status == "ok" ? "\(source.count)" : source.status)
                                    .foregroundStyle(DuckTheme.muted)
                            }
                            .font(.subheadline)
                        }
                    }
                    .padding(16)
                    .duckPaper(cornerRadius: 8)
                }

                if live?.refreshing == true {
                    Text("Newer prices are being collected.")
                        .font(.caption)
                        .foregroundStyle(DuckTheme.muted)
                }
                if let error {
                    Text(error).foregroundStyle(DuckTheme.danger)
                }
            }
            .padding(16)
        }
        .duckPageScreen()
        .navigationTitle(current.brand)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) {
                VStack(spacing: 0) {
                    Text(current.brand).font(.caption).foregroundStyle(DuckTheme.ink2)
                    Text("Ref. \(current.reference)").font(.headline)
                }
            }
            ToolbarItem(placement: .topBarTrailing) {
                DuckGlassIconButton(
                    systemName: app.isFavorite(current.id) ? "heart.fill" : "heart",
                    label: app.isFavorite(current.id) ? "Remove favourite" : "Add favourite",
                    symbolSize: 18,
                    circleSize: 45,
                    touchSize: 45
                ) {
                    app.toggleFavorite(current.id)
                }
            }
            .duckHideSharedBackground()
        }
        .sheet(isPresented: $showSpecs) {
            specsSheet
        }
        .sensoryFeedback(.selection, trigger: priceMode)
        .sensoryFeedback(.selection, trigger: storeMode)
        .sensoryFeedback(.selection, trigger: current.id)
        .task(id: current.id) {
            app.rememberWatch(current.id)
            await loadAll()
        }
        .overlay {
            if loading && live == nil {
                ProgressView("Loading prices…")
                    .padding()
                    .duckGlass()
            }
        }
    }

    private var prices: WatchPrices {
        PriceMath.prices(live: live, currency: app.currency, regions: app.regions, fx: app.fx)
    }

    private func priceCard(title: String, value: Double?, count: Int, mode: Binding<PriceMode>) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.headline)
            Text(money(value, currency: app.currency))
                .font(.largeTitle.weight(.semibold))
            VStack(spacing: 0) {
                priceModeRow("Median", selected: mode.wrappedValue == .median) { mode.wrappedValue = .median }
                Rectangle().fill(DuckTheme.line).frame(height: 1).padding(.leading, 16)
                priceModeRow("Lowest", selected: mode.wrappedValue == .lowest) { mode.wrappedValue = .lowest }
            }
            .duckCard(cornerRadius: 16)
            Text(count == 0 ? "No prices in this region yet." : "\(count) prices")
                .font(.caption)
                .foregroundStyle(DuckTheme.muted)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .duckPaper(cornerRadius: 8)
    }

    private func priceModeRow(_ title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                Text(title)
                    .font(DuckTheme.sans(16))
                    .foregroundStyle(DuckTheme.ink)
                Spacer()
                if selected {
                    Image(systemName: "checkmark")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(DuckTheme.accentText)
                }
            }
            .padding(.horizontal, 16)
            .frame(minHeight: 48)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func listingSection(title: String, items: [LiveListing]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.headline)
            if items.isEmpty {
                Text("None found.").font(.subheadline).foregroundStyle(DuckTheme.muted)
            } else {
                ForEach(items.prefix(12)) { listing in
                    Link(destination: URL(string: listing.url) ?? URL(string: "https://duckwatch.invalid")!) {
                        HStack(alignment: .top) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(listing.title).font(.subheadline).foregroundStyle(DuckTheme.ink).lineLimit(2)
                                Text("\(listing.sourceId) · \(listing.country) · \(listing.status)")
                                    .font(.caption)
                                    .foregroundStyle(DuckTheme.muted)
                            }
                            Spacer()
                            Text(money(listing.price, currency: listing.currency))
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(DuckTheme.ink)
                        }
                    }
                }
            }
        }
        .padding(16)
        .duckPaper(cornerRadius: 8)
    }

    private var specsSheet: some View {
        NavigationStack {
            List {
                LabeledContent("Brand", value: current.brand)
                LabeledContent("Collection", value: current.family ?? "—")
                LabeledContent("Reference", value: current.reference)
                if let size = current.size { LabeledContent("Size", value: size) }
                if let nickname = current.nickname { LabeledContent("Nickname", value: nickname) }
                if variants.count > 1 {
                    Section("Variants") {
                        ForEach(variants) { variant in
                            Button(variant.reference) {
                                current = variant
                                showSpecs = false
                            }
                        }
                    }
                }
            }
            .navigationTitle("Specifications")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    DuckGlassIconButton(systemName: "xmark", label: "Close") {
                        showSpecs = false
                    }
                }
                .duckHideSharedBackground()
            }
        }
        .presentationDetents([.medium, .large])
    }

    @MainActor
    private func loadAll() async {
        loading = true
        error = nil
        do {
            async let detail = app.client.models(ids: [current.id], currency: app.currency, regions: app.regions)
            async let variantList = app.client.variants(id: current.id, currency: app.currency, regions: app.regions)
            if let fresh = try await detail.first { current = fresh }
            variants = try await variantList
            await loadMarket()
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }

    @MainActor
    private func loadMarket() async {
        do {
            async let liveResult = app.client.live(modelId: current.id)
            async let historyResult = app.client.history(modelId: current.id)
            live = try await liveResult
            history = try await historyResult.days
            if live?.refreshing == true {
                try await Task.sleep(for: .seconds(15))
                live = try await app.client.live(modelId: current.id)
            }
        } catch {
            self.error = error.localizedDescription
        }
    }

    @MainActor
    private func loadSimilar() async {
        similar = (try? await app.client.similar(modelId: current.id)) ?? []
    }
}

private enum PriceMode: String {
    case median, lowest
}
