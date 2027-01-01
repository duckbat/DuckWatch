import SwiftUI

enum AppTab: Hashable {
    case home, search, favorites, settings
}

struct RootTabView: View {
    @Environment(AppModel.self) private var app
    @State private var safeAreaTop: CGFloat = 59
    @State private var homePath = NavigationPath()
    @State private var searchPath = NavigationPath()
    @State private var favoritesPath = NavigationPath()
    @State private var settingsPath = NavigationPath()
    @State private var searchFocused = false
    @State private var tabBackStack: [AppTab] = []
    @State private var suppressTabHistory = false
    @State private var tabBeforeSwipe: AppTab?
    @State private var tabSwipeInProgress = false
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
                    .navigationDestination(for: PopularListRoute.self) { _ in
                        PopularListView()
                    }
                    .navigationDestination(for: AllBrandWatches.self) { route in
                        BrandFamilyView(brand: route.brand, family: "")
                    }
            }
            .background { DuckInteractivePopEnabler() }
            .duckPageScreen()
            .ignoresSafeArea(.keyboard, edges: .bottom)
            .tabItem { Label("Home", systemImage: "house") }
            .tag(AppTab.home)

            NavigationStack(path: $searchPath) {
                SearchView()
                    .navigationBarTitleDisplayMode(.inline)
            }
            .background { DuckInteractivePopEnabler() }
            .duckPageScreen()
            .ignoresSafeArea(.keyboard, edges: .bottom)
            .tabItem { Label("Search", systemImage: "magnifyingglass") }
            .tag(AppTab.search)

            NavigationStack(path: $favoritesPath) {
                FavoritesView()
                    .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
            }
            .background { DuckInteractivePopEnabler() }
            .duckPageScreen()
            .tabItem { Label("Favourites", systemImage: "heart") }
            .badge(app.favoriteCount)
            .tag(AppTab.favorites)

            NavigationStack(path: $settingsPath) {
                SettingsView()
                    .navigationDestination(for: SettingsRoute.self) { route in
                        switch route {
                        case .currency: CurrencyPickerView()
                        case .region: RegionPickerView()
                        }
                    }
            }
            .background { DuckInteractivePopEnabler() }
            .duckPageScreen()
            .tabItem { Label("Settings", systemImage: "gearshape") }
            .tag(AppTab.settings)
        }
        .background(DuckTheme.page.ignoresSafeArea())
        .background(DuckSafeAreaReader(top: $safeAreaTop))
        .background {
            DuckSwipeBackInstaller(
                searchOpen: searchOpenForSwipe,
                stackOpen: !currentStackIsRoot,
                canPopTab: canSwipeToPreviousTab,
                reduceMotion: reduceMotion,
                onCloseSearch: {
                    DuckHaptics.tap()
                    closeSearch()
                },
                onPopStack: popCurrentStack,
                onBeganTabBack: beginTabBack,
                onEndedTabBack: endTabBack
            )
        }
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
            app.parkedSearch = nil
            app.selectedTab = .search
            DispatchQueue.main.async { keepSearchFocus() }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                keepSearchFocus()
                app.handingSearchToTab = false
            }
        }
        .onChange(of: app.selectedTab) { old, tab in
            if suppressTabHistory {
                suppressTabHistory = false
            } else if old != tab {
                tabBackStack.append(old)
                if tabBackStack.count > 20 {
                    tabBackStack.removeFirst()
                }
            }
            if tab == .search {
                app.restoreParkedSearch()
            } else if searchPath.isEmpty {
                closeSearch()
            } else {
                app.parkSearch()
            }
        }
        .onChange(of: homePath.count) { _, count in
            if count > 0 { closeSearch() }
        }
        .onChange(of: searchPath.count) { _, count in
            guard count > 0 else { return }
            // Going back returns to the same results. Without words there are none, so the field just closes.
            if app.hasSearchText {
                searchFocused = false
            } else {
                closeSearch()
            }
        }
        .sensoryFeedback(.impact(weight: .light), trigger: app.favoriteIDs)
        .sensoryFeedback(.selection, trigger: app.currency)
        .sensoryFeedback(.selection, trigger: app.regions)
        .sensoryFeedback(.selection, trigger: app.selectedTab) { _, _ in
            // Typing on Home also changes the tab, and that is not a tap.
            // A tab swipe changes the tab while the finger is still down.
            !app.handingSearchToTab && !tabSwipeInProgress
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

    private var searchOpenForSwipe: Bool {
        showsSearchChrome && app.searchPresented
    }

    private var currentStackIsRoot: Bool {
        switch app.selectedTab {
        case .home: return homePath.isEmpty
        case .search: return searchPath.isEmpty
        case .favorites: return favoritesPath.isEmpty
        case .settings: return settingsPath.isEmpty
        }
    }

    private var canSwipeToPreviousTab: Bool {
        currentStackIsRoot && tabBackStack.last != nil && tabBackStack.last != app.selectedTab
    }

    private func closeSearch() {
        app.closeSearchChrome()
    }

    private func popCurrentStack() {
        switch app.selectedTab {
        case .home:
            if !homePath.isEmpty { homePath.removeLast() }
        case .search:
            if !searchPath.isEmpty { searchPath.removeLast() }
        case .favorites:
            if !favoritesPath.isEmpty { favoritesPath.removeLast() }
        case .settings:
            if !settingsPath.isEmpty { settingsPath.removeLast() }
        }
    }

    private func beginTabBack() {
        guard let previous = tabBackStack.last, previous != app.selectedTab else { return }
        tabBeforeSwipe = app.selectedTab
        tabSwipeInProgress = true
        suppressTabHistory = true
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            app.selectedTab = previous
        }
    }

    private func endTabBack(commit: Bool) {
        if commit {
            if !tabBackStack.isEmpty {
                tabBackStack.removeLast()
            }
            tabBeforeSwipe = nil
            DuckHaptics.select()
            clearTabSwipeFlag()
            return
        }
        guard let original = tabBeforeSwipe else {
            tabSwipeInProgress = false
            return
        }
        suppressTabHistory = true
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            app.selectedTab = original
        }
        tabBeforeSwipe = nil
        clearTabSwipeFlag()
    }

    /// Keeps the flag up until the tab change has been observed, so the swipe adds no second haptic.
    private func clearTabSwipeFlag() {
        DispatchQueue.main.async {
            tabSwipeInProgress = false
        }
    }

    private func keepSearchFocus() {
        // Search may have been closed while the tab was changing.
        if app.searchPresented { DuckSearchFieldStore.focus() }
    }
}
