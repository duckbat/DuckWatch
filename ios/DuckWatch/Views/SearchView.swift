import SwiftUI
import UIKit

struct SearchView: View {
    @Environment(AppModel.self) private var app
    @State private var submitted = ""
    @State private var suggestions: [WatchModel] = []
    @State private var results: [WatchModel] = []
    @State private var brands: [BrandFacet] = []
    @State private var filters = SearchFilterState()
    @State private var available = SearchFilters(dials: [], materials: [])
    @State private var total = 0
    @State private var page = 1
    @State private var pages = 1
    @State private var showFilters = false
    @State private var loading = false
    @State private var error: String?
    @State private var loadGeneration = 0
    @State private var suppressFilterSearch = false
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
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .sheet(isPresented: $showFilters) {
            FilterSheet(dials: available.dials, materials: available.materials, currency: app.currency, filters: $filters)
        }
        .onChange(of: app.searchQuery) { _, value in
            if value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                clearResults()
                resetFiltersQuietly()
            }
            Task { await loadSuggestions(value) }
        }
        .onChange(of: app.searchSubmitCount) { _, _ in
            runSearch()
        }
        .onChange(of: app.searchPresented) { _, presented in
            if !presented && query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                clearResults()
            }
        }
        .onChange(of: filters) { _, _ in
            if suppressFilterSearch { return }
            if !submitted.isEmpty || filters.isActive { runSearch() }
        }
        .onChange(of: app.currency) { _, _ in
            if !submitted.isEmpty { runSearch() }
        }
        .task {
            if brands.isEmpty {
                brands = app.brands.isEmpty ? ((try? await app.client.brands()) ?? []) : app.brands
            }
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
        suggestions = []
        results = []
        total = 0
        page = 1
        pages = 1
        loading = false
        error = nil
    }

    private func resetFiltersQuietly() {
        suppressFilterSearch = true
        filters = SearchFilterState()
        suppressFilterSearch = false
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
                        .listRowBackground(DuckTheme.page)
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

                    ForEach(Array(app.recentSearches.enumerated()), id: \.element) { index, item in
                        Button {
                            pickSearch(item)
                        } label: {
                            HStack(spacing: 10) {
                                phosphorIcon(isBrandSearch(item) ? "PhosphorTag" : "PhosphorWatch")
                                Text(item)
                                    .foregroundStyle(DuckTheme.ink)
                            }
                        }
                        .listRowBackground(DuckTheme.page)
                        .listRowSeparator(index == app.recentSearches.count - 1 ? .hidden : .automatic)
                    }
                }
                searchHeadingRow("Popular searches")
                ForEach(Array(DuckTheme.popularSearches.enumerated()), id: \.element) { index, item in
                    Button {
                        pickSearch(item)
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
                    .listRowBackground(DuckTheme.page)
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
        .scrollDismissesKeyboard(app.handingSearchToTab ? .never : .immediately)
        .background(DuckTheme.page)
        .font(DuckTheme.sans(15))
    }

    private var searchBrandRow: some View {
        DuckLogoMark()
            .modifier(DuckSearchMarkFade(presented: searchPresented, reduceMotion: reduceMotion))
            .accessibilityHidden(searchPresented)
            .listRowBackground(DuckTheme.page)
            .listRowSeparator(.hidden)
            .listRowInsets(EdgeInsets(top: DuckChrome.brandTop(safeAreaTop: safeAreaTop), leading: DuckChrome.brandLeading, bottom: 12, trailing: 20))
    }

    private func searchHeadingRow(_ title: String) -> some View {
        Text(title)
            .font(DuckTheme.sans(13, weight: .semibold))
            .foregroundStyle(DuckTheme.muted)
            .frame(maxWidth: .infinity, alignment: .leading)
            .listRowBackground(DuckTheme.page)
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
        .listRowBackground(DuckTheme.page)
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
                Text("\(total) watches")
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
                DuckStatusView(kind: .offline, title: "Could not load watches", detail: error)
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
                    WatchRowLink(model: model, showsFavorite: true)
                        .listRowBackground(DuckTheme.page)
                }
                if page < pages {
                    Button("Load more") {
                        Task { await loadResults(page: page + 1, append: true) }
                    }
                    .frame(maxWidth: .infinity)
                    .listRowBackground(DuckTheme.page)
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .scrollDismissesKeyboard(app.handingSearchToTab ? .never : .immediately)
        .background(DuckTheme.page)
    }

    private func pickSearch(_ item: String) {
        DuckHaptics.tap()
        app.searchQuery = item
        app.searchPresented = true
        runSearch()
    }

    private func runSearch() {
        submitted = query.trimmingCharacters(in: .whitespacesAndNewlines)
        app.rememberSearch(submitted)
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
                dial: filters.appliedDial,
                material: filters.appliedMaterial,
                min: filters.appliedMin,
                max: filters.appliedMax,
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
            available = response.filters ?? available
        } catch {
            guard generation == loadGeneration else { return }
            self.error = error.localizedDescription
        }
        if generation == loadGeneration {
            loading = false
        }
    }
}

