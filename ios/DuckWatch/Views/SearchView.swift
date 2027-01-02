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
        .duckSearchBar()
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
                closingEndsSearch = !showingIdle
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
        DuckSearchMark(presented: searchPresented, reduceMotion: reduceMotion)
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

/// Connects the one search bar of the app to its state. It draws nothing: the bar sits in the `DuckSearchSlotView`
/// of the page in front, and `DuckSearchGlassView` draws and moves it.
struct DuckSearchChrome: UIViewRepresentable {
    @Binding var query: String
    @Binding var isPresented: Bool
    @Binding var focused: Bool
    /// False while a pushed page or another tab covers Home and Search.
    var visible: Bool
    var reduceMotion: Bool
    var onSubmit: () -> Void
    var onCancel: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
    }

    func makeUIView(context: Context) -> UIView {
        let coordinator = context.coordinator
        let glass = DuckSearchFieldStore.glass
        glass.field.delegate = coordinator
        glass.field.addTarget(coordinator, action: #selector(Coordinator.changed(_:)), for: .editingChanged)
        glass.onOpen = { [weak coordinator] in
            guard let coordinator else { return }
            DuckSearchFieldStore.open(coordinator.parent.$isPresented)
        }
        glass.onClose = { [weak coordinator] in
            DuckSearchFieldStore.glass.move(open: false)
            DuckSearchFieldStore.afterMotionStarts { coordinator?.parent.onCancel() }
        }
        glass.onClear = { [weak coordinator] in
            DuckHaptics.tap()
            coordinator?.parent.query = ""
            DuckSearchFieldStore.focus()
        }
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        return view
    }

    func updateUIView(_ view: UIView, context: Context) {
        let coordinator = context.coordinator
        let glass = DuckSearchFieldStore.glass
        coordinator.parent = self
        glass.reduceMotion = reduceMotion
        // Only on a change. Asking on every update would bring back a keyboard the user has dismissed,
        // and would undo a tap whose new value is still on its way here.
        if coordinator.presented != isPresented {
            coordinator.presented = isPresented
            if isPresented && !visible {
                // A search that comes back under a pushed page is already open when that page leaves.
                glass.appear(open: true)
            } else {
                glass.move(open: isPresented)
                DuckSearchFieldStore.afterMotionStarts { [weak coordinator] in coordinator?.syncFocus() }
            }
        }
        if glass.field.text != query {
            glass.field.text = query
            glass.textChanged()
        }
        if !visible, glass.field.isFirstResponder {
            DispatchQueue.main.async { [weak coordinator] in
                if coordinator?.parent.visible == false { glass.field.resignFirstResponder() }
            }
        }
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: DuckSearchChrome
        var presented = false

        init(parent: DuckSearchChrome) {
            self.parent = parent
        }

        @objc func changed(_ field: UITextField) {
            parent.query = field.text ?? ""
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
                guard let self, let field, self.parent.focused != field.isFirstResponder else { return }
                self.parent.focused = field.isFirstResponder
            }
        }

        func textFieldShouldReturn(_ textField: UITextField) -> Bool {
            parent.onSubmit()
            return true
        }

        func syncFocus() {
            let field = DuckSearchFieldStore.glass.field
            if presented {
                requestFocus(field, attempt: 0)
            } else if field.isFirstResponder {
                field.resignFirstResponder()
            }
        }

        private func requestFocus(_ field: UITextField, attempt: Int) {
            guard presented, parent.visible, !field.isFirstResponder else { return }
            if field.window != nil, field.becomeFirstResponder() { return }
            guard attempt < 20 else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self, weak field] in
                guard let self, let field else { return }
                self.requestFocus(field, attempt: attempt + 1)
            }
        }
    }
}

/// One bar for Home and Search, so a tab switch cannot drop first responder or typed letters.
@MainActor
enum DuckSearchFieldStore {
    static let glass = DuckSearchGlassView()

    static func focus() {
        guard glass.field.window != nil, !glass.field.isFirstResponder else { return }
        glass.field.becomeFirstResponder()
    }

    /// The search button and the pull on Home and Search both open search here, so they stay the same.
    static func open(_ isPresented: Binding<Bool>) {
        glass.move(open: true)
        afterMotionStarts {
            DuckHaptics.tap()
            isPresented.wrappedValue = true
            focus()
        }
    }

    /// The keyboard and the pages below can hold the main thread for a long time, and a motion that is not yet
    /// committed waits with it. Waiting a turn also keeps the flush out of a running SwiftUI update.
    static func afterMotionStarts(_ work: @escaping @MainActor () -> Void) {
        DispatchQueue.main.async {
            CATransaction.flush()
            work()
        }
    }
}

extension View {
    /// Puts the search bar on a tab's first page. It is part of the page, so it slides and is covered together with it.
    func duckSearchBar() -> some View {
        modifier(DuckSearchBar())
    }
}

private struct DuckSearchBar: ViewModifier {
    @Environment(AppModel.self) private var app
    @Environment(\.duckSafeAreaTop) private var safeAreaTop

    func body(content: Content) -> some View {
        content
            .overlay {
                if app.searchPresented && app.searchQuery.isEmpty {
                    Color.clear
                        .contentShape(Rectangle())
                        .ignoresSafeArea()
                        .onTapGesture { app.closeSearchChrome() }
                        .accessibilityHidden(true)
                }
            }
            .overlay(alignment: .top) {
                DuckSearchSlot()
                    .frame(height: DuckChrome.buttonSize)
                    .padding(.top, DuckChrome.buttonTop(safeAreaTop: safeAreaTop))
                    .padding(.horizontal, DuckChrome.buttonTrailing)
                    .ignoresSafeArea(edges: .top)
            }
    }
}

private struct DuckSearchSlot: UIViewRepresentable {
    func makeUIView(context: Context) -> DuckSearchSlotView {
        DuckSearchSlotView()
    }

    func updateUIView(_ view: DuckSearchSlotView, context: Context) {}
}

/// Holds the shared bar while its page is on screen. The bar stays here when the page is covered by a pushed one,
/// so it comes back as it was, in the first frame.
private final class DuckSearchSlotView: UIView {
    private static let standIn = DuckSearchGlassView()

    override func didMoveToWindow() {
        super.didMoveToWindow()
        let glass = DuckSearchFieldStore.glass
        if window == nil {
            if Self.standIn.superview === self { Self.standIn.removeFromSuperview() }
            return
        }
        // Both pages are in the window during a tab switch, so the field keeps first responder on the way over.
        // The old page is still visible for a few frames and would otherwise lose its bar before it fades.
        if let old = glass.superview as? DuckSearchSlotView, old !== self, old.window != nil {
            Self.standIn.copyLook(of: glass)
            old.addSubview(Self.standIn)
        }
        addSubview(glass)
        setNeedsLayout()
    }

    override func didAddSubview(_ subview: UIView) {
        super.didAddSubview(subview)
        if subview === DuckSearchFieldStore.glass, Self.standIn.superview === self { Self.standIn.removeFromSuperview() }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        for view in subviews { view.frame = bounds }
    }

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        return hit === self ? nil : hit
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
