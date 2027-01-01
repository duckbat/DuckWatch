import SwiftUI

struct BrandListView: View {
    @Environment(AppModel.self) private var app
    var brands: [BrandFacet]
    @State private var loaded: [BrandFacet] = []
    @State private var filter = ""

    private let popularNames = [
        "Rolex", "Omega", "Tudor", "Cartier", "Patek Philippe", "Audemars Piguet",
        "Seiko", "Grand Seiko", "TAG Heuer", "Breitling", "IWC", "Longines",
    ]

    var body: some View {
        let all = loaded.isEmpty ? brands : loaded
        let query = filter.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let shown = all.filter { query.isEmpty || $0.brand.lowercased().contains(query) }
        let popular = popularNames.compactMap { name in all.first { $0.brand == name } }

        List {
            if query.isEmpty, !popular.isEmpty {
                Section("Popular brands") {
                    ForEach(popular) { brand in
                        brandRow(brand)
                    }
                }
            }
            Section(query.isEmpty ? "All \(all.count) brands" : "Brands") {
                ForEach(shown) { brand in
                    brandRow(brand)
                }
            }
            if !query.isEmpty && shown.isEmpty {
                Text("No brand matches “\(filter.trimmingCharacters(in: .whitespacesAndNewlines))”.")
                    .foregroundStyle(DuckTheme.ink2)
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .navigationTitle("Brands and models")
        .searchable(text: $filter, prompt: "Find a brand")
        .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
        .navigationDestination(for: ModelLine.self) { line in
            BrandFamilyView(brand: line.model.brand, family: line.family)
        }
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .task {
            if brands.isEmpty {
                loaded = (try? await app.client.brands()) ?? []
            }
        }
    }

    private func brandRow(_ brand: BrandFacet) -> some View {
        NavigationLink(value: brand) {
            HStack {
                Text(brand.brand)
                    .foregroundStyle(DuckTheme.ink)
                Spacer()
                Text("\(brand.count)")
                    .foregroundStyle(DuckTheme.muted)
            }
        }
        .listRowBackground(DuckTheme.page)
    }
}

struct BrandModelsView: View {
    @Environment(AppModel.self) private var app
    var brand: BrandFacet
    @State private var lines: [ModelLine] = []
    @State private var watches: [WatchModel] = []
    @State private var error: String?

    var body: some View {
        List {
            if let error {
                DuckStatusView(kind: .offline, title: "Could not load watches", detail: error)
                    .frame(minHeight: 280)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            Section("Model lines") {
                NavigationLink {
                    BrandFamilyView(brand: brand.brand, family: "")
                } label: {
                    HStack {
                        Text("All \(brand.brand) watches")
                        Spacer()
                        Text("\(brand.count)")
                            .foregroundStyle(DuckTheme.muted)
                    }
                }
                ForEach(lines) { line in
                    NavigationLink(value: line) {
                        HStack(spacing: 12) {
                            WatchPhotoView(model: line.model, height: 48)
                                .frame(width: 48)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(line.family)
                                    .font(DuckTheme.sans(15, weight: .medium))
                                    .foregroundStyle(DuckTheme.ink)
                                Text("\(line.count) references")
                                    .font(DuckTheme.sans(12))
                                    .foregroundStyle(DuckTheme.muted)
                            }
                        }
                    }
                }
            }
            if !watches.isEmpty {
                Section("Watches") {
                    ForEach(watches) { model in
                        WatchRowLink(model: model)
                    }
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .navigationTitle(brand.brand)
        .navigationDestination(for: ModelLine.self) { line in
            BrandFamilyView(brand: brand.brand, family: line.family)
        }
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .task {
            do {
                async let loadedLines = app.client.modelLines(brand: brand.brand)
                async let loadedWatches = app.client.search(
                    brand: brand.brand,
                    limit: 24,
                    currency: app.currency,
                    regions: app.regions
                )
                lines = try await loadedLines
                watches = try await loadedWatches.items
            } catch {
                self.error = error.localizedDescription
            }
        }
    }
}

struct BrandFamilyView: View {
    @Environment(AppModel.self) private var app
    var brand: String
    var family: String
    @State private var watches: [WatchModel] = []
    @State private var error: String?
    @State private var loading = true

    var body: some View {
        List {
            if loading && watches.isEmpty {
                ProgressView()
            } else if let error, watches.isEmpty {
                DuckStatusView(kind: .offline, title: "Could not load watches", detail: error)
                    .frame(minHeight: 280)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            ForEach(watches) { model in
                WatchRowLink(model: model)
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .navigationTitle(family.isEmpty ? brand : family)
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .task { await load() }
    }

    @MainActor
    private func load() async {
        loading = true
        error = nil
        do {
            let response = try await app.client.search(
                brand: brand,
                family: family,
                limit: 24,
                currency: app.currency,
                regions: app.regions
            )
            watches = response.items
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }
}

struct PopularListView: View {
    @Environment(AppModel.self) private var app
    @State private var items: [WatchModel] = []
    @State private var loading = true
    @State private var error: String?

    var body: some View {
        Group {
            if loading && items.isEmpty {
                ProgressView("Loading watches…")
            } else if let error, items.isEmpty {
                DuckStatusView(kind: .offline, title: "Could not load watches", detail: error)
            } else {
                ScrollView {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 28) {
                        ForEach(Array(items.enumerated()), id: \.element.id) { index, model in
                            NavigationLink(value: model) {
                                WatchCardView(model: model, framed: true, frameIndex: index)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 12)
                }
            }
        }
        .duckPageScreen()
        .navigationTitle("Popular watches")
        .navigationBarTitleDisplayMode(.large)
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .task(id: "\(app.currency)-\(app.regions.joined())-\(app.apiBaseURL)") {
            await load()
        }
    }

    @MainActor
    private func load() async {
        loading = true
        error = nil
        do {
            items = try await app.client.popular(limit: 16, currency: app.currency, regions: app.regions)
            if items.isEmpty {
                items = try await app.client.models(ids: HomeView.starterIDs, currency: app.currency, regions: app.regions)
            }
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }
}