struct DuckSearchChrome: View {
    @Binding var query: String
    @Binding var isPresented: Bool
    var focused: FocusState<Bool>.Binding
    var onSubmit: () -> Void
    var onCancel: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var progress: CGFloat = 0
    @State private var phase: SearchPhase = .closed
    @State private var phaseStart = Date()

    private static let restGap: CGFloat = 12
    private static let placeholder = "Brand, model or reference"
    private static let openDuration: TimeInterval = 0.40
    private static let closeDuration: TimeInterval = 0.25

    var body: some View {
        Group {
            if reduceMotion {
                fadeChrome
            } else if #available(iOS 26, *) {
                liquidChrome
            } else {
                simpleChrome
            }
        }
        .onAppear { settle(presented: isPresented) }
        .onChange(of: isPresented) { _, presented in
            start(presented: presented)
        }
    }

    private func settle(presented: Bool) {
        progress = presented ? 1 : 0
        phase = presented ? .open : .closed
    }

    private func start(presented: Bool) {
        if reduceMotion {
            settle(presented: presented)
            return
        }
        phaseStart = Date()
        phase = presented ? .opening : .closing
        if #available(iOS 26, *) {
            // Liquid chrome reads the clock. Older systems still animate the simple row.
        } else {
            withAnimation(presented ? .easeOut(duration: 0.30) : .easeIn(duration: 0.25)) {
                progress = presented ? 1 : 0
            }
        }
        let started = phaseStart
        let duration = presented ? Self.openDuration : Self.closeDuration
        DispatchQueue.main.asyncAfter(deadline: .now() + duration) {
            guard phaseStart == started else { return }
            settle(presented: isPresented)
        }
    }

    private var fadeChrome: some View {
        ZStack(alignment: .topTrailing) {
            if isPresented {
                openRow(glass: true)
                    .transition(.opacity)
            } else {
                closedButton(glass: true)
                    .transition(.opacity)
            }
        }
    }

    private var simpleChrome: some View {
        GeometryReader { geo in
            let button = DuckChrome.buttonSize
            let openWidth = max(button, geo.size.width - button - Self.restGap)
            let fieldWidth = button + (openWidth - button) * progress
            ZStack(alignment: .trailing) {
                if progress > 0.02 {
                    searchField
                        .frame(width: fieldWidth, height: button)
                        .duckGlassCapsule()
                        .padding(.trailing, (button + Self.restGap) * progress)
                        .opacity(progress)
                        .allowsHitTesting(isPresented)
                }
                if progress < 0.98 {
                    closedButton(glass: true)
                        .opacity(1 - progress)
                        .allowsHitTesting(!isPresented)
                } else {
                    Button(action: onCancel) {
                        closeIcon
                    }
                    .buttonStyle(.plain)
                    .duckGlassCircle()
                    .accessibilityLabel("Close search")
                }
            }
            .frame(width: geo.size.width, height: button, alignment: .trailing)
        }
        .frame(height: DuckChrome.buttonSize)
    }

    @available(iOS 26, *)
    private var liquidChrome: some View {
        Group {
            if phase == .opening || phase == .closing {
                TimelineView(.animation) { timeline in
                    liquidBody(motion: motion(at: timeline.date))
                }
            } else {
                liquidBody(motion: phase == .open ? .opened : .closed)
            }
        }
    }

    @available(iOS 26, *)
    private func liquidBody(motion: SearchMotion) -> some View {
        GeometryReader { geo in
            let button = DuckChrome.buttonSize
            let gap = Self.restGap
            let full = geo.size.width
            let restWidth = max(button, full - button - gap)
            // Right edge stays on the button until the split, then the field pulls left.
            let mergedWidth = button + (full - button) * motion.stretch
            let separatedWidth = restWidth * motion.stretch
            let fieldWidth = mergedWidth * (1 - motion.split) + separatedWidth * motion.split
            let trailingPad = (button + gap) * motion.split
            // Blend while the neck is forming. At rest the 12pt gap stays open.
            let spacing: CGFloat = (motion.split > 0.01 && motion.split < 0.96) ? 40 : 4
            ZStack(alignment: .trailing) {
                GlassEffectContainer(spacing: spacing) {
                    ZStack(alignment: .trailing) {
                        if motion.fieldShown > 0.02 {
                            Capsule()
                                .fill(.clear)
                                .frame(width: max(button, fieldWidth), height: button)
                                .glassEffect(.regular.interactive(), in: Capsule())
                                .padding(.trailing, trailingPad)
                                .opacity(motion.fieldShown)
                        }
                        Circle()
                            .fill(.clear)
                            .frame(width: button, height: button)
                            .glassEffect(.regular.interactive(), in: Circle())
                    }
                    .frame(width: full, height: button, alignment: .trailing)
                }
                // The text field sits above the glass so it can become first responder.
                searchField
                    .frame(width: max(button, fieldWidth), height: button)
                    .padding(.trailing, trailingPad)
                    .opacity(motion.content)
                    .blur(radius: motion.contentBlur)
                    .allowsHitTesting(isPresented && motion.content > 0.4)
                    .accessibilityHidden(!isPresented)
                trailingButton(motion: motion)
            }
            .frame(width: full, height: button, alignment: .trailing)
        }
        .frame(height: DuckChrome.buttonSize)
        .transaction { $0.animation = nil }
    }

    private func motion(at date: Date) -> SearchMotion {
        let t = date.timeIntervalSince(phaseStart)
        switch phase {
        case .opening: return .opening(t)
        case .closing: return .closing(t)
        case .open: return .opened
        case .closed: return .closed
        }
    }

    private func openRow(glass: Bool) -> some View {
        HStack(spacing: Self.restGap) {
            searchField
                .modifier(SearchGlassSurface(capsule: true, enabled: glass))
            Button(action: onCancel) {
                closeIcon
            }
            .buttonStyle(.plain)
            .modifier(SearchGlassSurface(capsule: false, enabled: glass))
            .accessibilityLabel("Close search")
        }
    }

    private func closedButton(glass: Bool) -> some View {
        HStack {
            Spacer(minLength: 0)
            Button {
                DuckHaptics.tap()
                isPresented = true
            } label: {
                searchIcon
            }
            .buttonStyle(.plain)
            .modifier(SearchGlassSurface(capsule: false, enabled: glass))
            .accessibilityLabel("Search")
        }
    }

    @available(iOS 26, *)
    private func trailingButton(motion: SearchMotion) -> some View {
        Button {
            if isPresented {
                onCancel()
            } else {
                DuckHaptics.tap()
                isPresented = true
            }
        } label: {
            ZStack {
                searchIcon
                    .scaleEffect(0.72 + 0.28 * motion.searchIcon)
                    .opacity(motion.searchIcon)
                    .blur(radius: motion.iconBlur * (1 - motion.searchIcon))
                closeIcon
                    .scaleEffect(0.72 + 0.28 * motion.closeIcon)
                    .opacity(motion.closeIcon)
                    .blur(radius: motion.iconBlur * (1 - motion.closeIcon))
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(isPresented ? "Close search" : "Search")
    }

    private var searchIcon: some View {
        Image(systemName: "magnifyingglass")
            .font(.system(size: 20, weight: .medium))
            .foregroundStyle(DuckTheme.ink)
            .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
            .contentShape(Circle())
    }

    private var closeIcon: some View {
        Image(systemName: "xmark")
            .font(.system(size: 20, weight: .medium))
            .foregroundStyle(DuckTheme.ink)
            .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
            .contentShape(Circle())
    }

    private var searchField: some View {
        HStack(spacing: 10) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 20, weight: .medium))
                .foregroundStyle(DuckTheme.ink)
            ZStack(alignment: .leading) {
                DuckSearchTextField(text: $query, focused: focused, wantsFocus: isPresented, onSubmit: onSubmit)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                if query.isEmpty {
                    Text(Self.placeholder)
                        .font(DuckTheme.sans(16))
                        .foregroundStyle(DuckTheme.muted)
                        .lineLimit(1)
                        .allowsHitTesting(false)
                }
            }
            if !query.isEmpty {
                Button {
                    DuckHaptics.tap()
                    query = ""
                    focused.wrappedValue = true
                    DispatchQueue.main.async { focused.wrappedValue = true }
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 18))
                        .symbolRenderingMode(.palette)
                        .foregroundStyle(.white, DuckTheme.ink)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear text")
            }
        }
        .padding(.leading, 16)
        .padding(.trailing, query.isEmpty ? 16 : 4)
        .frame(maxWidth: .infinity)
        .frame(height: DuckChrome.buttonSize)
    }
}

