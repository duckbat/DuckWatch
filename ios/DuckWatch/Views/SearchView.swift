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
    @FocusState private var searchFocused: Bool

    var body: some View {
        Group {
            if submitted.isEmpty && !filters.isActive {
                idleList
            } else {
                resultsList
            }
        }
        .duckPageScreen()
        .background(DismissSearchKeyboard())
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
            .padding(.top, DuckChrome.buttonTop)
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
                submitted = ""
                suggestions = []
            }
            Task { await loadSuggestions(value) }
        }
        .onChange(of: searchPresented) { _, presented in
            searchFocused = presented
            if !presented && query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                submitted = ""
                suggestions = []
            }
        }
        .onChange(of: searchFocused) { _, focused in
            if !focused && query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                searchPresented = false
            }
        }
        .onChange(of: filters) { _, _ in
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

    private func cancelSearch() {
        query = ""
        submitted = ""
        suggestions = []
        results = []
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
            .listRowBackground(DuckTheme.page)
            .listRowSeparator(.hidden)
            .listRowInsets(EdgeInsets(top: DuckChrome.brandTop, leading: DuckChrome.brandLeading, bottom: 12, trailing: 20))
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
            results = append ? results + response.items : response.items
            total = response.total ?? results.count
            self.page = response.page ?? page
            pages = response.pages ?? 1
            available = response.filters ?? available
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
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
        Group {
            if #available(iOS 26, *) {
                GlassEffectContainer(spacing: 16) {
                    morphingControl
                }
            } else {
                morphingControl
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.32), value: isPresented)
    }

    @ViewBuilder
    private var morphingControl: some View {
        if isPresented {
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 16, weight: .medium))
                    .foregroundStyle(DuckTheme.muted)
                TextField("Brand, model or reference", text: $query)
                    .focused(focused)
                    .submitLabel(.search)
                    .font(DuckTheme.sans(16))
                    .onSubmit(onSubmit)
                Button(action: onCancel) {
                    Image(systemName: "xmark")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(DuckTheme.ink)
                        .frame(width: 28, height: 28)
                }
                .accessibilityLabel("Cancel")
            }
            .padding(.horizontal, 14)
            .frame(maxWidth: .infinity)
            .frame(height: DuckChrome.buttonSize)
            .modifier(DuckSearchGlass(id: "search", namespace: glass, capsule: true))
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
}

private struct DuckSearchGlass: ViewModifier {
    var id: String
    var namespace: Namespace.ID
    var capsule: Bool

    func body(content: Content) -> some View {
        if #available(iOS 26, *) {
            content
                .glassEffect(.regular.interactive(), in: capsule ? AnyShape(Capsule()) : AnyShape(Circle()))
                .glassEffectID(id, in: namespace)
                .overlay((capsule ? AnyShape(Capsule()) : AnyShape(Circle())).stroke(Color.white.opacity(0.7), lineWidth: 0.5))
                .shadow(color: Color.black.opacity(0.08), radius: 8, y: 2)
        } else if capsule {
            content.duckGlassCapsule()
        } else {
            content.duckGlassCircle()
        }
    }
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
    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        context.coordinator.attach(from: view)
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.attach(from: uiView)
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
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
            guard let window = gesture.view else { return }
            let point = gesture.location(in: window)
            if let field = searchField(in: window) {
                let frame = field.convert(field.bounds, to: window).insetBy(dx: -24, dy: -16)
                if frame.contains(point) { return }
            }
            window.endEditing(true)
        }

        private func searchField(in view: UIView) -> UIView? {
            if view is UISearchBar || view is UITextField { return view }
            for child in view.subviews {
                if let found = searchField(in: child) { return found }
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
