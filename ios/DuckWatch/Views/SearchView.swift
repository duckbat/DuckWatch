import SwiftUI
import UIKit

struct SearchView: View {
    @Environment(AppModel.self) private var app
    @State private var submitted = ""
    @State private var suggestions: [WatchModel] = []
    @State private var results: [WatchModel] = []
    @State private var brands: [BrandFacet] = []
    @State private var filters = SearchFilterState()
    @State private var facets = SearchFacets()
    @State private var total = 0
    @State private var page = 1
    @State private var pages = 1
    @State private var showFilters = false
    @State private var loading = false
    @State private var error: String?
    @State private var loadGeneration = 0
    /// The filters the page already accounts for. Anything else came from the filter sheet and needs a search.
    @State private var appliedFilters = SearchFilterState()
    /// The saved entry of the search on screen, which changes along with its filters.
    @State private var recentID: RecentSearch.ID?
    /// Set when the field opens over results, so closing it also ends a search that has only filters.
    @State private var closingEndsSearch = false
    @State private var markHidden = false
    @Environment(\.duckSafeAreaTop) private var safeAreaTop
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var query: String { app.searchQuery }
    private var searchPresented: Bool { app.searchPresented }

    var body: some View {
        Group {
            if showingIdle {
                idleList
            } else {
                resultsList
            }
        }
        .duckPullToSearch()
        .duckPageScreen()
        .navigationTitle("Search")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .navigationBar)
        .ignoresSafeArea(edges: .top)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Search")
        .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
        .navigationDestination(for: ModelLine.self) { line in
            BrandFamilyView(brand: line.model.brand, family: line.family)
        }
        .navigationDestination(for: AllBrandWatches.self) { route in
            BrandFamilyView(brand: route.brand, family: "")
        }
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .sheet(isPresented: $showFilters) {
            FilterSheet(
                facets: facets,
                total: error == nil ? total : nil,
                loading: loading,
                currency: app.currency,
                filters: $filters
            )
        }
        .onChange(of: app.searchQuery) { _, value in
            if app.parkedSearch != nil { return }
            if app.hasSearchText {
                // Typing on Home starts a new search, also when one with only filters was left open here.
                if submitted.isEmpty, app.handingSearchToTab || app.selectedTab == .home { setFilters(SearchFilterState()) }
            } else if !submitted.isEmpty {
                endSearch()
            }
            Task { await loadSuggestions(value) }
        }
        .onChange(of: app.parkedSearch) { parked, current in
            // Typing on Home starts a new search. Coming back to Search puts the parked words in the field again.
            if current == nil, app.searchQuery != parked { endSearch() }
        }
        .onChange(of: app.searchSubmitCount) { _, _ in
            runSearch()
        }
        .onChange(of: app.searchPresented, initial: true) { _, presented in
            if presented {
                markHidden = true
                closingEndsSearch = !showingIdle
            } else {
                // Closing also drops the keyboard and swaps the rows, and the list applies all of that without animation.
                // The duck waits one turn so its fade is not swallowed.
                DispatchQueue.main.async { markHidden = app.searchPresented }
            }
            if !presented && app.parkedSearch == nil && !app.hasSearchText && closingEndsSearch {
                endSearch()
            }
        }
        .onChange(of: filters) { _, _ in
            guard filters != appliedFilters else { return }
            appliedFilters = filters
            runSearch()
        }
        .onChange(of: [app.currency] + app.regions) { old, new in
            setFilters(filters.converted(from: old[0], to: new[0], fx: app.fx))
            // Not `runSearch`, because the field is empty while the search is parked.
            if !showingIdle { Task { await loadResults(page: 1, append: false) } }
        }
        .task {
            if brands.isEmpty {
                brands = app.brands.isEmpty ? ((try? await app.client.brands()) ?? []) : app.brands
            }
            if app.fx == nil { app.fx = try? await app.client.fx() }
        }
        .onAppear {
            if query.trimmingCharacters(in: .whitespacesAndNewlines).count >= 2 {
                Task { await loadSuggestions(query) }
            }
        }
    }

    private var showingIdle: Bool {
        submitted.isEmpty && !filters.isActive
    }

    private func clearResults() {
        loadGeneration += 1
        submitted = ""
        recentID = nil
        suggestions = []
        results = []
        total = 0
        page = 1
        pages = 1
        loading = false
        error = nil
    }

    /// Changes the filters without starting a search.
    private func setFilters(_ value: SearchFilterState) {
        filters = value
        appliedFilters = value
    }

    private func endSearch() {
        clearResults()
        setFilters(SearchFilterState())
        closingEndsSearch = false
    }

    private var idleList: some View {
        let allBrands = brands.isEmpty ? app.brands : brands
        let popularBrands = Self.popularBrandNames.compactMap { name in allBrands.first { $0.brand == name } }

        return List {
            searchBrandRow
            if query.trimmingCharacters(in: .whitespaces).count >= 2 {
                searchHeadingRow("Suggestions")
                ForEach(suggestions) { model in
                    WatchRowLink(model: model)
                        .listRowBackground(DuckRowBackground())
                }
            } else {
                if !app.recentSearches.isEmpty {
                    HStack(alignment: .center) {
                        Text("Recently searched")
                            .font(DuckTheme.sans(13, weight: .semibold))
                            .foregroundStyle(DuckTheme.muted)
                        Spacer(minLength: 16)
                        Button("Clear") {
                            DuckHaptics.tap()
                            app.clearRecentSearches()
                        }
                        .font(DuckTheme.sans(12, weight: .regular))
                        .foregroundStyle(DuckTheme.accentText)
                        .padding(.leading, 20)
                        .padding(.vertical, 10)
                    }
                    .listRowBackground(DuckTheme.page)
                    .listRowSeparator(.hidden)
                    .listRowInsets(EdgeInsets(top: 10, leading: 16, bottom: 4, trailing: 16))

                    ForEach(app.recentSearches) { item in
                        recentRow(item)
                            .listRowSeparator(item.id == app.recentSearches.last?.id ? .hidden : .automatic)
                    }
                }
                searchHeadingRow("Popular searches")
                ForEach(Array(DuckTheme.popularSearches.enumerated()), id: \.element) { index, item in
                    Button {
                        pickSearch(RecentSearch(text: item, currency: app.currency))
                    } label: {
                        HStack(spacing: 10) {
                            Image(systemName: "chart.line.uptrend.xyaxis")
                                .font(.system(size: 14, weight: .medium))
                                .foregroundStyle(DuckTheme.accentText)
                                .frame(width: 18)
                            Text(item)
                                .foregroundStyle(DuckTheme.ink)
                        }
                    }
                    .listRowBackground(DuckRowBackground())
                    .listRowSeparator(index == DuckTheme.popularSearches.count - 1 ? .hidden : .automatic)
                }
                searchHeadingRow("Brands and models")
                ForEach(popularBrands) { brand in
                    brandRow(brand)
                }
                ForEach(allBrands.filter { brand in !popularBrands.contains(where: { $0.id == brand.id }) }) { brand in
                    brandRow(brand)
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .scrollDismissesKeyboard(app.handingSearchToTab || app.pullingSearchOpen ? .never : .immediately)
        .background(DuckTheme.page)
        .font(DuckTheme.sans(15))
    }

    private var searchBrandRow: some View {
        DuckLogoMark()
            .modifier(DuckSearchMarkFade(presented: searchPresented || markHidden, reduceMotion: reduceMotion))
            .accessibilityHidden(searchPresented)
            .listRowBackground(DuckTheme.page)
            .listRowSeparator(.hidden)
            .listRowInsets(EdgeInsets(top: DuckChrome.brandTop(safeAreaTop: safeAreaTop), leading: DuckChrome.brandLeading, bottom: 12, trailing: 20))
    }

    private func recentRow(_ item: RecentSearch) -> some View {
        let labels = item.filterLabels(in: app.currency, fx: app.fx)
        return Button {
            pickSearch(item)
        } label: {
            HStack(spacing: 10) {
                phosphorIcon(isBrandSearch(item.text) ? "PhosphorTag" : "PhosphorWatch")
                RecentSearchLabel(name: item.text, filters: labels)
            }
        }
        .accessibilityLabel(([item.text] + labels).filter { !$0.isEmpty }.joined(separator: ", "))
        .listRowBackground(RecentDeleteGlass())
        .swipeActions(edge: .trailing, allowsFullSwipe: true) {
            Button(role: .destructive) {
                DuckHaptics.tap()
                app.removeRecentSearch(item.id)
            } label: {
                Label {
                    Text("Delete")
                } icon: {
                    if #available(iOS 26, *) { Image(uiImage: UIImage()) } else { Image(systemName: "trash") }
                }
                .labelStyle(.iconOnly)
            }
            .tint(RecentDeleteGlass.systemTint)
        }
    }

    private func searchHeadingRow(_ title: String) -> some View {
        Text(title)
            .font(DuckTheme.sans(13, weight: .semibold))
            .foregroundStyle(DuckTheme.muted)
            .frame(maxWidth: .infinity, alignment: .leading)
            .listRowBackground(SoftTopPage())
            .listRowSeparator(.hidden)
            .listRowInsets(EdgeInsets(top: 10, leading: 16, bottom: 4, trailing: 16))
    }

    private func brandRow(_ brand: BrandFacet) -> some View {
        NavigationLink(value: brand) {
            HStack(spacing: 10) {
                phosphorIcon("PhosphorTag")
                Text(brand.brand)
                    .foregroundStyle(DuckTheme.ink)
                Spacer()
                Text("\(brand.count)")
                    .foregroundStyle(DuckTheme.muted)
            }
        }
        .listRowBackground(DuckRowBackground())
    }

    private func phosphorIcon(_ name: String) -> some View {
        Image(name)
            .renderingMode(.template)
            .resizable()
            .scaledToFit()
            .foregroundStyle(DuckTheme.accentText)
            .frame(width: 18, height: 18)
    }

    private func isBrandSearch(_ item: String) -> Bool {
        let names = (brands.isEmpty ? app.brands : brands).map(\.brand)
        return names.contains { $0.caseInsensitiveCompare(item) == .orderedSame }
    }

    private static let popularBrandNames = [
        "Rolex", "Omega", "Tudor", "Cartier", "Patek Philippe", "Audemars Piguet",
        "Seiko", "Grand Seiko", "TAG Heuer", "Breitling", "IWC", "Longines",
    ]

    private var resultsList: some View {
        List {
            searchBrandRow
            HStack(alignment: .center, spacing: 12) {
                Text(total == 1 ? "1 watch" : "\(total) watches")
                    .foregroundStyle(DuckTheme.ink2)
                Spacer(minLength: 8)
                DuckGlassChip(
                    systemName: "line.3.horizontal.decrease",
                    title: "Filters",
                    count: filters.activeCount,
                    active: filters.isActive
                ) {
                    showFilters = true
                }
            }
            .listRowBackground(DuckTheme.page)
            .listRowSeparator(.hidden)

            if loading && results.isEmpty {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .listRowBackground(DuckTheme.page)
            } else if let error {
                DuckStatusView(kind: .offline, title: "Could not load watches")
                    .frame(minHeight: 320)
                    .listRowBackground(DuckTheme.page)
                    .listRowSeparator(.hidden)
            } else if results.isEmpty {
                Text("No watches match this search.")
                    .foregroundStyle(DuckTheme.ink2)
                    .listRowBackground(DuckTheme.page)
                    .listRowSeparator(.hidden)
            } else {
                ForEach(results) { model in
                    WatchRowLink(model: model)
                        .listRowBackground(DuckRowBackground())
                }
                if page < pages {
                    Button("Load more") {
                        Task { await loadResults(page: page + 1, append: true) }
                    }
                    .frame(maxWidth: .infinity)
                    .listRowBackground(DuckRowBackground())
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .scrollDismissesKeyboard(app.handingSearchToTab || app.pullingSearchOpen ? .never : .immediately)
        .background(DuckTheme.page)
    }

    private func pickSearch(_ item: RecentSearch) {
        DuckHaptics.tap()
        setFilters(item.filters(in: app.currency, fx: app.fx))
        submitted = item.text
        recentID = item.id
        // An open field without words would cover the results.
        app.searchQuery = item.text
        app.searchPresented = !item.text.isEmpty
        closingEndsSearch = false
        // Saved as it was, so a price range is not converted again and again.
        app.rememberSearch(item)
        Task { await loadResults(page: 1, append: false) }
    }

    private func runSearch() {
        let words = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let sameSearch = words.caseInsensitiveCompare(submitted) == .orderedSame
        submitted = words
        let search = RecentSearch(
            id: sameSearch ? recentID ?? UUID() : UUID(),
            text: words,
            filters: filters,
            currency: app.currency
        )
        recentID = search.id
        app.rememberSearch(search)
        Task { await loadResults(page: 1, append: false) }
    }

    @MainActor
    private func loadSuggestions(_ value: String) async {
        let q = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard q.count >= 2 else {
            suggestions = []
            return
        }
        do {
            let response = try await app.client.search(q: q, limit: 6, currency: app.currency, regions: app.regions)
            if query.trimmingCharacters(in: .whitespacesAndNewlines) == q {
                suggestions = response.items
            }
        } catch {
            suggestions = []
        }
    }

    @MainActor
    private func loadResults(page: Int, append: Bool) async {
        loadGeneration += 1
        let generation = loadGeneration
        loading = true
        error = nil
        do {
            let response = try await app.client.search(
                q: submitted,
                filters: filters.query,
                counts: !append,
                page: page,
                limit: 24,
                currency: app.currency,
                regions: app.regions
            )
            guard generation == loadGeneration else { return }
            results = append ? results + response.items : response.items
            total = response.total ?? results.count
            self.page = response.page ?? page
            pages = response.pages ?? 1
            if !append { facets = response.availableFacets }
        } catch {
            guard generation == loadGeneration else { return }
            self.error = error.localizedDescription
        }
        if generation == loadGeneration {
            loading = false
        }
    }
}

/// The system's swipe button is a wide, tinted capsule, and no tint turns it into round glass.
/// So that button is left invisible, and this circle waits past the row's edge to slide in on top of it.
private struct RecentDeleteGlass: View {
    private static let size: CGFloat = 40
    /// A swipe uncovers 80 points, with the system's button centred 40 points from the screen edge.
    private static let offset: CGFloat = 40 + size / 2

    static var systemTint: Color {
        if #available(iOS 26, *) { .clear } else { DuckTheme.danger }
    }

    var body: some View {
        SoftTopPage()
            .overlay(DuckRowPressTint())
            .overlay(alignment: .trailing) {
                if #available(iOS 26, *) {
                    Image(systemName: "trash")
                        .font(.system(size: 16, weight: .medium))
                        .foregroundStyle(DuckTheme.ink)
                        .frame(width: Self.size, height: Self.size)
                        .duckGlassCircle()
                        .offset(x: Self.offset)
                        .accessibilityHidden(true)
                }
            }
    }
}

/// The page colour with a faded top edge, so a row does not cut off the shadow of the glass above it.
/// The rest stays opaque, because a row slides over the one being deleted.
private struct SoftTopPage: View {
    var body: some View {
        VStack(spacing: 0) {
            LinearGradient(colors: [DuckTheme.page.opacity(0), DuckTheme.page], startPoint: .top, endPoint: .bottom)
                .frame(height: 16)
            DuckTheme.page
        }
    }
}

/// The name and its filters on one line. Filters that do not fit are counted.
private struct RecentSearchLabel: View {
    var name: String
    var filters: [String]

    var body: some View {
        if filters.isEmpty {
            nameText
        } else {
            ViewThatFits(in: .horizontal) {
                ForEach(Array(stride(from: filters.count, through: 1, by: -1)), id: \.self) { shown in
                    line(shown).fixedSize()
                }
                line(1)
            }
        }
    }

    private var nameText: some View {
        Text(name)
            .foregroundStyle(DuckTheme.ink)
            .lineLimit(1)
    }

    private func line(_ shown: Int) -> some View {
        HStack(spacing: 8) {
            if !name.isEmpty { nameText }
            HStack(spacing: 4) {
                Text(filters.prefix(shown).joined(separator: ", "))
                    .foregroundStyle(name.isEmpty ? DuckTheme.ink : DuckTheme.muted)
                if shown < filters.count {
                    Text("+\(filters.count - shown)")
                        .foregroundStyle(DuckTheme.muted)
                        .fixedSize()
                }
            }
            .lineLimit(1)
        }
    }
}

/// Search button and field as one piece of glass. The pill always exists and rests on the button,
/// so opening and closing only move it. Nothing is inserted, removed or swapped on the way.
struct DuckSearchChrome: View {
    @Binding var query: String
    @Binding var isPresented: Bool
    @Binding var focused: Bool
    var onSubmit: () -> Void
    var onCancel: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The pill's left edge.
    @State private var stretched = false
    /// The pill's right edge. It trails the left edge, which is what forms the neck before the close button.
    @State private var split = false
    @State private var closingText = ""

    private static let restGap: CGFloat = 12
    /// Must stay under `restGap`, or the field and the close button stay joined when open.
    private static let blendDistance: CGFloat = 6
    private static let textLeading: CGFloat = 48
    private static let placeholder = "Brand, model or reference"

    private static let stretchSpring = Animation.spring(duration: 0.34, bounce: 0.26)
    private static let splitSpring = Animation.spring(duration: 0.46, bounce: 0)
    private static let mergeSpring = Animation.spring(duration: 0.30, bounce: 0)
    private static let fade = Animation.easeInOut(duration: 0.2)

    var body: some View {
        GeometryReader { geo in
            let button = DuckChrome.buttonSize
            let full = max(button, geo.size.width)
            let fieldWidth = max(button, full - button - Self.restGap)
            let edges = pillEdges(full: full)
            ZStack(alignment: .topLeading) {
                AnimatedLength(value: edges.leading) { leading in
                    AnimatedLength(value: edges.trailing) { trailing in
                        let current = EdgeInsets(top: 0, leading: leading, bottom: 0, trailing: trailing)
                        ZStack(alignment: .topLeading) {
                            glass(edges: current)
                            slidingLabel(fieldWidth: fieldWidth)
                                .padding(current)
                        }
                    }
                }
                field
                    .frame(width: fieldWidth, height: button)
                trailingButton
                    .frame(width: full, alignment: .trailing)
            }
            .frame(width: full, height: button, alignment: .topLeading)
        }
        .frame(height: DuckChrome.buttonSize)
        .onAppear {
            stretched = isPresented
            split = isPresented
        }
        .onChange(of: isPresented) { _, presented in
            move(presented: presented)
        }
        .onChange(of: query) { old, new in
            // Closing clears the query at once. Keep the words so they can fade with the pill.
            if new.isEmpty, !isPresented { closingText = old }
        }
    }

    private func move(presented: Bool) {
        if presented { closingText = "" }
        let left = reduceMotion ? Self.fade : (presented ? Self.stretchSpring : Self.mergeSpring)
        let right = reduceMotion ? Self.fade : (presented ? Self.splitSpring : Self.mergeSpring)
        withAnimation(left) { stretched = presented }
        withAnimation(right) { split = presented }
    }

    private func open() {
        DuckSearchFieldStore.open($isPresented)
    }

    /// With Reduce Motion the pill stays in its open place and only fades.
    private func pillEdges(full: CGFloat) -> EdgeInsets {
        EdgeInsets(
            top: 0,
            leading: stretched || reduceMotion ? 0 : full - DuckChrome.buttonSize,
            bottom: 0,
            trailing: split || reduceMotion ? DuckChrome.buttonSize + Self.restGap : 0
        )
    }

    @ViewBuilder
    private func glass(edges: EdgeInsets) -> some View {
        let button = DuckChrome.buttonSize
        if #available(iOS 26, *) {
            let pill = Color.clear
                .frame(height: button)
                .glassEffect(.regular.interactive(), in: Capsule())
                .padding(edges)
            let circle = Color.clear
                .frame(width: button, height: button)
                .glassEffect(.regular.interactive(), in: Circle())
            if reduceMotion {
                // Glass in a container ignores opacity, and glass faded from outside flashes bright as it returns.
                GlassEffectContainer(spacing: Self.blendDistance) {
                    ZStack(alignment: .trailing) {
                        if stretched {
                            pill.glassEffectTransition(.materialize)
                        }
                        circle
                    }
                    .frame(maxWidth: .infinity, alignment: .trailing)
                }
            } else {
                GlassEffectContainer(spacing: Self.blendDistance) {
                    ZStack(alignment: .trailing) {
                        pill
                        circle
                    }
                }
            }
        } else {
            ZStack(alignment: .trailing) {
                Color.clear
                    .frame(height: button)
                    .duckGlassCapsule()
                    .padding(edges)
                    .opacity(stretched ? 1 : 0)
                Color.clear
                    .frame(width: button, height: button)
                    .duckGlassCircle()
            }
        }
    }

    /// The magnifier sits at the same inset in the button and in the field, so it rides the pill's left edge both ways.
    private func slidingLabel(fieldWidth: CGFloat) -> some View {
        ZStack(alignment: .leading) {
            searchIcon
                .opacity(reduceMotion && !stretched ? 0 : 1)
            Text(closingText.isEmpty ? Self.placeholder : closingText)
                .font(DuckTheme.sans(16))
                .foregroundStyle(closingText.isEmpty ? DuckTheme.muted : DuckTheme.ink)
                .lineLimit(1)
                .padding(.leading, Self.textLeading)
                .padding(.trailing, 16)
                .opacity(query.isEmpty ? 1 : 0)
                .animation(nil, value: query.isEmpty)
                .modifier(SearchBlurFade(shown: stretched, reduceMotion: reduceMotion))
        }
        .frame(width: fieldWidth, height: DuckChrome.buttonSize, alignment: .leading)
        .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
        .clipShape(Capsule())
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// Holds still at its open position, so the text field is never laid out again during the motion.
    private var field: some View {
        ZStack(alignment: .trailing) {
            DuckSearchTextField(text: $query, focused: $focused, wantsFocus: isPresented, onSubmit: onSubmit)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .padding(.leading, Self.textLeading)
                .padding(.trailing, Self.textLeading)
                .opacity(isPresented ? 1 : 0)
                // The caret stands still, so it waits for the placeholder to stop moving past it.
                .animation(isPresented ? .easeOut(duration: 0.12).delay(fieldDelay) : nil, value: isPresented)
            Button {
                DuckHaptics.tap()
                query = ""
                DuckSearchFieldStore.focus()
            } label: {
                Image(systemName: "xmark.circle.fill")
                    .font(.system(size: 18))
                    .symbolRenderingMode(.palette)
                    .foregroundStyle(.white, DuckTheme.ink)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .padding(.trailing, 4)
            .opacity(query.isEmpty ? 0 : 1)
            .animation(.easeOut(duration: 0.12), value: query.isEmpty)
            .allowsHitTesting(!query.isEmpty)
            .accessibilityHidden(query.isEmpty)
            .accessibilityLabel("Clear text")
        }
        .allowsHitTesting(isPresented)
        .accessibilityHidden(!isPresented)
    }

    private var fieldDelay: Double {
        // Opening with words already in the field has no placeholder to wait for.
        reduceMotion || !query.isEmpty ? 0.14 : 0.38
    }

    private var trailingButton: some View {
        Button {
            if isPresented {
                onCancel()
            } else {
                open()
            }
        } label: {
            ZStack {
                if reduceMotion {
                    searchIcon
                        .opacity(stretched ? 0 : 1)
                }
                Image(systemName: "xmark")
                    .font(.system(size: 20, weight: .medium))
                    .foregroundStyle(DuckTheme.ink)
                    .modifier(SearchBlurFade(shown: stretched, reduceMotion: reduceMotion))
            }
            .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(isPresented ? "Close search" : "Search")
    }

    private var searchIcon: some View {
        Image(systemName: "magnifyingglass")
            .font(.system(size: 20, weight: .medium))
            .foregroundStyle(DuckTheme.ink)
            .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
    }
}

/// Hands its content the in-between value on every frame.
/// `.padding(EdgeInsets)` animates all its edges as one value, so a second spring would take over the first edge too.
/// It also lets a child's own `.animation` move that child on a different curve from the glass.
private struct AnimatedLength<Content: View>: View, Animatable {
    var value: CGFloat
    @ViewBuilder var content: (CGFloat) -> Content

    var animatableData: CGFloat {
        get { value }
        set { value = newValue }
    }

    var body: some View {
        content(value)
    }
}

/// Comes into focus while the pill opens and is gone before it has closed.
private struct SearchBlurFade: ViewModifier {
    var shown: Bool
    var reduceMotion: Bool

    func body(content: Content) -> some View {
        content
            .blur(radius: shown || reduceMotion ? 0 : 6)
            .opacity(shown ? 1 : 0)
            .animation(shown ? .easeOut(duration: 0.22).delay(reduceMotion ? 0 : 0.04) : .easeOut(duration: 0.14), value: shown)
    }
}

/// Duck leaves quickly when search opens, and returns from blur to sharp when it closes.
struct DuckSearchMarkFade: ViewModifier {
    var presented: Bool
    var reduceMotion: Bool

    func body(content: Content) -> some View {
        content
            .blur(radius: presented && !reduceMotion ? 8 : 0)
            .opacity(presented ? 0 : 1)
            .animation(.easeOut(duration: presented ? 0.08 : 0.25), value: presented)
    }
}

/// One field for Home and Search, so a tab switch cannot drop first responder or typed letters.
@MainActor
enum DuckSearchFieldStore {
    static weak var field: UITextField?

    static func focus() {
        guard let field, field.window != nil, !field.isFirstResponder else { return }
        field.becomeFirstResponder()
    }

    /// The search button and the pull on Home and Search both open search here, so they stay the same.
    static func open(_ isPresented: Binding<Bool>) {
        DuckHaptics.tap()
        // The first keyboard of a session loads on the main thread. Doing it before the motion starts
        // costs a short wait instead of dropped frames.
        focus()
        isPresented.wrappedValue = true
    }
}

private struct DuckSearchTextField: UIViewRepresentable {
    @Binding var text: String
    @Binding var focused: Bool
    var wantsFocus: Bool
    var onSubmit: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(text: $text, focused: $focused, onSubmit: onSubmit)
    }

    func makeUIView(context: Context) -> UITextField {
        let field = UITextField()
        DuckSearchFieldStore.field = field
        field.borderStyle = .none
        field.backgroundColor = .clear
        field.font = UIFont(name: "Inter-Regular", size: 16)
        field.textColor = UIColor(red: 31 / 255, green: 30 / 255, blue: 27 / 255, alpha: 1)
        field.tintColor = UIColor(red: 138 / 255, green: 98 / 255, blue: 0 / 255, alpha: 1)
        field.returnKeyType = .search
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.delegate = context.coordinator
        field.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .editingChanged)
        field.setContentHuggingPriority(.defaultLow, for: .horizontal)
        field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        field.accessibilityIdentifier = "DuckSearchField"
        field.accessibilityLabel = "Search field"
        // Going back to an open search makes a new field, and that must not bring up the keyboard.
        context.coordinator.wantsFocus = wantsFocus
        return field
    }

    func updateUIView(_ field: UITextField, context: Context) {
        let coordinator = context.coordinator
        coordinator.text = $text
        coordinator.focused = $focused
        coordinator.onSubmit = onSubmit
        if field.text != text {
            field.text = text
        }
        // Only on a change. Asking on every update would bring back a keyboard the user has dismissed.
        if coordinator.wantsFocus != wantsFocus {
            coordinator.wantsFocus = wantsFocus
            coordinator.syncFocus(field)
        }
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var text: Binding<String>
        var focused: Binding<Bool>
        var wantsFocus = false
        var onSubmit: () -> Void

        init(text: Binding<String>, focused: Binding<Bool>, onSubmit: @escaping () -> Void) {
            self.text = text
            self.focused = focused
            self.onSubmit = onSubmit
        }

        @objc func changed(_ field: UITextField) {
            text.wrappedValue = field.text ?? ""
        }

        func textFieldDidBeginEditing(_ textField: UITextField) {
            reportFocus(of: textField)
        }

        func textFieldDidEndEditing(_ textField: UITextField) {
            reportFocus(of: textField)
        }

        /// Runs on the next turn, because focus can change while SwiftUI is updating this view.
        /// Reading the field then also skips a brief loss during the switch to the Search tab.
        private func reportFocus(of field: UITextField) {
            DispatchQueue.main.async { [weak self, weak field] in
                guard let self, let field, self.focused.wrappedValue != field.isFirstResponder else { return }
                self.focused.wrappedValue = field.isFirstResponder
            }
        }

        func textFieldShouldReturn(_ textField: UITextField) -> Bool {
            onSubmit()
            return true
        }

        func syncFocus(_ field: UITextField) {
            if wantsFocus {
                requestFocus(field, attempt: 0)
            } else if field.isFirstResponder {
                field.resignFirstResponder()
            }
        }

        private func requestFocus(_ field: UITextField, attempt: Int) {
            guard wantsFocus, !field.isFirstResponder else { return }
            if field.window != nil, field.becomeFirstResponder() { return }
            guard attempt < 20 else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self, weak field] in
                guard let self, let field else { return }
                self.requestFocus(field, attempt: attempt + 1)
            }
        }
    }
}

struct DismissSearchKeyboard: UIViewRepresentable {
    var isActive: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        context.coordinator.isActive = isActive
        context.coordinator.attach(from: view)
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.isActive = isActive
        context.coordinator.attach(from: uiView)
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var isActive = false
        private weak var window: UIWindow?
        private var recognizer: UITapGestureRecognizer?

        func attach(from view: UIView) {
            DispatchQueue.main.async { [weak self, weak view] in
                guard let self, let window = view?.window else { return }
                if self.window === window, self.recognizer != nil { return }
                self.detach()
                let tap = UITapGestureRecognizer(target: self, action: #selector(self.handleTap(_:)))
                tap.cancelsTouchesInView = false
                tap.delegate = self
                window.addGestureRecognizer(tap)
                self.window = window
                self.recognizer = tap
            }
        }

        func detach() {
            if let recognizer, let window {
                window.removeGestureRecognizer(recognizer)
            }
            recognizer = nil
            window = nil
        }

        @objc func handleTap(_ gesture: UITapGestureRecognizer) {
            guard isActive, let window = gesture.view else { return }
            guard let field = focusedSearchField(in: window) else { return }
            let point = gesture.location(in: window)
            let fieldFrame = field.convert(field.bounds, to: window)
            let chrome = CGRect(
                x: 0,
                y: fieldFrame.minY - 20,
                width: window.bounds.width,
                height: fieldFrame.height + 40
            )
            if chrome.contains(point) { return }
            window.endEditing(true)
        }

        private func focusedSearchField(in view: UIView) -> UIView? {
            if let field = view as? UITextField, field.isFirstResponder { return field }
            for child in view.subviews {
                if let found = focusedSearchField(in: child) { return found }
            }
            return nil
        }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool {
            true
        }

        deinit {
            detach()
        }
    }
}
