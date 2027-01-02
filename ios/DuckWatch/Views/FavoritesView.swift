import SwiftUI

struct FavoritesView: View {
    @Environment(AppModel.self) private var app
    @State private var watches: [WatchModel] = []
    @State private var error: String?
    @State private var loading = false
    @State private var openPile: String?
    @Environment(\.duckSafeAreaTop) private var safeAreaTop

    var body: some View {
        GeometryReader { geo in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    DuckPageTitle(title: "Favourites")
                        .overlay(alignment: .topTrailing) { stackToggle }
                    favoritesBody(width: geo.size.width, minHeight: max(280, geo.size.height - 160))
                }
                .frame(minHeight: geo.size.height, alignment: .top)
                .background {
                    if openPile != nil {
                        Color.clear
                            .contentShape(Rectangle())
                            .onTapGesture { openPile = nil }
                            .accessibilityHidden(true)
                    }
                }
            }
        }
        .duckPageScreen()
        .ignoresSafeArea(edges: .top)
        .navigationTitle("Favourites")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .navigationBar)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Favourites")
        .task(id: "\(app.favoriteIDs.joined())-\(app.currency)-\(app.regions.joined())") {
            await load()
        }
    }

    /// A watch whose heart was just cleared leaves before the new list arrives.
    private var favorites: [WatchModel] {
        watches.filter { app.isFavorite($0.id) }
    }

    @ViewBuilder
    private var stackToggle: some View {
        if FavoritesPlan.canStack(favorites.count) {
            StackToggleButton(stacked: app.favoritesStacked) {
                openPile = nil
                app.setFavoritesStacked(!app.favoritesStacked)
            }
            .padding(.top, DuckChrome.buttonTop(safeAreaTop: safeAreaTop))
            .padding(.trailing, DuckChrome.buttonTrailing)
        }
    }

    @ViewBuilder
    private func favoritesBody(width: CGFloat, minHeight: CGFloat) -> some View {
        if app.favoriteIDs.isEmpty {
            DuckStatusView(kind: .love, title: "No favourites yet")
                .frame(maxWidth: .infinity, minHeight: minHeight)
        } else if loading && favorites.isEmpty {
            ProgressView("Loading favourites…")
                .frame(maxWidth: .infinity, minHeight: minHeight)
        } else if let error, favorites.isEmpty {
            DuckStatusView(kind: .offline, title: "Could not load favourites")
                .frame(maxWidth: .infinity, minHeight: minHeight)
        } else {
            FavoritesWallView(
                watches: favorites,
                width: width - FavoritesWallView.sideMargin * 2,
                stacked: app.favoritesStacked && FavoritesPlan.canStack(favorites.count),
                open: $openPile
            )
            .padding(.horizontal, FavoritesWallView.sideMargin)
            .padding(.bottom, 16)
        }
    }

    @MainActor
    private func load() async {
        guard !app.favoriteIDs.isEmpty else {
            watches = []
            return
        }
        loading = true
        error = nil
        do {
            let fetched = try await app.client.models(ids: app.favoriteIDs, currency: app.currency, regions: app.regions)
            let byID = Dictionary(uniqueKeysWithValues: fetched.map { ($0.id, $0) })
            watches = app.favoriteIDs.compactMap { byID[$0] }
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }
}