private enum SearchPhase {
    case closed, opening, open, closing
}

private struct SearchMotion: Equatable {
    var stretch: CGFloat
    var split: CGFloat
    var fieldShown: CGFloat
    var searchIcon: CGFloat
    var closeIcon: CGFloat
    var content: CGFloat
    var contentBlur: CGFloat
    var iconBlur: CGFloat

    static let closed = SearchMotion(
        stretch: 0, split: 0, fieldShown: 0,
        searchIcon: 1, closeIcon: 0, content: 0,
        contentBlur: 0, iconBlur: 0
    )
    static let opened = SearchMotion(
        stretch: 1, split: 1, fieldShown: 1,
        searchIcon: 0, closeIcon: 1, content: 1,
        contentBlur: 0, iconBlur: 0
    )

    static func opening(_ t: TimeInterval) -> SearchMotion {
        let stretch: CGFloat
        if t < 0.08 {
            stretch = 0.42 * easeOut(CGFloat(t / 0.08))
        } else if t < 0.25 {
            stretch = 0.42 + 0.50 * CGFloat((t - 0.08) / 0.17)
        } else if t < 0.32 {
            stretch = 0.92 + 0.115 * CGFloat((t - 0.25) / 0.07)
        } else if t < 0.40 {
            stretch = 1.035 - 0.035 * CGFloat((t - 0.32) / 0.08)
        } else {
            stretch = 1
        }

        // Hold the split in the neck range from about 140ms to 260ms.
        let split: CGFloat
        if t < 0.10 {
            split = 0
        } else if t < 0.14 {
            split = 0.72 * CGFloat((t - 0.10) / 0.04)
        } else if t < 0.26 {
            split = 0.72 + 0.12 * CGFloat((t - 0.14) / 0.12)
        } else if t < 0.28 {
            split = 0.84 + 0.08 * CGFloat((t - 0.26) / 0.02)
        } else if t < 0.40 {
            split = 0.92 + 0.08 * easeOut(CGFloat((t - 0.28) / 0.12))
        } else {
            split = 1
        }

        let searchIcon = t < 0.08 ? max(0, 1 - CGFloat(t / 0.08)) : 0
        let closeIcon: CGFloat
        if t < 0.10 {
            closeIcon = 0
        } else {
            closeIcon = min(1, CGFloat((t - 0.10) / 0.15))
        }
        let content: CGFloat
        if t < 0.08 {
            content = 0
        } else {
            content = min(1, CGFloat((t - 0.08) / 0.17))
        }
        let sharpen = t < 0.25 ? max(0, 1 - CGFloat(t / 0.25)) : 0
        return SearchMotion(
            stretch: stretch,
            split: split,
            fieldShown: 1,
            searchIcon: searchIcon,
            closeIcon: closeIcon,
            content: content,
            contentBlur: 7 * sharpen,
            iconBlur: 7 * sharpen
        )
    }

