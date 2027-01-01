import SwiftUI

struct MenuView: View {
    @Environment(AppModel.self) private var app
    @State private var apiDraft = ""
    @State private var brands: [BrandFacet] = []

    var body: some View {
        List {
            Section("Catalog") {
                NavigationLink("Brands and models") {
                    BrandListView(brands: brands.isEmpty ? app.brands : brands)
                }
                NavigationLink("Popular watches") {
                    PopularListView()
                }
                NavigationLink("Favourites") {
                    FavoritesView()
                }
                NavigationLink("Museum") {
                    MuseumView()
                }
            }

            Section("Prices") {
                Picker("Currency", selection: Binding(
                    get: { app.currency },
                    set: { app.setCurrency($0) }
                )) {
                    ForEach(DuckTheme.currencies, id: \.self) { currency in
                        Text(currency).tag(currency)
                    }
                }
                NavigationLink {
                    RegionPickerView()
                } label: {
                    LabeledContent("Region", value: RegionCatalog.names(app.regions))
                }
            }

            Section("About") {
                NavigationLink("How prices work") { AboutPricesView() }
                NavigationLink("Privacy") { PrivacyView() }
            }

            Section("Developer") {
                TextField("API base URL", text: $apiDraft)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .keyboardType(.URL)
                Button("Use this address") {
                    app.applyAPIOverride(apiDraft)
                    Task { await app.loadLaunchData() }
                }
                Button("Reset to local default") {
                    app.applyAPIOverride("")
                    apiDraft = APIConfig.defaultBaseURL
                    Task { await app.loadLaunchData() }
                }
                Text("Default is \(APIConfig.defaultBaseURL). Local HTTP is allowed for the simulator.")
                    .font(.caption)
                    .foregroundStyle(DuckTheme.muted)
            }
        }
        .navigationTitle("Menu")
        .navigationBarTitleDisplayMode(.large)
        .onAppear {
            apiDraft = app.apiBaseURL
            brands = app.brands
        }
        .task {
            if app.brands.isEmpty {
                brands = (try? await app.client.brands()) ?? []
            } else {
                brands = app.brands
            }
        }
    }
}

struct BrandListView: View {
    @Environment(AppModel.self) private var app
    var brands: [BrandFacet]
    @State private var loaded: [BrandFacet] = []

    var body: some View {
        List(loaded.isEmpty ? brands : loaded) { brand in
            NavigationLink(value: brand) {
                HStack {
                    Text(brand.brand)
                    Spacer()
                    Text("\(brand.count)")
                        .foregroundStyle(DuckTheme.muted)
                }
            }
        }
        .navigationTitle("Brands")
        .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .task {
            if brands.isEmpty {
                loaded = (try? await app.client.brands()) ?? []
            }
        }
    }
}

struct BrandModelsView: View {
    @Environment(AppModel.self) private var app
    var brand: BrandFacet
    @State private var lines: [ModelLine] = []
    @State private var error: String?

    var body: some View {
        List {
            if let error {
                Text(error).foregroundStyle(DuckTheme.danger)
            }
            ForEach(lines) { line in
                NavigationLink(value: line.model) {
                    HStack(spacing: 12) {
                        WatchPhotoView(model: line.model, height: 56)
                            .frame(width: 56)
                            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                        VStack(alignment: .leading) {
                            Text(line.family).font(.headline)
                            Text("\(line.count) references")
                                .font(.caption)
                                .foregroundStyle(DuckTheme.muted)
                        }
                    }
                }
            }
        }
        .navigationTitle(brand.brand)
        .task {
            do {
                lines = try await app.client.modelLines(brand: brand.brand)
            } catch {
                self.error = error.localizedDescription
            }
        }
    }
}

struct PopularListView: View {
    @Environment(AppModel.self) private var app
    @State private var items: [WatchModel] = []

    var body: some View {
        List(items) { model in
            WatchRowLink(model: model)
        }
        .navigationTitle("Popular watches")
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .task {
            items = (try? await app.client.popular(limit: 24, currency: app.currency, regions: app.regions)) ?? []
            if items.isEmpty {
                items = (try? await app.client.models(ids: HomeView.starterIDs, currency: app.currency, regions: app.regions)) ?? []
            }
        }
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
        .navigationTitle("How prices work")
    }
}

struct PrivacyView: View {
    var body: some View {
        List {
            Text("Favourites, region, currency, recent searches and recently viewed watches stay on this iPhone. There is no account.")
            Text("The app asks the DuckWatch API for catalog data, photos, market prices and museum models.")
        }
        .navigationTitle("Privacy")
    }
}
