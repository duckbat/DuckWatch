import SwiftUI

enum FilterGroup: String, CaseIterable, Identifiable, Codable, CodingKeyRepresentable {
    case brand, family, size, dial, material

    var id: String { rawValue }

    var title: String {
        switch self {
        case .brand: return "Brand"
        case .family: return "Model line"
        case .size: return "Case size"
        case .dial: return "Dial colour"
        case .material: return "Material"
        }
    }

    var plural: String {
        switch self {
        case .brand: return "brands"
        case .family: return "model lines"
        case .size: return "sizes"
        case .dial: return "colours"
        case .material: return "materials"
        }
    }

    func options(in facets: SearchFacets) -> [FacetOption] {
        switch self {
        case .brand: return facets.brands
        case .family: return facets.families
        case .size: return facets.sizes
        case .dial: return facets.dials
        case .material: return facets.materials
        }
    }

    func label(_ value: String) -> String {
        switch self {
        case .dial: return value.localizedCapitalized
        case .size:
            switch value {
            case "under-34": return "Under 34 mm"
            case "over-45": return "46 mm and up"
            default: return value.replacingOccurrences(of: "-", with: "–") + " mm"
            }
        default: return value
        }
    }
}

struct SearchFilterState: Equatable, Codable {
    private var chosen: [FilterGroup: [String]] = [:]
    var pricedOnly = false
    var min: String = ""
    var max: String = ""

    subscript(group: FilterGroup) -> [String] {
        get { chosen[group] ?? [] }
        set {
            chosen[group] = newValue.isEmpty ? nil : newValue
            // A model line belongs to the brand it was chosen from.
            if group == .brand { chosen[.family] = nil }
        }
    }

    mutating func toggle(_ value: String, in group: FilterGroup, allowsSeveral: Bool = true) {
        if self[group].contains(value) {
            self[group].removeAll { $0 == value }
        } else {
            self[group] = allowsSeveral ? self[group] + [value] : [value]
        }
    }

    var hasRange: Bool { !min.isEmpty || !max.isEmpty }

    /// The lower amount first, whichever field it was typed in.
    private var range: (min: Int?, max: Int?) {
        guard let low = Int(min), let high = Int(max) else { return (Int(min), Int(max)) }
        return (Swift.min(low, high), Swift.max(low, high))
    }

    func rangeLabel(currency: String) -> String {
        let amount = { (value: Int) in money(Double(value), currency: currency) }
        switch range {
        case let (low?, high?): return "\(amount(low)) – \(amount(high))"
        case let (low?, nil): return "From \(amount(low))"
        case let (nil, high?): return "Up to \(amount(high))"
        default: return ""
        }
    }

    /// Catalog search parameters. A minimum of 0 leaves out watches without a price.
    var query: [String: String] {
        var query = Dictionary(uniqueKeysWithValues: chosen.map { ($0.key.rawValue, $0.value.joined(separator: "|")) })
        query["min"] = (range.min ?? (pricedOnly ? 0 : nil)).map(String.init)
        query["max"] = range.max.map(String.init)
        return query
    }

    var isActive: Bool { activeCount > 0 }

    var activeCount: Int {
        chosen.count + (pricedOnly || hasRange ? 1 : 0)
    }

    /// One label per choice, in the order of the filter sheet.
    func labels(currency: String) -> [String] {
        FilterGroup.allCases.flatMap { group in self[group].map(group.label) }
            + (pricedOnly ? [Self.pricedLabel] : [])
            + (hasRange ? [rangeLabel(currency: currency)] : [])
    }

    static let pricedLabel = "Has a price"

    /// The same choices, whatever order they were tapped in.
    func matches(_ other: SearchFilterState) -> Bool {
        chosen.mapValues(Set.init) == other.chosen.mapValues(Set.init)
            && pricedOnly == other.pricedOnly
            && range == other.range
    }

    /// Without a rate the range is dropped, because the same number in another currency is a different price.
    func converted(from: String, to: String, fx: FXRates?) -> SearchFilterState {
        guard hasRange, from != to else { return self }
        let amount = { (text: String) -> String in
            guard let value = Double(text), let price = PriceMath.convert(value, from: from, to: to, fx: fx) else { return "" }
            return String(Int(PriceMath.roundedAmount(price)))
        }
        var copy = self
        copy.min = amount(min)
        copy.max = amount(max)
        return copy
    }
}

