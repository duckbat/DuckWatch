import SwiftUI

enum AppTab: Hashable {
    case home, search, favorites, settings
}

struct RootTabView: View {
    @Environment(AppModel.self) private var app
    @State private var safeAreaTop: CGFloat = 59

    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.selectedTab) {
            NavigationStack {
                HomeView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
                    .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
                    .navigationDestination(for: ModelLine.self) { line in
                        BrandFamilyView(brand: line.model.brand, family: line.family)
                    }
            }
            .duckPageScreen()
            .tabItem { Label("Home", systemImage: "house") }
            .tag(AppTab.home)

            NavigationStack {
                SearchView()
                    .navigationBarTitleDisplayMode(.inline)
            }
            .duckPageScreen()
            .tabItem { Label("Search", systemImage: "magnifyingglass") }
            .tag(AppTab.search)

            NavigationStack {
                FavoritesView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .duckPageScreen()
            .tabItem { Label("Favourites", systemImage: "heart") }
            .badge(app.favoriteCount)
            .tag(AppTab.favorites)

            NavigationStack {
                SettingsView()
            }
            .duckPageScreen()
            .tabItem { Label("Settings", systemImage: "gearshape") }
            .tag(AppTab.settings)
        }
        .background(DuckTheme.page.ignoresSafeArea())
        .background(DuckSafeAreaReader(top: $safeAreaTop))
        .environment(\.duckSafeAreaTop, safeAreaTop)
        .task { await app.loadLaunchData() }
    }
}
