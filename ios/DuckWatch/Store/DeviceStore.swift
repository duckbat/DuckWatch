import Foundation

enum DeviceStore {
    private static let favoritesKey = "duckwatch.favorites"
    private static let recentKey = "duckwatch.recent"
    private static let searchesKey = "duckwatch.recentSearchesWithFilters"
    /// Builds before filters were kept saved only the words here.
    private static let oldSearchesKey = "duckwatch.recentSearches"
    private static let currencyKey = "duckwatch.currency"
    private static let regionsKey = "duckwatch.regions"
    private static let favoritesStackedKey = "duckwatch.favoritesStacked"

    static var favoriteIDs: [String] {
        get { UserDefaults.standard.stringArray(forKey: favoritesKey) ?? [] }
        set { UserDefaults.standard.set(newValue, forKey: favoritesKey) }
    }

    static var favoritesStacked: Bool {
        get { UserDefaults.standard.bool(forKey: favoritesStackedKey) }
        set { UserDefaults.standard.set(newValue, forKey: favoritesStackedKey) }
    }

    static var recentIDs: [String] {
        get { UserDefaults.standard.stringArray(forKey: recentKey) ?? [] }
        set { UserDefaults.standard.set(Array(newValue.prefix(12)), forKey: recentKey) }
    }

    static var recentSearches: [RecentSearch] {
        get {
            if let data = UserDefaults.standard.data(forKey: searchesKey) {
                return (try? JSONDecoder().decode([RecentSearch].self, from: data)) ?? []
            }
            return (UserDefaults.standard.stringArray(forKey: oldSearchesKey) ?? [])
                .map { RecentSearch(text: $0, currency: currency) }
        }
        set {
            guard let data = try? JSONEncoder().encode(Array(newValue.prefix(5))) else { return }
            UserDefaults.standard.set(data, forKey: searchesKey)
            UserDefaults.standard.removeObject(forKey: oldSearchesKey)
        }
    }

    static var currency: String {
        get { UserDefaults.standard.string(forKey: currencyKey) ?? "EUR" }
        set { UserDefaults.standard.set(newValue, forKey: currencyKey) }
    }

    static var regions: [String] {
        get { UserDefaults.standard.stringArray(forKey: regionsKey) ?? [] }
        set { UserDefaults.standard.set(newValue, forKey: regionsKey) }
    }
}