struct FilterSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize
    var facets: SearchFacets
    /// Nil when the last search failed.
    var total: Int?
    var loading: Bool
    var currency: String
    @Binding var filters: SearchFilterState

    @State private var open: Set<FilterGroup>
    @State private var rangeOpen: Bool
    /// Groups that had a choice to make since the sheet opened. They stay, so the page does not jump while choosing.
    @State private var offered: Set<FilterGroup>
    @State private var minText: String
    @State private var maxText: String
    @FocusState private var focusedAmount: Amount?

    private enum Amount { case min, max }
    /// Up to `inlineLimit` values are all shown. Longer filters show the first `commonCount` and link to the rest.
    private static let inlineLimit = 16
    private static let commonCount = 12
    private static let priceID = "price"

    init(facets: SearchFacets, total: Int?, loading: Bool, currency: String, filters: Binding<SearchFilterState>) {
        self.facets = facets
        self.total = total
        self.loading = loading
        self.currency = currency
        _filters = filters
        let state = filters.wrappedValue
        _open = State(initialValue: Set(FilterGroup.allCases.filter { !state[$0].isEmpty }))
        _rangeOpen = State(initialValue: state.hasRange)
        _offered = State(initialValue: Self.choices(in: facets))
        _minText = State(initialValue: state.min)
        _maxText = State(initialValue: state.max)
    }

    var body: some View {
        NavigationStack {
            ScrollViewReader { scroll in
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        ForEach(FilterGroup.allCases.filter(isShown)) { group in
                            filterCard { groupSection(group) }
                                .id(group.id)
                        }
                        filterCard { priceSection }
                            .id(Self.priceID)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)
                    .padding(.bottom, 28)
                    .contentShape(Rectangle())
                    .onTapGesture { focusedAmount = nil }
                }
                .onChange(of: open) { old, new in
                    if let opened = new.subtracting(old).first { reveal(opened.id, in: scroll) }
                }
                .onChange(of: rangeOpen) { _, isOpen in
                    if isOpen { reveal(Self.priceID, in: scroll) }
                }
                .onChange(of: focusedAmount) { _, amount in
                    if amount != nil { reveal(Self.priceID, in: scroll, after: .milliseconds(350)) }
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .duckClearTopEdge()
            .duckPageScreen()
            .duckFloatingBar(edge: .top) { topBar }
            .duckFloatingBar(edge: .bottom) {
                // Above the keyboard it would cover the price fields.
                if focusedAmount == nil {
                    SelectedFiltersBar(filters: $filters, currency: currency)
                }
            }
            .navigationTitle("Filters")
            .toolbar(.hidden, for: .navigationBar)
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .presentationCornerRadius(28)
        .onChange(of: facets) { _, facets in
            withAnimation(.easeInOut(duration: 0.2)) { offered.formUnion(Self.choices(in: facets)) }
        }
        .onChange(of: [filters.min, filters.max]) { _, amounts in
            if amounts != [minText, maxText] { (minText, maxText) = (amounts[0], amounts[1]) }
        }
        .task(id: [minText, maxText]) {
            // Search once the amount is typed, not on every digit.
            try? await Task.sleep(for: .milliseconds(450))
            if !Task.isCancelled { applyRange() }
        }
        .onDisappear(perform: applyRange)
    }

    /// Scrolls just enough to show a card, once the card has opened or the keyboard is up.
    private func reveal(_ id: String, in scroll: ScrollViewProxy, after delay: Duration = .milliseconds(50)) {
        Task {
            try? await Task.sleep(for: delay)
            withAnimation(.easeInOut(duration: 0.25)) { scroll.scrollTo(id) }
        }
    }

    // MARK: Top bar

    private var topBar: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 8) {
                resetButton.frame(maxWidth: .infinity, alignment: .leading)
                heading.fixedSize()
                doneButton.frame(maxWidth: .infinity, alignment: .trailing)
            }
            VStack(spacing: 8) {
                heading
                HStack(spacing: 8) {
                    resetButton
                    Spacer(minLength: 0)
                    doneButton
                }
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 20)
        .padding(.bottom, 8)
        // The same limit as system bars, which do not grow through all accessibility sizes either.
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)
    }

    private var heading: some View {
        VStack(spacing: 2) {
            Text("Filters")
                .font(DuckTheme.sans(17, weight: .semibold))
                .foregroundStyle(DuckTheme.ink)
                .accessibilityAddTraits(.isHeader)
            Text(totalLabel)
                .font(DuckTheme.sans(13))
                .monospacedDigit()
                .foregroundStyle(DuckTheme.ink2)
                .contentTransition(.numericText())
                .opacity(loading ? 0.5 : 1)
                .animation(.easeInOut(duration: 0.2), value: total)
                .accessibilityAddTraits(.updatesFrequently)
        }
        .lineLimit(1)
    }

    private var totalLabel: String {
        guard let total else { return "Could not load" }
        switch total {
        case 0: return loading ? "Loading…" : "No watches"
        case 1: return "1 watch"
        default: return "\(total.formatted()) watches"
        }
    }

    private var resetButton: some View {
        DuckGlassTextButton(title: "Reset", disabled: !canReset) {
            focusedAmount = nil
            withAnimation(.easeInOut(duration: 0.2)) {
                filters = SearchFilterState()
                open = []
                rangeOpen = false
                minText = ""
                maxText = ""
            }
        }
    }

    private var doneButton: some View {
        DuckGlassTextButton(title: "Done", emphasized: true) { dismiss() }
    }

    private var canReset: Bool {
        filters.isActive || !open.isEmpty || rangeOpen
    }

    // MARK: Groups

    private static func choices(in facets: SearchFacets) -> Set<FilterGroup> {
        Set(FilterGroup.allCases.filter { $0.options(in: facets).count > 1 })
    }

    private func isShown(_ group: FilterGroup) -> Bool {
        offered.contains(group) || !filters[group].isEmpty
    }

    private func groupBinding(_ group: FilterGroup) -> Binding<Bool> {
        Binding(
            get: { open.contains(group) },
            set: { on in
                withAnimation(.easeInOut(duration: 0.2)) {
                    if on {
                        open.insert(group)
                    } else {
                        open.remove(group)
                        filters[group] = []
                        if group == .brand { open.remove(.family) }
                    }
                }
            }
        )
    }

    @ViewBuilder
    private func groupSection(_ group: FilterGroup) -> some View {
        let options = group.options(in: facets)
        let isOpen = open.contains(group)
        toggleRow(group.title, detail: detail(group, options: options), isOn: groupBinding(group))
            .disabled(!isOpen && options.count < 2)
        if isOpen {
            divider
            VStack(alignment: .leading, spacing: 4) {
                FlowLayout(spacing: 8) {
                    ForEach(inlineOptions(group, options: options)) { option in
                        OptionChip(group: group, option: option, selected: filters[group].contains(option.value)) {
                            filters.toggle(option.value, in: group, allowsSeveral: facets.allowsSeveral)
                        }
                    }
                }
                if options.count > Self.inlineLimit {
                    NavigationLink {
                        FilterOptionList(
                            group: group,
                            options: options,
                            allowsSeveral: facets.allowsSeveral,
                            currency: currency,
                            filters: $filters
                        )
                    } label: {
                        HStack {
                            Text("All \(options.count) \(group.plural)")
                                .font(DuckTheme.sans(15, weight: .medium))
                                .foregroundStyle(DuckTheme.ink)
                            Spacer(minLength: 8)
                            Image(systemName: "chevron.forward")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundStyle(DuckTheme.muted)
                        }
                        .frame(minHeight: 48)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 14)
            .padding(.bottom, options.count > Self.inlineLimit ? 4 : 16)
        }
    }

    private func detail(_ group: FilterGroup, options: [FacetOption]) -> String? {
        let selected = filters[group]
        if !selected.isEmpty { return selected.map(group.label).joined(separator: ", ") }
        if options.count > 1 { return nil }
        if let only = options.first { return "Only \(group.label(only.value))" }
        return group == .family ? "Choose one brand first" : "None for these filters"
    }

    /// The most common values, and chosen ones from further down.
    private func inlineOptions(_ group: FilterGroup, options: [FacetOption]) -> [FacetOption] {
        let common = Array(options.prefix(options.count > Self.inlineLimit ? Self.commonCount : Self.inlineLimit))
        let missing = filters[group].filter { value in !common.contains { $0.value == value } }
        return common + missing.map { value in options.first { $0.value == value } ?? FacetOption(value: value, count: 0) }
    }

    // MARK: Price

    @ViewBuilder
    private var priceSection: some View {
        let noPrices = facets.prices?.count == 0
        if let prices = facets.prices {
            toggleRow(
                "Has a market price",
                detail: noPrices ? "No prices for these watches yet" : "\(prices.count.formatted()) \(prices.count == 1 ? "watch" : "watches")",
                isOn: $filters.pricedOnly
            )
            .disabled(noPrices && !filters.pricedOnly)
            divider
        }
        toggleRow(
            "Price range",
            detail: filters.hasRange ? filters.rangeLabel(currency: currency) : "In \(currency)",
            isOn: rangeBinding
        )
        .disabled(noPrices && !rangeOpen)
        if rangeOpen {
            divider
            let fields = typeSize.isAccessibilitySize
                ? AnyLayout(VStackLayout(spacing: 12))
                : AnyLayout(HStackLayout(spacing: 12))
            fields {
                amountField("From", text: $minText, hint: facets.prices?.min, amount: .min)
                amountField("To", text: $maxText, hint: facets.prices?.max, amount: .max)
            }
            .padding(16)
        }
    }

    private var rangeBinding: Binding<Bool> {
        Binding(
            get: { rangeOpen },
            set: { on in
                withAnimation(.easeInOut(duration: 0.2)) {
                    rangeOpen = on
                    if !on {
                        focusedAmount = nil
                        minText = ""
                        maxText = ""
                        applyRange()
                    }
                }
            }
        )
    }

    private func amountField(_ title: String, text: Binding<String>, hint: Double?, amount: Amount) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title)
                .font(DuckTheme.sans(13))
                .foregroundStyle(DuckTheme.ink2)
                .accessibilityHidden(true)
            TextField(title, text: text, prompt: Text(hint.map { money($0, currency: currency) } ?? "Any"))
                .keyboardType(.numberPad)
                .focused($focusedAmount, equals: amount)
                .font(DuckTheme.sans(17))
                .foregroundStyle(DuckTheme.ink)
                .padding(.horizontal, 14)
                .frame(minHeight: 48)
                .background(DuckTheme.paper, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .contentShape(Rectangle())
                .onTapGesture { focusedAmount = amount }
                .onChange(of: text.wrappedValue) { _, value in
                    let digits = String(value.filter { $0.isASCII && $0.isNumber }.prefix(12))
                    if digits != value { text.wrappedValue = digits }
                }
                .accessibilityLabel("\(title), price in \(currency)")
        }
    }

    private func applyRange() {
        if filters.min != minText { filters.min = minText }
        if filters.max != maxText { filters.max = maxText }
    }

    // MARK: Parts

    private var divider: some View {
        Rectangle()
            .fill(DuckTheme.line)
            .frame(height: 1)
            .padding(.leading, 16)
    }

    private func filterCard(@ViewBuilder content: () -> some View) -> some View {
        VStack(spacing: 0, content: content)
            .background {
                // `duckCard` would also put its shadow on every chip inside.
                RoundedRectangle(cornerRadius: DuckTheme.cardRadius, style: .continuous)
                    .fill(DuckTheme.card)
                    .shadow(color: .black.opacity(0.06), radius: 18, y: 6)
            }
    }

    private func toggleRow(_ title: String, detail: String?, isOn: Binding<Bool>) -> some View {
        Toggle(isOn: isOn) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(DuckTheme.sans(16))
                    .foregroundStyle(DuckTheme.ink)
                if let detail {
                    Text(detail)
                        .font(DuckTheme.sans(13))
                        .foregroundStyle(DuckTheme.ink2)
                        .lineLimit(2)
                }
            }
            .padding(.vertical, 6)
            .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
            .contentShape(Rectangle())
            .onTapGesture { isOn.wrappedValue.toggle() }
        }
        .tint(DuckTheme.accentText)
        .padding(.horizontal, 16)
        .padding(.vertical, 2)
    }
}

