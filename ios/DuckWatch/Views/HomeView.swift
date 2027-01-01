import SwiftUI

struct HomeView: View {
    @Environment(AppModel.self) private var app
    @State private var loadingMore = false
    @State private var error: String?
    @State private var loading = true
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                HomeCoverView()

                if !app.homeRecent.isEmpty {
                    sectionHead("Recently viewed")
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(alignment: .top, spacing: 14) {
                            ForEach(app.homeRecent) { model in
                                NavigationLink(value: model) {
                                    WatchCardView(model: model, compact: true, equalHeight: true)
                                        .frame(width: 124)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.bottom, 12)
                    }
                    .scrollClipDisabled()
                }

                HStack(alignment: .firstTextBaseline) {
                    sectionHead(popularTitle)
                    Spacer()
                    NavigationLink("View all", value: PopularListRoute())
                        .font(DuckTheme.sans(13, weight: .medium))
                        .foregroundStyle(DuckTheme.ink)
                }
                .padding(.horizontal, 16)

                if loading && app.homePopular.isEmpty {
                    ProgressView("Loading watches…")
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 40)
                } else if let error, app.homePopular.isEmpty {
                    DuckStatusView(kind: .offline, title: "Could not load watches", retry: retry)
                        .frame(minHeight: 420)
                } else {
                    WatchCarouselView(models: carousel)
                }

                if !app.homeMore.isEmpty {
                    sectionHead("More watches")
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 28) {
                        ForEach(Array(app.homeMore.enumerated()), id: \.element.id) { index, model in
                            NavigationLink(value: model) {
                                WatchCardView(model: model, equalHeight: true)
                            }
                            .buttonStyle(.plain)
                            .frame(maxWidth: .infinity, alignment: .top)
                            .onAppear {
                                if model.id == app.homeMore.last?.id {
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

                if error != nil, !loading, !app.homePopular.isEmpty {
                    VStack(spacing: 12) {
                        Text("Some watches could not load.")
                            .font(DuckTheme.sans(14))
                            .foregroundStyle(DuckTheme.ink2)
                        DuckGlassTextButton(title: "Try again", action: retry)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                }
            }
            .padding(.bottom, 88)
            .frame(maxWidth: .infinity)
        }
        .duckPullToSearch()
        .duckPageScreen()
        .safeAreaPadding(.bottom, 24)
        .ignoresSafeArea(edges: .top)
        .toolbar(.hidden, for: .navigationBar)
        .duckHideScrollEdge()
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Home")
        .duckSearchBar()
        .task(id: scopeKey) {
            await load(force: false)
        }
        .task(id: app.recentIDs.joined(separator: ",")) {
            await refreshRecent()
        }
        .onChange(of: scenePhase) { _, phase in
            // Closing Control Center also counts, so turning the network back on there reloads by itself.
            if phase == .active, error != nil, !loading { retry() }
        }
    }

    private var scopeKey: String {
        "\(app.currency)-\(app.regions.joined(separator: ","))-\(app.apiBaseURL)"
    }

    private var popularTitle: String {
        app.homePopular.count >= 12 ? "Most tracked watches" : "Popular references"
    }

    private var carousel: [WatchModel] {
        if app.homePopular.count >= 12 { return Array(app.homePopular.prefix(12)) }
        return app.homePopular
    }

    private func sectionHead(_ title: String) -> some View {
        Text(title)
            .font(DuckTheme.title(22))
            .tracking(-0.3)
            .foregroundStyle(DuckTheme.ink)
            .padding(.horizontal, title == "Recently viewed" || title == "More watches" ? 16 : 0)
    }

    private func retry() {
        Task { await load(force: true) }
    }

    @MainActor
    private func load(force: Bool) async {
        let recentKey = app.recentIDs.joined(separator: ",")
        let scopeChanged = app.homeScope != scopeKey
        let recentChanged = app.homeRecentKey != recentKey
        if !force && !scopeChanged && !app.homePopular.isEmpty && error == nil {
            if recentChanged { await refreshRecent() }
            return
        }
        loading = true
        error = nil
        do {
            async let tracked = app.client.popular(limit: 12, currency: app.currency, regions: app.regions)
            async let viewed = app.client.models(ids: app.recentIDs, currency: app.currency, regions: app.regions)
            var popular = try await tracked
            if popular.count < 12 {
                let missing = HomeView.starterIDs.filter { id in !popular.contains { $0.id == id } }
                let extra = try await app.client.models(ids: missing, currency: app.currency, regions: app.regions)
                popular.append(contentsOf: extra)
                popular = Array(popular.prefix(12))
            }
            let fetched = try await viewed
            let byID = Dictionary(uniqueKeysWithValues: fetched.map { ($0.id, $0) })
            app.homePopular = popular
            app.homeRecent = app.recentIDs.compactMap { byID[$0] }
            app.homeScope = scopeKey
            app.homeRecentKey = recentKey
            await loadMore(reset: true)
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }

    private func refreshRecent() async {
        let recentKey = app.recentIDs.joined(separator: ",")
        guard app.homeRecentKey != recentKey else { return }
        do {
            let fetched = try await app.client.models(ids: app.recentIDs, currency: app.currency, regions: app.regions)
            let byID = Dictionary(uniqueKeysWithValues: fetched.map { ($0.id, $0) })
            app.homeRecent = app.recentIDs.compactMap { byID[$0] }
            app.homeRecentKey = recentKey
        } catch {
            if app.homeRecent.isEmpty { self.error = error.localizedDescription }
        }
    }

    @MainActor
    private func loadMore(reset: Bool = false) async {
        if loadingMore { return }
        if !reset && app.homeMorePage >= app.homeMorePages { return }
        loadingMore = true
        let page = reset ? 1 : app.homeMorePage + 1
        do {
            let response = try await app.client.search(
                page: page,
                limit: 24,
                currency: app.currency,
                regions: app.regions
            )
            let shown = Set(app.homePopular.map(\.id) + app.homeRecent.map(\.id) + (reset ? [] : app.homeMore.map(\.id)))
            let fresh = response.items.filter { !shown.contains($0.id) }
            app.homeMore = reset ? fresh : app.homeMore + fresh
            app.homeMorePage = response.page ?? page
            app.homeMorePages = response.pages ?? page
        } catch {
            if app.homeMore.isEmpty { self.error = error.localizedDescription }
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
