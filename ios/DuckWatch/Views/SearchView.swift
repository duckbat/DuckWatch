import SwiftUI
import UIKit

struct SearchView: View {
    var focusOnAppear: Bool = false
    @Environment(AppModel.self) private var app
    @State private var query = ""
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
    @State private var searchPresented = false
    @State private var loadGeneration = 0
    @State private var suppressFilterSearch = false
    @FocusState private var searchFocused: Bool
    @Environment(\.duckSafeAreaTop) private var safeAreaTop
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Group {
            if showingIdle {
                idleList
            } else {
                resultsList
            }
        }
        .duckPageScreen()
        .background(DismissSearchKeyboard(isActive: searchFocused))
        .navigationTitle("Search")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .navigationBar)
        .ignoresSafeArea(edges: .top)
        .overlay(alignment: .top) {
            DuckSearchChrome(
                query: $query,
                isPresented: $searchPresented,
                focused: $searchFocused,
                onSubmit: runSearch,
                onCancel: cancelSearch
            )
            .padding(.top, DuckChrome.buttonTop(safeAreaTop: safeAreaTop))
            .padding(.horizontal, DuckChrome.buttonTrailing)
            .ignoresSafeArea(edges: .top)
        }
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
        .onChange(of: query) { _, value in
            if value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                clearResults()
                resetFiltersQuietly()
            }
            Task { await loadSuggestions(value) }
        }
        .onChange(of: searchPresented) { _, presented in
            searchFocused = presented
            if !presented && query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                clearResults()
            }
        }
        .onChange(of: searchFocused) { _, focused in
            if !focused && query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                searchPresented = false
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
            focusFieldIfNeeded()
        }
        .onChange(of: app.focusSearchField) { _, wantsFocus in
            if wantsFocus { focusFieldIfNeeded() }
        }
    }

    private func focusFieldIfNeeded() {
        guard focusOnAppear || app.focusSearchField else { return }
        searchPresented = true
        searchFocused = true
        app.focusSearchField = false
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

    private func cancelSearch() {
        query = ""
        clearResults()
        resetFiltersQuietly()
        searchPresented = false
        searchFocused = false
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
                        Button("Clear") { app.clearRecentSearches() }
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
        .scrollDismissesKeyboard(.immediately)
        .background(DuckTheme.page)
        .font(DuckTheme.sans(15))
    }

    private var searchBrandRow: some View {
        DuckLogoMark()
            .opacity(searchPresented ? 0 : 1)
            .accessibilityHidden(searchPresented)
            .animation(reduceMotion ? nil : .easeInOut(duration: 0.2), value: searchPresented)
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
        .scrollDismissesKeyboard(.immediately)
        .background(DuckTheme.page)
    }

    private func pickSearch(_ item: String) {
        query = item
        searchPresented = true
        searchFocused = true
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

private struct DuckSearchChrome: View {
    @Binding var query: String
    @Binding var isPresented: Bool
    var focused: FocusState<Bool>.Binding
    var onSubmit: () -> Void
    var onCancel: () -> Void
    @Namespace private var glass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        morphingControl
            .animation(reduceMotion ? nil : .snappy(duration: 0.32), value: isPresented)
    }

    @ViewBuilder
    private var morphingControl: some View {
        if isPresented {
            HStack(spacing: 12) {
                searchField
                Button(action: onCancel) {
                    Image(systemName: "xmark")
                        .font(.system(size: 20, weight: .medium))
                        .foregroundStyle(DuckTheme.ink)
                        .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .duckGlassCircle()
                .accessibilityLabel("Close search")
            }
        } else {
            HStack {
                Spacer(minLength: 0)
                DuckSearchButton {
                    isPresented = true
                }
                .modifier(DuckSearchGlassID(id: "search", namespace: glass))
            }
        }
    }

    private var searchField: some View {
        HStack(spacing: 10) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 20, weight: .medium))
                .foregroundStyle(DuckTheme.ink)
            ZStack(alignment: .leading) {
                TextField("", text: $query)
                    .focused(focused)
                    .submitLabel(.search)
                    .font(DuckTheme.sans(16))
                    .foregroundStyle(DuckTheme.ink)
                    .tint(DuckTheme.accentText)
                    .onSubmit(onSubmit)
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
        .duckGlassCapsule()
        .modifier(DuckSearchGlassID(id: "search", namespace: glass))
    }

    private static let placeholder = "Brand, model or reference"
}

private struct DuckSearchGlassID: ViewModifier {
    var id: String
    var namespace: Namespace.ID

    func body(content: Content) -> some View {
        if #available(iOS 26, *) {
            content.glassEffectID(id, in: namespace)
        } else {
            content
        }
    }
}

private struct DismissSearchKeyboard: UIViewRepresentable {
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