/// Every value of one filter, for the long ones.
private struct FilterOptionList: View {
    var group: FilterGroup
    var options: [FacetOption]
    var allowsSeveral: Bool
    var currency: String
    @Binding var filters: SearchFilterState
    @State private var search = ""

    private var isNamed: Bool { group == .brand || group == .family }

    private var shown: [FacetOption] {
        guard isNamed else { return options }
        let text = search.trimmingCharacters(in: .whitespacesAndNewlines)
        return options
            .filter { text.isEmpty || $0.value.localizedStandardContains(text) }
            .sorted { $0.value.localizedStandardCompare($1.value) == .orderedAscending }
    }

    var body: some View {
        VStack(spacing: 0) {
            if isNamed {
                TextField("Find \(group == .brand ? "a brand" : "a model line")", text: $search)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .font(DuckTheme.sans(15))
                    .padding(.horizontal, 14)
                    .frame(minHeight: 40)
                    .background(DuckTheme.surface, in: Capsule())
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
            }
            list
        }
        .duckPageScreen()
        .duckFloatingBar(edge: .bottom) { SelectedFiltersBar(filters: $filters, currency: currency) }
        .duckPageHeader(title: group.title)
    }

    private var list: some View {
        rows
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .scrollDismissesKeyboard(.immediately)
    }

