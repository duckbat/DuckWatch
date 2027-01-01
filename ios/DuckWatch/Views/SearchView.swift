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
    @State private var fieldFocused = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Image("Logo")
                .resizable()
                .scaledToFit()
                .frame(width: 46, height: 46)
                .frame(maxWidth: .infinity)
                .accessibilityLabel("DuckWatch")
                .padding(.top, 8)

            searchField

            if submitted.isEmpty && !filters.isActive {
                idleList
            } else {
                resultsList
            }
        }
        .duckPageScreen()
        .background(DismissSearchKeyboard(isFocused: $fieldFocused))
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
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
            focusFieldIfNeeded()
        }
        .onChange(of: app.focusSearchField) { _, wantsFocus in
            if wantsFocus { focusFieldIfNeeded() }
        }
    }

    private func focusFieldIfNeeded() {
        guard focusOnAppear || app.focusSearchField else { return }
        fieldFocused = true
        app.focusSearchField = false
    }

    private var searchField: some View {
        HStack(spacing: 10) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 16, weight: .light))
                .foregroundStyle(DuckTheme.muted)
            SearchTextField(text: $query, isFocused: $fieldFocused, onSubmit: runSearch)
                .frame(maxWidth: .infinity)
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
        .padding(.horizontal, 20)
        .frame(height: 48)
        .duckSearchGlass()
        .padding(.horizontal, 16)
        .padding(.top, 8)
        .padding(.bottom, 12)
    }

    private var idleList: some View {
        let allBrands = brands.isEmpty ? app.brands : brands
        let popularBrands = Self.popularBrandNames.compactMap { name in allBrands.first { $0.brand == name } }

        return List {
            if query.trimmingCharacters(in: .whitespaces).count >= 2 {
                Section {
                    ForEach(suggestions) { model in
                        WatchRowLink(model: model)
                            .listRowBackground(DuckTheme.page)
                    }
                } header: {
                    searchSectionHeader("Suggestions")
                }
            } else {
                if !app.recentSearches.isEmpty {
                    Section {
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

                        ForEach(app.recentSearches, id: \.self) { item in
                            Button {
                                query = item
                                runSearch()
                            } label: {
                                HStack(spacing: 10) {
                                    phosphorIcon(isBrandSearch(item) ? "PhosphorTag" : "PhosphorWatch")
                                    Text(item)
                                        .foregroundStyle(DuckTheme.ink)
                                }
                            }
                            .listRowBackground(DuckTheme.page)
                        }
                    }
                }
                Section {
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
                } header: {
                    searchSectionHeader("Popular searches")
                }
                Section {
                    ForEach(popularBrands) { brand in
                        brandRow(brand)
                    }
                    ForEach(allBrands.filter { brand in !popularBrands.contains(where: { $0.id == brand.id }) }) { brand in
                        brandRow(brand)
                    }
                } header: {
                    searchSectionHeader("Brands and models")
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .scrollDismissesKeyboard(.immediately)
        .background(DuckTheme.page)
        .duckHideScrollEdge()
        .font(DuckTheme.sans(15))
    }

    private func searchSectionHeader(_ title: String) -> some View {
        Text(title)
            .font(DuckTheme.sans(13, weight: .semibold))
            .foregroundStyle(DuckTheme.muted)
            .textCase(nil)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(DuckTheme.page)
            .listRowInsets(EdgeInsets())
            .listRowBackground(DuckTheme.page)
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
                DuckStatusView(kind: .offline, title: "Could not load watches", detail: error)
                    .frame(minHeight: 320)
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
        .duckHideScrollEdge()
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

private struct SearchTextField: UIViewRepresentable {
    @Binding var text: String
    @Binding var isFocused: Bool
    var onSubmit: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> UITextField {
        let field = ClearSearchField()
        field.borderStyle = .none
        field.backgroundColor = .clear
        field.isOpaque = false
        field.textColor = UIColor(red: 31 / 255, green: 30 / 255, blue: 27 / 255, alpha: 1)
        field.tintColor = UIColor(red: 138 / 255, green: 98 / 255, blue: 0 / 255, alpha: 1)
        field.font = UIFont(name: "Inter-Regular", size: 16) ?? .systemFont(ofSize: 16, weight: .light)
        field.attributedPlaceholder = NSAttributedString(
            string: "Brand, model or reference",
            attributes: [
                .foregroundColor: UIColor(red: 143 / 255, green: 140 / 255, blue: 133 / 255, alpha: 1),
                .font: field.font as Any,
            ]
        )
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.returnKeyType = .search
        field.delegate = context.coordinator
        field.accessibilityIdentifier = "duck-search-field"
        field.setContentHuggingPriority(.defaultLow, for: .horizontal)
        field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        field.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .editingChanged)
        return field
    }

    func updateUIView(_ field: UITextField, context: Context) {
        context.coordinator.parent = self
        field.backgroundColor = .clear
        field.subviews.forEach { $0.backgroundColor = .clear }
        if field.text != text {
            field.text = text
        }
        if isFocused, !field.isFirstResponder {
            DispatchQueue.main.async { field.becomeFirstResponder() }
        } else if !isFocused, field.isFirstResponder {
            DispatchQueue.main.async { field.resignFirstResponder() }
        }
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: SearchTextField

        init(_ parent: SearchTextField) {
            self.parent = parent
        }

        @objc func changed(_ field: UITextField) {
            parent.text = field.text ?? ""
        }

        func textFieldDidBeginEditing(_ textField: UITextField) {
            parent.isFocused = true
            textField.backgroundColor = .clear
            textField.subviews.forEach { $0.backgroundColor = .clear }
            DispatchQueue.main.async {
                textField.backgroundColor = .clear
                textField.subviews.forEach { subview in
                    subview.backgroundColor = .clear
                    subview.subviews.forEach { $0.backgroundColor = .clear }
                }
            }
        }

        func textFieldDidEndEditing(_ textField: UITextField) {
            parent.isFocused = false
        }

        func textFieldShouldReturn(_ textField: UITextField) -> Bool {
            parent.onSubmit()
            return true
        }
    }
}

private struct DismissSearchKeyboard: UIViewRepresentable {
    @Binding var isFocused: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator(isFocused: $isFocused)
    }

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        context.coordinator.attach(from: view)
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.isFocused = $isFocused
        context.coordinator.attach(from: uiView)
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var isFocused: Binding<Bool>
        private weak var window: UIWindow?
        private var recognizer: UITapGestureRecognizer?

        init(isFocused: Binding<Bool>) {
            self.isFocused = isFocused
        }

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
            guard isFocused.wrappedValue, let window = gesture.view else { return }
            let point = gesture.location(in: window)
            if let field = searchField(in: window) {
                let frame = field.convert(field.bounds, to: window).insetBy(dx: -140, dy: -20)
                if frame.contains(point) { return }
            }
            isFocused.wrappedValue = false
            window.endEditing(true)
        }

        private func searchField(in view: UIView) -> UIView? {
            if view.accessibilityIdentifier == "duck-search-field" { return view }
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

private final class ClearSearchField: UITextField {
    override var backgroundColor: UIColor? {
        get { .clear }
        set { super.backgroundColor = .clear }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        super.backgroundColor = .clear
        isOpaque = false
        layer.backgroundColor = UIColor.clear.cgColor
        clearBackgrounds(in: self)
    }

    private func clearBackgrounds(in view: UIView) {
        for subview in view.subviews {
            subview.backgroundColor = .clear
            subview.isOpaque = false
            subview.layer.backgroundColor = UIColor.clear.cgColor
            clearBackgrounds(in: subview)
        }
    }
}
