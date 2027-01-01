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
            .tabItem { Label("Home", systemImage: "house") }
            .tag(AppTab.home)

            NavigationStack {
                SearchView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .tabItem { Label("Search", systemImage: "magnifyingglass") }
            .tag(AppTab.search)

            NavigationStack {
                MuseumView()
                    .navigationDestination(for: Exhibit.self) { ExhibitDetailView(exhibit: $0) }
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .tabItem { Label("Museum", systemImage: "building.columns") }
            .tag(AppTab.museum)

            NavigationStack {
                FavoritesView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .tabItem { Label("Favourites", systemImage: "heart") }
            .badge(app.favoriteCount)
            .tag(AppTab.favorites)

            NavigationStack {
                MenuView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
                    .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
            }
            .tabItem { Label("Menu", systemImage: "line.3.horizontal") }
            .tag(AppTab.menu)
        }
        .toolbarBackground(.ultraThinMaterial, for: .tabBar)
        .task { await app.loadLaunchData() }
    }
}