    private var rows: some View {
        List {
            ForEach(shown) { option in
                row(option, selected: filters[group].contains(option.value))
            }
            if shown.isEmpty {
                Text("No match for “\(search)”.")
                    .font(DuckTheme.sans(15))
                    .foregroundStyle(DuckTheme.ink2)
                    .listRowBackground(DuckTheme.page)
                    .listRowSeparator(.hidden)
            }
        }
    }

    private func row(_ option: FacetOption, selected: Bool) -> some View {
        Button {
            DuckHaptics.select()
            filters.toggle(option.value, in: group, allowsSeveral: allowsSeveral)
        } label: {
            HStack(spacing: 12) {
                if group == .dial { DialSwatch(dial: option.value) }
                Text(group.label(option.value))
                    .font(DuckTheme.sans(16))
                    .foregroundStyle(DuckTheme.ink)
                Spacer(minLength: 8)
                if let count = option.count {
                    Text(count.formatted())
                        .font(DuckTheme.sans(14))
                        .foregroundStyle(DuckTheme.ink2)
                }
                Image(systemName: "checkmark")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(DuckTheme.accentText)
                    .opacity(selected ? 1 : 0)
                    .accessibilityHidden(true)
            }
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .listRowBackground(DuckTheme.page)
        .listRowInsets(EdgeInsets(top: 4, leading: 20, bottom: 4, trailing: 20))
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// What is on, one capsule per choice. Tapping one removes it.
private struct SelectedFiltersBar: View {
    @Binding var filters: SearchFilterState
    var currency: String

    private struct Item: Identifiable {
        var id: String
        var label: String
        var remove: () -> Void
    }

    var body: some View {
        let items = items
        if !items.isEmpty {
            ScrollViewReader { scroll in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(items) { item in
                            Button {
                                DuckHaptics.select()
                                withAnimation(.easeInOut(duration: 0.2)) { item.remove() }
                            } label: {
                                HStack(spacing: 8) {
                                    Text(item.label)
                                        .font(DuckTheme.sans(15, weight: .medium))
                                        .lineLimit(1)
                                    Image(systemName: "xmark")
                                        .font(.system(size: 12, weight: .semibold))
                                        .foregroundStyle(DuckTheme.ink2)
                                }
                                .foregroundStyle(DuckTheme.ink)
                                .padding(.horizontal, 16)
                                .frame(minHeight: 44)
                                .contentShape(Capsule())
                            }
                            .buttonStyle(.plain)
                            .duckGlassCapsule()
                            .accessibilityLabel("Remove \(item.label)")
                        }
                    }
                    .padding(.horizontal, 16)
                }
                .scrollClipDisabled()
                .onChange(of: items.map(\.id)) { old, new in
                    guard let added = new.first(where: { !old.contains($0) }) else { return }
                    withAnimation(.easeInOut(duration: 0.25)) { scroll.scrollTo(added) }
                }
            }
            .padding(.vertical, 8)
            .dynamicTypeSize(...DynamicTypeSize.accessibility2)
            .transition(.opacity)
        }
    }

    private var items: [Item] {
        var items = FilterGroup.allCases.flatMap { group in
            filters[group].map { value in
                Item(id: "\(group.rawValue)-\(value)", label: group.label(value)) { filters.toggle(value, in: group) }
            }
        }
        if filters.pricedOnly {
            items.append(Item(id: "priced", label: SearchFilterState.pricedLabel) { filters.pricedOnly = false })
        }
        if filters.hasRange {
            items.append(Item(id: "range", label: filters.rangeLabel(currency: currency)) {
                filters.min = ""
                filters.max = ""
            })
        }
        return items
    }
}

private struct OptionChip: View {
    var group: FilterGroup
    var option: FacetOption
    var selected: Bool
    var action: () -> Void

