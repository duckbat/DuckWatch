import SwiftUI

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
    @FocusState private var fieldFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            searchField
            HStack {
                Spacer()
                Button("Clear") { clearEverything() }
                    .font(DuckTheme.sans(15, weight: .medium))
                    .foregroundStyle(DuckTheme.accentText)
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 4)

            if submitted.isEmpty && !filters.isActive {
                idleList
            } else {
                resultsList
            }
        }
        .duckPageScreen()
        .navigationTitle("Search")
        .navigationBarTitleDisplayMode(.large)
        .navigationDestination(for: BrandFacet.self) { BrandModelsView(brand: $0) }
        .navigationDestination(for: ModelLine.self) { line in
            BrandFamilyView(brand: line.model.brand, family: line.family)
        }
        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    showFilters = true
                } label: {
                    Label("Filter", systemImage: "line.3.horizontal.decrease")
                }
                .disabled(submitted.isEmpty && results.isEmpty)
            }
        }
        .sheet(isPresented: $showFilters) {
            FilterSheet(dials: available.dials, materials: available.materials, currency: app.currency, filters: $filters)
        }
        .onChange(of: query) { _, value in
            Task { await loadSuggestions(value) }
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
            fieldFocused = focusOnAppear
        }
    }

    private var searchField: some View {
        HStack(spacing: 10) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 16, weight: .light))
                .foregroundStyle(DuckTheme.muted)
            TextField("Brand, model or reference", text: $query)
                .font(DuckTheme.sans(16, weight: .light))
                .foregroundStyle(DuckTheme.ink)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($fieldFocused)
                .submitLabel(.search)
                .onSubmit { runSearch() }
            if !query.isEmpty {
                Button {
                    query = ""
                    suggestions = []
                    fieldFocused = true
                } label: {
                    Image(systemName: "xmark")
                        .font(.system(size: 9, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 18, height: 18)
                        .background(DuckTheme.accentText, in: Circle())
                }
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.horizontal, 16)
        .frame(height: 44)
        .background(Color(red: 245 / 255, green: 244 / 255, blue: 242 / 255), in: Capsule())
        .padding(.horizontal, 16)
        .padding(.top, 8)
    }

    private var idleList: some View {
        List {
            Section {
                NavigationLink {
                    BrandListView(brands: brands.isEmpty ? app.brands : brands)
                } label: {
                    HStack {
                        Text("Brands and models")
                            .font(DuckTheme.sans(16, weight: .medium))
                            .foregroundStyle(DuckTheme.ink)
                        Spacer()
                        Text("\(brands.isEmpty ? app.brands.count : brands.count)")
                            .foregroundStyle(DuckTheme.muted)
                    }
                }
                .listRowBackground(DuckTheme.page)
            }

            if query.trimmingCharacters(in: .whitespaces).count >= 2 {
                Section("Suggestions") {
                    ForEach(suggestions) { model in
                        WatchRowLink(model: model)
                            .listRowBackground(DuckTheme.page)
                    }
                }
            } else {
                if !app.recentSearches.isEmpty {
                    Section("Recent searches") {
                        ForEach(app.recentSearches, id: \.self) { item in
                            Button(item) {
                                query = item
                                runSearch()
                            }
                            .foregroundStyle(DuckTheme.ink)
                            .listRowBackground(DuckTheme.page)
                        }
                    }
                }
                Section("Popular searches") {
                    ForEach(DuckTheme.popularSearches, id: \.self) { item in
                        Button {
                            query = item
                            runSearch()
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
                    }
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .font(DuckTheme.sans(15))
    }

    private var resultsList: some View {
        List {
            HStack {
                Text("\(total) watches")
                    .foregroundStyle(DuckTheme.ink2)
                Spacer()
                Button {
                    showFilters = true
                } label: {
                    Label(filters.isActive ? "Filtered" : "Filter", systemImage: "line.3.horizontal.decrease")
                }
                .foregroundStyle(DuckTheme.ink)
            }
            .listRowBackground(DuckTheme.page)
            .listRowSeparator(.hidden)

            if loading && results.isEmpty {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .listRowBackground(DuckTheme.page)
            } else if let error {
                Text(error)
                    .foregroundStyle(DuckTheme.danger)
                    .listRowBackground(DuckTheme.page)
            } else {
                ForEach(results) { model in
                    WatchRowLink(model: model)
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
    }

    private func runSearch() {
        submitted = query.trimmingCharacters(in: .whitespacesAndNewlines)
        app.rememberSearch(submitted)
        Task { await loadResults(page: 1, append: false) }
    }

    private func clearEverything() {
        query = ""
        submitted = ""
        suggestions = []
        results = []
        filters = SearchFilterState()
        total = 0
        page = 1
        pages = 1
        error = nil
        app.clearRecentSearches()
        fieldFocused = false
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
                dial: filters.dial,
                material: filters.material,
                min: Double(filters.min),
                max: Double(filters.max),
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
