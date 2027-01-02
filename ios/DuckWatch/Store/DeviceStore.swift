import Foundation

enum DeviceStore {
    private static let favoritesKey = "duckwatch.favorites"
    private static let recentKey = "duckwatch.recent"
    private static let searchesKey = "duckwatch.recentSearches"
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

    static var recentSearches: [String] {
        get { UserDefaults.standard.stringArray(forKey: searchesKey) ?? [] }
        set { UserDefaults.standard.set(Array(newValue.prefix(5)), forKey: searchesKey) }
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
