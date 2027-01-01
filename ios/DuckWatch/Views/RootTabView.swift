import SwiftUI

enum AppTab: Hashable {
    case home, search, museum, favorites, menu
}

struct RootTabView: View {
    @Environment(AppModel.self) private var app
    @State private var tab: AppTab = .home

    var body: some View {
        TabView(selection: $tab) {
            NavigationStack {
                HomeView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
                    .navigationDestination(for: Exhibit.self) { ExhibitDetailView(exhibit: $0) }
            }
            .duckPageScreen()
            .tabItem { Label("Home", systemImage: "house") }
            .tag(AppTab.home)

            NavigationStack {
                SearchView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .duckPageScreen()
            .tabItem { Label("Search", systemImage: "magnifyingglass") }
            .tag(AppTab.search)

            NavigationStack {
                MuseumView()
                    .navigationDestination(for: Exhibit.self) { ExhibitDetailView(exhibit: $0) }
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .duckPageScreen()
            .tabItem { Label("Museum", systemImage: "building.columns") }
            .tag(AppTab.museum)

            NavigationStack {
                FavoritesView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .duckPageScreen()
            .tabItem { Label("Favourites", systemImage: "heart") }
            .badge(app.favoriteCount)
            .tag(AppTab.favorites)

            NavigationStack {
                MenuView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
                    .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
            }
            .duckPageScreen()
            .tabItem { Label("Menu", systemImage: "line.3.horizontal") }
            .tag(AppTab.menu)
        }
        .background(DuckTheme.page.ignoresSafeArea())
        .toolbarBackground(.ultraThinMaterial, for: .tabBar)
        .toolbarBackground(DuckTheme.page, for: .navigationBar)
        .task { await app.loadLaunchData() }
    }
}