    static func closing(_ t: TimeInterval) -> SearchMotion {
        let fieldShown = t < 0.05 ? max(0, 1 - CGFloat(t / 0.05)) : 0
        let closeIcon = t < 0.10 ? max(0, 1 - CGFloat(t / 0.10)) : 0
        let searchIcon = t < 0.06 ? 0 : min(1, CGFloat((t - 0.06) / 0.19))
        let blur: CGFloat
        if t < 0.12 {
            blur = 7 * CGFloat(t / 0.12)
        } else if t < 0.25 {
            blur = 7 * (1 - CGFloat((t - 0.12) / 0.13))
        } else {
            blur = 0
        }
        return SearchMotion(
            stretch: 1,
            split: 1,
            fieldShown: fieldShown,
            searchIcon: searchIcon,
            closeIcon: closeIcon,
            content: fieldShown,
            contentBlur: 6 * (1 - fieldShown),
            iconBlur: blur
        )
    }

    private static func easeOut(_ x: CGFloat) -> CGFloat {
        let t = min(1, max(0, x))
        return 1 - (1 - t) * (1 - t)
    }
}

/// Duck leaves at once when search opens, and returns from blur to sharp when it closes.
struct DuckSearchMarkFade: ViewModifier {
    var presented: Bool
    var reduceMotion: Bool
    @State private var blur: CGFloat = 0

