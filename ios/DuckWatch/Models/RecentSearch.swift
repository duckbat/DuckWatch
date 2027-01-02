import Foundation

/// A search kept on the device: its words, its filters, or both.
struct RecentSearch: Codable, Identifiable {
    var id = UUID()
    var text: String
    var filters = SearchFilterState()
    /// The currency the price range was typed in.
    var currency: String

    private enum CodingKeys: CodingKey {
        case text, filters, currency
    }

    var isEmpty: Bool { text.isEmpty && !filters.isActive }

    func matches(_ other: RecentSearch) -> Bool {
        text.caseInsensitiveCompare(other.text) == .orderedSame
            && filters.matches(other.filters)
            && (!filters.hasRange || currency == other.currency)
    }

    func filters(in currency: String, fx: FXRates?) -> SearchFilterState {
        filters.converted(from: self.currency, to: currency, fx: fx)
    }

    /// Amounts in the chosen currency, or as they were typed while there are no rates.
    func filterLabels(in currency: String, fx: FXRates?) -> [String] {
        let converted = filters(in: currency, fx: fx)
        return converted.hasRange == filters.hasRange
            ? converted.labels(currency: currency)
            : filters.labels(currency: self.currency)
    }
}
