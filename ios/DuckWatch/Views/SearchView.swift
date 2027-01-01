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
            if value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                clearResults()
                resetFiltersQuietly()
            }
            Task { await loadSuggestions(value) }
        }
        .onChange(of: app.searchSubmitCount) { _, _ in
            runSearch()
        }
        .onChange(of: app.searchPresented, initial: true) { _, presented in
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
        .scrollDismissesKeyboard(app.handingSearchToTab || app.pullingSearchOpen ? .never : .immediately)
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

/// Search button, field and close button. `DuckSearchGlassView` draws and moves them.
struct DuckSearchChrome: View {
    @Binding var query: String
    @Binding var isPresented: Bool
    @Binding var focused: Bool
    var onSubmit: () -> Void
    var onCancel: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        DuckSearchGlass(
            query: $query,
            isPresented: $isPresented,
            focused: $focused,
            reduceMotion: reduceMotion,
            onSubmit: onSubmit,
            onCancel: onCancel
        )
        .frame(height: DuckChrome.buttonSize)
    }
}

/// One field for Home and Search, so a tab switch cannot drop first responder or typed letters.
@MainActor
enum DuckSearchFieldStore {
    static weak var glass: DuckSearchGlassView?

    static func focus() {
        guard let field = glass?.field, field.window != nil, !field.isFirstResponder else { return }
        field.becomeFirstResponder()
    }

    /// The search button and the pull on Home and Search both open search here, so they stay the same.
    static func open(_ isPresented: Binding<Bool>) {
        glass?.move(open: true)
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

private struct DuckSearchGlass: UIViewRepresentable {
    @Binding var query: String
    @Binding var isPresented: Bool
    @Binding var focused: Bool
    var reduceMotion: Bool
    var onSubmit: () -> Void
    var onCancel: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
    }

    func makeUIView(context: Context) -> DuckSearchGlassView {
        let coordinator = context.coordinator
        let glass = DuckSearchGlassView()
        DuckSearchFieldStore.glass = glass
        coordinator.glass = glass
        coordinator.presented = isPresented
        glass.reduceMotion = reduceMotion
        glass.field.text = query
        glass.appear(open: isPresented)
        glass.field.delegate = coordinator
        glass.field.addTarget(coordinator, action: #selector(Coordinator.changed(_:)), for: .editingChanged)
        glass.onOpen = { [weak coordinator] in
            guard let coordinator else { return }
            DuckSearchFieldStore.open(coordinator.parent.$isPresented)
        }
        glass.onClose = { [weak glass, weak coordinator] in
            glass?.move(open: false)
            DuckSearchFieldStore.afterMotionStarts { coordinator?.parent.onCancel() }
        }
        glass.onClear = { [weak coordinator] in
            DuckHaptics.tap()
            coordinator?.parent.query = ""
            DuckSearchFieldStore.focus()
        }
        return glass
    }

    func updateUIView(_ glass: DuckSearchGlassView, context: Context) {
        let coordinator = context.coordinator
        coordinator.parent = self
        glass.reduceMotion = reduceMotion
        // Only on a change. Asking on every update would bring back a keyboard the user has dismissed,
        // and would undo a tap whose new value is still on its way here.
        if coordinator.presented != isPresented {
            coordinator.presented = isPresented
            glass.move(open: isPresented)
            DuckSearchFieldStore.afterMotionStarts { [weak coordinator] in coordinator?.syncFocus() }
        }
        if glass.field.text != query {
            glass.field.text = query
            glass.textChanged()
        }
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: DuckSearchGlass
        var presented = false
        weak var glass: DuckSearchGlassView?

        init(parent: DuckSearchGlass) {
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
            guard let field = glass?.field else { return }
            if presented {
                requestFocus(field, attempt: 0)
            } else if field.isFirstResponder {
                field.resignFirstResponder()
            }
        }

        private func requestFocus(_ field: UITextField, attempt: Int) {
            guard presented, !field.isFirstResponder else { return }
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
