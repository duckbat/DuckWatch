import SwiftUI

struct HomeView: View {
    @Environment(AppModel.self) private var app
    @State private var popular: [WatchModel] = []
    @State private var recent: [WatchModel] = []
    @State private var error: String?
    @State private var loading = true

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                NavigationLink {
                    SearchView()
                        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
                } label: {
                    HStack {
                        Image(systemName: "magnifyingglass")
                        Text("Search by brand, model or reference")
                        Spacer()
                    }
                    .foregroundStyle(DuckTheme.muted)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 12)
                    .duckGlass(cornerRadius: 24)
                }
                .buttonStyle(.plain)

                if !recent.isEmpty {
                    sectionTitle("Recently viewed")
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(alignment: .top, spacing: 14) {
                            ForEach(recent) { model in
                                NavigationLink(value: model) {
                                    WatchCardView(model: model, compact: true)
                                        .frame(width: 150)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }

                HStack {
                    sectionTitle(popular.isEmpty ? "Popular references" : "Most tracked watches")
                    Spacer()
                    NavigationLink("Brands") { BrandListView(brands: app.brands) }
                        .font(.subheadline)
                }

                if loading && popular.isEmpty {
                    ProgressView("Loading watches…")
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 40)
                } else if let error, popular.isEmpty {
                    ContentUnavailableView("Could not load watches", systemImage: "wifi.slash", description: Text(error))
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 18) {
                        ForEach(popular) { model in
                            NavigationLink(value: model) {
                                WatchCardView(model: model)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }

                NavigationLink(value: MuseumCatalog.exhibits.first { $0.id == "calibre-3235" }!) {
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Calibre 3235")
                                .font(.headline)
                            Text("Open the movement in the museum.")
                                .font(.subheadline)
                                .foregroundStyle(DuckTheme.ink2)
                        }
                        Spacer()
                        Image(systemName: "chevron.right")
                            .foregroundStyle(DuckTheme.muted)
                    }
                    .padding(16)
                    .background(DuckTheme.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
                .buttonStyle(.plain)
            }
            .padding(16)
        }
        .background(DuckTheme.page)
        .navigationTitle("DuckWatch")
        .navigationBarTitleDisplayMode(.large)
        .task(id: "\(app.currency)-\(app.regions.joined())-\(app.recentIDs.joined())-\(app.apiBaseURL)") {
            await load()
        }
        .refreshable { await load() }
    }

    private func sectionTitle(_ title: String) -> some View {
        Text(title)
            .font(.title3.weight(.semibold))
            .foregroundStyle(DuckTheme.ink)
    }

    @MainActor
    private func load() async {
        loading = true
        error = nil
        do {
            async let tracked = app.client.popular(limit: 12, currency: app.currency, regions: app.regions)
            async let viewed = app.client.models(ids: app.recentIDs, currency: app.currency, regions: app.regions)
            popular = try await tracked
            if popular.isEmpty {
                popular = try await app.client.models(ids: HomeView.starterIDs, currency: app.currency, regions: app.regions)
            }
            let fetched = try await viewed
            let byID = Dictionary(uniqueKeysWithValues: fetched.map { ($0.id, $0) })
            recent = app.recentIDs.compactMap { byID[$0] }
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }

    /// Shown when the local archive has no most-tracked prices yet.
    static let starterIDs = [
        "rolex-124060",
        "omega-31030425001001",
        "tudor-79030n",
        "cartier-wssa0029",
        "seiko-spb143",
        "grandseiko-sbga211",
    ]
}