    private static let selectedFill = Color(red: 255 / 255, green: 246 / 255, blue: 216 / 255)

    var body: some View {
        Button {
            DuckHaptics.select()
            action()
        } label: {
            HStack(spacing: 8) {
                if group == .dial { DialSwatch(dial: option.value) }
                Text(group.label(option.value))
                    .font(DuckTheme.sans(15, weight: .medium))
                    .foregroundStyle(DuckTheme.ink)
                    .multilineTextAlignment(.leading)
                // The check takes the place of the count, so a tap never moves the other chips.
                ZStack {
                    Text((option.count ?? 0).formatted())
                        .font(DuckTheme.sans(13))
                        .foregroundStyle(DuckTheme.ink2)
                        .opacity(selected || option.count == nil ? 0 : 1)
                    Image(systemName: "checkmark")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(DuckTheme.accentText)
                        .opacity(selected ? 1 : 0)
                }
                .frame(minWidth: 14)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 6)
            .frame(minHeight: 44)
            .background(selected ? Self.selectedFill : DuckTheme.card, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .strokeBorder(selected ? DuckTheme.accent : DuckTheme.line, lineWidth: selected ? 1.5 : 1)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(group.label(option.value))
        .accessibilityValue(option.count.map { "\($0) \($0 == 1 ? "watch" : "watches")" } ?? "")
        .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
    }
}

/// The same colours as the website's dial dabs.
private struct DialSwatch: View {
    var dial: String

    private static let colors: [String: UInt32] = [
        "black": 0x16181A, "white": 0xF4F4F0, "blue": 0x234A8C, "green": 0x1F5C3D, "silver": 0xC3C7CB,
        "grey": 0x7D8288, "champagne": 0xD8C39A, "brown": 0x6B4A33, "pink": 0xE8B4C0, "purple": 0x5D3A78,
        "red": 0xA3262A, "orange": 0xDB7A2C, "yellow": 0xE4C44C, "salmon": 0xF1A58B, "turquoise": 0x3FB3B0,
        "beige": 0xD9CBB0, "ivory": 0xF1EAD6, "slate": 0x4B5661, "rhodium": 0x8F9499, "anthracite": 0x3A3D40,
        "cream": 0xEFE5CC, "coral": 0xEF7F69,
    ]

    var body: some View {
        let hex = Self.colors[dial] ?? 0xBBBBBB
        Circle()
            .fill(Color(
                red: Double(hex >> 16 & 0xFF) / 255,
                green: Double(hex >> 8 & 0xFF) / 255,
                blue: Double(hex & 0xFF) / 255
            ))
            .overlay(Circle().strokeBorder(DuckTheme.ink.opacity(0.15), lineWidth: 1))
            .frame(width: 20, height: 20)
            .accessibilityHidden(true)
    }
}

/// Places views from left to right and starts a new row when one is full.
private struct FlowLayout: Layout {
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        let frames = frames(width: width, subviews: subviews)
        let used = frames.map(\.maxX).max() ?? 0
        return CGSize(width: width.isFinite ? width : used, height: frames.map(\.maxY).max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, frame) in zip(subviews, frames(width: bounds.width, subviews: subviews)) {
            subview.place(
                at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
                proposal: ProposedViewSize(frame.size)
            )
        }
    }

    private func frames(width: CGFloat, subviews: Subviews) -> [CGRect] {
        var origin = CGPoint.zero
        var rowHeight: CGFloat = 0
        return subviews.map { subview in
            let ideal = subview.sizeThatFits(.unspecified)
            let size = ideal.width > width ? subview.sizeThatFits(ProposedViewSize(width: width, height: nil)) : ideal
            if origin.x > 0, origin.x + size.width > width {
                origin = CGPoint(x: 0, y: origin.y + rowHeight + spacing)
                rowHeight = 0
            }
            defer {
                origin.x += size.width + spacing
                rowHeight = max(rowHeight, size.height)
            }
            return CGRect(origin: origin, size: size)
        }
    }
}

private extension View {
    /// Leaves the back button in place while the search field is in use.
    @ViewBuilder
    func duckKeepsBackInSearch() -> some View {
        if #available(iOS 17.1, *) {
            searchPresentationToolbarBehavior(.avoidHidingContent)
        } else {
            self
        }
    }

    /// Keeps text that scrolls under the top bar from showing through behind its title.
    @ViewBuilder
    func duckClearTopEdge() -> some View {
        if #available(iOS 26, *) {
            scrollEdgeEffectStyle(.hard, for: .top)
        } else {
            self
        }
    }

    /// A bar that content scrolls under, with the system's soft edge where there is one.
    @ViewBuilder
    func duckFloatingBar(edge: VerticalEdge, @ViewBuilder content: () -> some View) -> some View {
        if #available(iOS 26, *) {
            safeAreaBar(edge: edge, content: content)
        } else {
            safeAreaInset(edge: edge, spacing: 0) {
                content()
                    .frame(maxWidth: .infinity)
                    .background(DuckTheme.page.opacity(0.94))
            }
        }
    }
}
