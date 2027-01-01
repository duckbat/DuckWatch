import SwiftUI

struct HomeView: View {
    @Environment(AppModel.self) private var app
    @State private var popular: [WatchModel] = []
    @State private var recent: [WatchModel] = []
    @State private var more: [WatchModel] = []
    @State private var morePage = 1
    @State private var morePages = 1
    @State private var loadingMore = false
    @State private var error: String?
    @State private var loading = true

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                HomeCoverView()

                if !recent.isEmpty {
                    sectionHead("Recently viewed")
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(alignment: .top, spacing: 14) {
                            ForEach(recent) { model in
                                NavigationLink(value: model) {
                                    WatchCardView(model: model, compact: true, equalHeight: true)
                                        .frame(width: 124)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(.horizontal, 16)
                    }
                }

                HStack(alignment: .firstTextBaseline) {
                    sectionHead(popularTitle)
                    Spacer()
                    NavigationLink("View all") { PopularListView() }
                        .font(DuckTheme.sans(13, weight: .medium))
                        .foregroundStyle(DuckTheme.ink)
                }
                .padding(.horizontal, 16)

                if loading && popular.isEmpty {
                    ProgressView("Loading watches…")
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 40)
                } else if let error, popular.isEmpty {
                    ContentUnavailableView("Could not load watches", systemImage: "wifi.slash", description: Text(error))
                } else {
                    WatchCarouselView(models: carousel)
                }

                if !more.isEmpty {
                    sectionHead("More watches")
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 28) {
                        ForEach(Array(more.enumerated()), id: \.element.id) { index, model in
                            NavigationLink(value: model) {
                                WatchCardView(model: model, equalHeight: true)
                            }
                            .buttonStyle(.plain)
                            .frame(maxWidth: .infinity, alignment: .top)
                            .onAppear {
                                if model.id == more.last?.id {
                                    Task { await loadMore() }
                                }
                            }
                        }
                    }
                    .padding(.horizontal, 16)
                    if loadingMore {
                        ProgressView()
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                    }
                }
            }
            .padding(.bottom, 88)
            .frame(maxWidth: .infinity)
        }
        .duckPageScreen()
        .safeAreaPadding(.bottom, 24)
        .ignoresSafeArea(edges: .top)
        .toolbar(.hidden, for: .navigationBar)
        .task(id: "\(app.currency)-\(app.regions.joined())-\(app.recentIDs.joined())-\(app.apiBaseURL)") {
            await load()
        }
        .refreshable { await load() }
    }

    private var popularTitle: String {
        popular.count >= 12 ? "Most tracked watches" : "Popular references"
    }

    private var carousel: [WatchModel] {
        if popular.count >= 12 { return Array(popular.prefix(12)) }
        return popular
    }

    private func sectionHead(_ title: String) -> some View {
        Text(title)
            .duckHeading(19, tracking: -0.2)
            .padding(.horizontal, title == "Recently viewed" || title == "More watches" ? 16 : 0)
    }

    @MainActor
    private func load() async {
        loading = true
        error = nil
        more = []
        morePage = 1
        morePages = 1
        do {
            async let tracked = app.client.popular(limit: 12, currency: app.currency, regions: app.regions)
            async let viewed = app.client.models(ids: app.recentIDs, currency: app.currency, regions: app.regions)
            popular = try await tracked
            if popular.count < 12 {
                let missing = HomeView.starterIDs.filter { id in !popular.contains { $0.id == id } }
                let extra = try await app.client.models(ids: missing, currency: app.currency, regions: app.regions)
                popular.append(contentsOf: extra)
                popular = Array(popular.prefix(12))
            }
            let fetched = try await viewed
            let byID = Dictionary(uniqueKeysWithValues: fetched.map { ($0.id, $0) })
            recent = app.recentIDs.compactMap { byID[$0] }
            await loadMore(reset: true)
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }

    @MainActor
    private func loadMore(reset: Bool = false) async {
        if loadingMore { return }
        if !reset && morePage >= morePages { return }
        loadingMore = true
        let page = reset ? 1 : morePage + 1
        do {
            let response = try await app.client.search(
                page: page,
                limit: 24,
                currency: app.currency,
                regions: app.regions
            )
            let shown = Set(popular.map(\.id) + recent.map(\.id) + (reset ? [] : more.map(\.id)))
            let fresh = response.items.filter { !shown.contains($0.id) }
            more = reset ? fresh : more + fresh
            morePage = response.page ?? page
            morePages = response.pages ?? page
        } catch {
            if more.isEmpty { self.error = error.localizedDescription }
        }
        loadingMore = false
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
