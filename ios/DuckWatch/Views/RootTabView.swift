import SwiftUI

enum AppTab: Hashable {
    case home, search, favorites, settings
}

struct RootTabView: View {
    @Environment(AppModel.self) private var app
    @State private var safeAreaTop: CGFloat = 59
    @State private var homePath = NavigationPath()
    @State private var searchPath = NavigationPath()
    @State private var searchFocused = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.selectedTab) {
            NavigationStack(path: $homePath) {
                HomeView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
                    .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
                    .navigationDestination(for: ModelLine.self) { line in
                        BrandFamilyView(brand: line.model.brand, family: line.family)
                    }
            }
            .duckPageScreen()
            .ignoresSafeArea(.keyboard, edges: .bottom)
            .tabItem { Label("Home", systemImage: "house") }
            .tag(AppTab.home)

            NavigationStack(path: $searchPath) {
                SearchView()
                    .navigationBarTitleDisplayMode(.inline)
            }
            .duckPageScreen()
            .ignoresSafeArea(.keyboard, edges: .bottom)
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
        .overlay {
            if showsSearchChrome && app.searchPresented && app.searchQuery.isEmpty {
                Color.clear
                    .contentShape(Rectangle())
                    .ignoresSafeArea()
                    .padding(.bottom, 88)
                    .onTapGesture { closeSearch() }
                    .accessibilityHidden(true)
            }
        }
        .overlay(alignment: .top) {
            if showsSearchChrome {
                DuckSearchChrome(
                    query: $app.searchQuery,
                    isPresented: $app.searchPresented,
                    focused: $searchFocused,
                    onSubmit: { app.searchSubmitCount += 1 },
                    onCancel: {
                        DuckHaptics.tap()
                        closeSearch()
                    }
                )
                .padding(.top, DuckChrome.buttonTop(safeAreaTop: safeAreaTop))
                .padding(.horizontal, DuckChrome.buttonTrailing)
                .ignoresSafeArea(edges: .top)
                .id("duck-search-chrome")
            }
        }
        .background(DismissSearchKeyboard(isActive: showsSearchChrome && searchFocused))
        .onChange(of: searchFocused) { _, focused in
            if !focused && app.handingSearchToTab {
                keepSearchFocus()
                return
            }
            if !focused && app.searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                app.searchPresented = false
            }
        }
        .onChange(of: app.searchQuery) { _, value in
            // First character, paste, or dictation moves the same field onto Search.
            guard app.selectedTab == .home, !value.isEmpty else { return }
            app.handingSearchToTab = true
            // A watch left open on Search would hide the field that is being typed in.
            searchPath = NavigationPath()
            app.selectedTab = .search
            DispatchQueue.main.async { keepSearchFocus() }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                keepSearchFocus()
                app.handingSearchToTab = false
            }
        }
        .onChange(of: app.selectedTab) { _, tab in
            if tab == .home || tab == .favorites || tab == .settings {
                closeSearch()
            }
        }
        .onChange(of: homePath.count) { _, count in
            if count > 0 { closeSearch() }
        }
        .onChange(of: searchPath.count) { _, count in
            if count > 0 { closeSearch() }
        }
        .sensoryFeedback(.impact(weight: .light), trigger: app.favoriteIDs)
        .sensoryFeedback(.selection, trigger: app.currency)
        .sensoryFeedback(.selection, trigger: app.regions)
        .sensoryFeedback(.selection, trigger: app.selectedTab) { _, _ in
            // Typing on Home also changes the tab, and that is not a tap.
            !app.handingSearchToTab
        }
        .task { await app.loadLaunchData() }
    }

    private var showsSearchChrome: Bool {
        switch app.selectedTab {
        case .home: return homePath.isEmpty
        case .search: return searchPath.isEmpty
        case .favorites, .settings: return false
        }
    }

    private func closeSearch() {
        app.closeSearchChrome()
    }

    private func keepSearchFocus() {
        // Search may have been closed while the tab was changing.
        if app.searchPresented { DuckSearchFieldStore.focus() }
    }
}
