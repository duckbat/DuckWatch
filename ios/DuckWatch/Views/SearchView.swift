import SwiftUI

struct SearchView: View {
    @Environment(AppModel.self) private var app
    @State private var query = ""
    @State private var submitted = ""
    @State private var suggestions: [WatchModel] = []
    @State private var results: [WatchModel] = []
    @State private var filters = SearchFilterState()
    @State private var available = SearchFilters(dials: [], materials: [])
    @State private var total = 0
    @State private var page = 1
    @State private var pages = 1
    @State private var showFilters = false
    @State private var loading = false
    @State private var error: String?
    @State private var searching = false

    var body: some View {
        Group {
            if submitted.isEmpty && !filters.isActive {
                suggestionsList
            } else {
                resultsGrid
            }
        }
        .duckPageScreen()
        .navigationTitle("Search")
        .navigationBarTitleDisplayMode(.large)
        .searchable(text: $query, prompt: "Brand, model or reference")
        .onSubmit(of: .search) { runSearch() }
        .onChange(of: query) { _, value in
            Task { await loadSuggestions(value) }
        }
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
        .onChange(of: filters) { _, _ in
            if !submitted.isEmpty || filters.isActive { runSearch() }
        }
        .onChange(of: app.currency) { _, _ in
            if !submitted.isEmpty { runSearch() }
        }
    }

    private var suggestionsList: some View {
        List {
            if query.trimmingCharacters(in: .whitespaces).count >= 2 {
                Section("Suggestions") {
                    ForEach(suggestions) { model in
                        WatchRowLink(model: model)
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
                        }
                    }
                }
                Section("Popular searches") {
                    ForEach(DuckTheme.popularSearches, id: \.self) { item in
                        Button(item) {
                            query = item
                            runSearch()
                        }
                    }
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .font(DuckTheme.sans(15))
    }

    private var resultsGrid: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text("\(total) watches")
                        .foregroundStyle(DuckTheme.ink2)
                    Spacer()
                    Button {
                        showFilters = true
                    } label: {
                        Label(filters.isActive ? "Filtered" : "Filter", systemImage: "line.3.horizontal.decrease")
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .duckGlass(cornerRadius: 18)
                    }
                }
                if loading && results.isEmpty {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 40)
                } else if let error {
                    ContentUnavailableView("Search failed", systemImage: "exclamationmark.triangle", description: Text(error))
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 22) {
                        ForEach(results) { model in
                            NavigationLink(value: model) {
                                WatchCardView(model: model)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    if page < pages {
                        Button("Load more") {
                            Task { await loadResults(page: page + 1, append: true) }
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                    }
                }
            }
            .padding(16)
        }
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
        searching = true
        do {
            let response = try await app.client.search(q: q, limit: 6, currency: app.currency, regions: app.regions)
            if query.trimmingCharacters(in: .whitespacesAndNewlines) == q {
                suggestions = response.items
            }
        } catch {
            suggestions = []
        }
        searching = false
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