    func body(content: Content) -> some View {
        content
            .blur(radius: reduceMotion ? 0 : blur)
            .opacity(presented ? 0 : 1)
            .animation(reduceMotion ? nil : (presented ? .linear(duration: 0.01) : .easeOut(duration: 0.25)), value: presented)
            .onChange(of: presented) { _, now in
                guard !reduceMotion else {
                    blur = 0
                    return
                }
                if now {
                    blur = 0
                } else {
                    blur = 8
                    withAnimation(.easeOut(duration: 0.25)) { blur = 0 }
                }
            }
    }
}

/// iOS 17–25 keeps the frosted capsule. Liquid glass is applied by the search chrome itself.
private struct SearchGlassSurface: ViewModifier {
    var capsule: Bool
    var enabled: Bool

    func body(content: Content) -> some View {
        if !enabled {
            content
        } else if capsule {
            content.duckGlassCapsule()
        } else {
            content.duckGlassCircle()
        }
    }
}

/// UIKit field with a clear fill. The SwiftUI field was painting the page colour over the glass.
/// One field for Home and Search, so a tab switch cannot drop first responder or typed letters.
enum DuckSearchFieldStore {
    static weak var field: UITextField?

    static func focus() {
        field?.becomeFirstResponder()
    }
}

private struct DuckSearchTextField: UIViewRepresentable {
    @Binding var text: String
    var focused: FocusState<Bool>.Binding
    var wantsFocus: Bool
    var onSubmit: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(text: $text, focused: focused, onSubmit: onSubmit)
    }

    func makeUIView(context: Context) -> UITextField {
        let field = UITextField()
        DuckSearchFieldStore.field = field
        field.borderStyle = .none
        field.backgroundColor = .clear
        field.isOpaque = false
        field.font = UIFont(name: "Inter-Regular", size: 16)
        field.textColor = UIColor(red: 31 / 255, green: 30 / 255, blue: 27 / 255, alpha: 1)
        field.tintColor = UIColor(red: 138 / 255, green: 98 / 255, blue: 0 / 255, alpha: 1)
        field.returnKeyType = .search
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.delegate = context.coordinator
        field.removeTarget(nil, action: nil, for: .editingChanged)
        field.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .editingChanged)
        field.setContentHuggingPriority(.defaultLow, for: .horizontal)
        field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        field.isUserInteractionEnabled = true
        field.accessibilityIdentifier = "DuckSearchField"
        field.accessibilityLabel = "Search field"
        return field
    }

    func updateUIView(_ field: UITextField, context: Context) {
        context.coordinator.text = $text
        context.coordinator.focused = focused
        context.coordinator.wantsFocus = wantsFocus
        context.coordinator.onSubmit = onSubmit
        field.delegate = context.coordinator
        if field.text != text {
            field.text = text
        }
        field.backgroundColor = .clear
        field.isOpaque = false
        clearSearchFieldFill(field)
        context.coordinator.syncFocus(field)
        // Focusing the field can put the page-coloured fill back after this update.
        DispatchQueue.main.async { clearSearchFieldFill(field) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { clearSearchFieldFill(field) }
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var text: Binding<String>
        var focused: FocusState<Bool>.Binding
        var wantsFocus = false
        var onSubmit: () -> Void

        init(text: Binding<String>, focused: FocusState<Bool>.Binding, onSubmit: @escaping () -> Void) {
            self.text = text
            self.focused = focused
            self.onSubmit = onSubmit
        }

        @objc func changed(_ field: UITextField) {
            text.wrappedValue = field.text ?? ""
        }

        func textFieldDidBeginEditing(_ textField: UITextField) {
            focused.wrappedValue = true
            clearSearchFieldFill(textField)
            DispatchQueue.main.async { clearSearchFieldFill(textField) }
        }

        func textFieldDidEndEditing(_ textField: UITextField) {
            // A remount during the split can end editing on the old field while the new one is taking focus.
            DispatchQueue.main.async { [weak self, weak textField] in
                guard let self else { return }
                if textField?.isFirstResponder == true { return }
                if UIResponder.duckCurrentFirstResponder() is UITextField { return }
                if self.wantsFocus {
                    if let field = DuckSearchFieldStore.field {
                        self.requestFocus(field, attempt: 0)
                    }
                    return
                }
                self.focused.wrappedValue = false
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
            guard wantsFocus else { return }
            if field.window != nil {
                _ = field.becomeFirstResponder()
                if field.isFirstResponder {
                    focused.wrappedValue = true
                    clearSearchFieldFill(field)
                    DispatchQueue.main.async { clearSearchFieldFill(field) }
                    return
                }
            }
            guard attempt < 20 else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self, weak field] in
                guard let self, let field else { return }
                self.requestFocus(field, attempt: attempt + 1)
            }
        }
    }
}

