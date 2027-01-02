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

        VStack(spacing: 0) {
            TextField("Find a brand", text: $filter)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .font(DuckTheme.sans(15))
                .padding(.horizontal, 14)
                .frame(minHeight: 40)
                .background(DuckTheme.surface, in: Capsule())
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
            List {
                if query.isEmpty, !popular.isEmpty {
                    browseHeading("Popular brands")
                    ForEach(Array(popular.enumerated()), id: \.element.id) { index, brand in
                        brandRow(brand)
                            .listRowSeparator(index == popular.count - 1 ? .hidden : .automatic)
                    }
                }
                browseHeading(query.isEmpty ? "All \(all.count) brands" : "Brands")
                ForEach(shown) { brand in
                    brandRow(brand)
                }
                if !query.isEmpty && shown.isEmpty {
                    Text("No brand matches “\(filter.trimmingCharacters(in: .whitespacesAndNewlines))”.")
                        .foregroundStyle(DuckTheme.ink2)
                        .listRowBackground(DuckTheme.page)
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
        }
        .duckPageScreen()
        .duckPageHeader(title: "Brands and models", largeTitle: true)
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
        .listRowBackground(DuckRowBackground())
    }
}

private func browseHeading(_ title: String) -> some View {
    Text(title)
        .font(DuckTheme.sans(13, weight: .semibold))
        .foregroundStyle(DuckTheme.muted)
        .frame(maxWidth: .infinity, alignment: .leading)
        .listRowBackground(DuckTheme.page)
        .listRowSeparator(.hidden)
        .listRowInsets(EdgeInsets(top: 10, leading: 16, bottom: 4, trailing: 16))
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
                DuckStatusView(kind: .offline, title: "Could not load watches")
                    .frame(minHeight: 280)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            browseHeading("Model lines")
            NavigationLink(value: AllBrandWatches(brand: brand.brand)) {
                HStack {
                    Text("All \(brand.brand) watches")
                    Spacer()
                    Text("\(brand.count)")
                        .foregroundStyle(DuckTheme.muted)
                }
            }
            .listRowBackground(DuckRowBackground())
            .listRowSeparator(lines.isEmpty ? .hidden : .automatic)
            ForEach(Array(lines.enumerated()), id: \.element.id) { index, line in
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
                .listRowBackground(DuckRowBackground())
                .listRowSeparator(index == lines.count - 1 ? .hidden : .automatic)
            }
            if !watches.isEmpty {
                browseHeading("Watches")
                ForEach(watches) { model in
                    WatchRowLink(model: model)
                        .listRowBackground(DuckRowBackground())
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .duckPageHeader(title: brand.brand, largeTitle: true)
        .navigationDestination(for: ModelLine.self) { line in
            BrandFamilyView(brand: brand.brand, family: line.family)
        }
        .navigationDestination(for: AllBrandWatches.self) { route in
            BrandFamilyView(brand: route.brand, family: "")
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

struct AllBrandWatches: Hashable {
    var brand: String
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
                    .listRowBackground(DuckTheme.page)
            } else if let error, watches.isEmpty {
                DuckStatusView(kind: .offline, title: "Could not load watches")
                    .frame(minHeight: 280)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            ForEach(watches) { model in
                WatchRowLink(model: model)
                    .listRowBackground(DuckRowBackground())
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .duckPageScreen()
        .duckPageHeader(title: family.isEmpty ? brand : family, largeTitle: true)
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

struct PopularListRoute: Hashable {}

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
                DuckStatusView(kind: .offline, title: "Could not load watches")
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
        .duckPageHeader(title: "Popular watches", largeTitle: true)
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