private func clearSearchFieldFill(_ view: UIView) {
    view.backgroundColor = .clear
    view.isOpaque = false
    view.layer.backgroundColor = UIColor.clear.cgColor
    view.subviews.forEach(clearSearchFieldFill)
}

private extension UIResponder {
    static func duckCurrentFirstResponder() -> UIResponder? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .compactMap(\.duckFirstResponder)
            .first
    }
}

private extension UIView {
    var duckFirstResponder: UIResponder? {
        if isFirstResponder { return self }
        for child in subviews {
            if let found = child.duckFirstResponder { return found }
        }
        return nil
    }
}

/// The field's inner scroll view was painting the page colour on top of the glass.
private struct ClearSearchFieldFill: UIViewRepresentable {
    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        view.isOpaque = false
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        DispatchQueue.main.async {
            clearField(near: uiView)
        }
    }

    private func clearField(near view: UIView) {
        var node: UIView? = view
        while let current = node {
            if let field = current as? UITextField {
                clear(field)
                return
            }
            if let field = firstField(in: current) {
                clear(field)
                return
            }
            node = current.superview
        }
    }

    private func firstField(in view: UIView) -> UITextField? {
        if let field = view as? UITextField { return field }
        for child in view.subviews {
            if let field = firstField(in: child) { return field }
        }
        return nil
    }

    private func clear(_ view: UIView) {
        view.backgroundColor = .clear
        view.isOpaque = false
        view.subviews.forEach(clear)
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
