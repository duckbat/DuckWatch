import Foundation
import Observation

@Observable
final class AppModel {
    var currency: String = DeviceStore.currency
    var regions: [String] = DeviceStore.regions
    var favoriteIDs: [String] = DeviceStore.favoriteIDs
    var favoritesStacked: Bool = DeviceStore.favoritesStacked
    var recentIDs: [String] = DeviceStore.recentIDs
    var recentSearches: [RecentSearch] = DeviceStore.recentSearches
    var fx: FXRates?
    var brands: [BrandFacet] = []
    var apiBaseURL: String = APIConfig.baseURL.absoluteString
    var homePopular: [WatchModel] = []
    var homeRecent: [WatchModel] = []
    var homeMore: [WatchModel] = []
    var homeMorePage = 1
    var homeMorePages = 1
    var homeScope = ""
    var homeRecentKey = ""
    var selectedTab: AppTab = .home
    var searchQuery = ""
    var searchPresented = false
    /// The words of a search that waits under a page open on Search while another tab is in front.
    /// Home uses the same field, so the words cannot stay in `searchQuery`.
    var parkedSearch: String?
    /// Set while Home hands the open field to Search, so returning later still closes it.
    var handingSearchToTab = false
    /// Set while a finger pulls search open, because the rest of that drag would dismiss the new keyboard.
    var pullingSearchOpen = false
    var searchSubmitCount = 0

    var client: APIClient { APIClient(baseURL: APIConfig.baseURL) }

    var favoriteCount: Int { favoriteIDs.count }

    func closeSearchChrome() {
        searchQuery = ""
        searchPresented = false
    }

    func parkSearch() {
        if hasSearchText { parkedSearch = searchQuery }
        closeSearchChrome()
    }

    func restoreParkedSearch() {
        guard let parkedSearch else { return }
        searchQuery = parkedSearch
        searchPresented = true
        self.parkedSearch = nil
    }

    var hasSearchText: Bool {
        !searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    func isFavorite(_ id: String) -> Bool { favoriteIDs.contains(id) }

    func toggleFavorite(_ id: String) {
        if let index = favoriteIDs.firstIndex(of: id) {
            favoriteIDs.remove(at: index)
        } else {
            favoriteIDs.insert(id, at: 0)
        }
        DeviceStore.favoriteIDs = favoriteIDs
    }

    func setFavoritesStacked(_ value: Bool) {
        favoritesStacked = value
        DeviceStore.favoritesStacked = value
    }

    func rememberWatch(_ id: String) {
        recentIDs.removeAll { $0 == id }
        recentIDs.insert(id, at: 0)
        recentIDs = Array(recentIDs.prefix(12))
        DeviceStore.recentIDs = recentIDs
    }

    /// Puts a search at the top, in place of an equal one and of the entry with the same id.
    func rememberSearch(_ search: RecentSearch) {
        guard !search.isEmpty else { return }
        recentSearches.removeAll { $0.id == search.id || $0.matches(search) }
        recentSearches.insert(search, at: 0)
        recentSearches = Array(recentSearches.prefix(5))
        DeviceStore.recentSearches = recentSearches
    }

    func removeRecentSearch(_ id: RecentSearch.ID) {
        recentSearches.removeAll { $0.id == id }
        DeviceStore.recentSearches = recentSearches
    }

    func clearRecentSearches() {
        recentSearches = []
        DeviceStore.recentSearches = []
    }

    func setCurrency(_ value: String) {
        currency = value
        DeviceStore.currency = value
    }

    func toggleRegion(_ id: String) {
        if let index = regions.firstIndex(of: id) {
            regions.remove(at: index)
        } else {
            regions.append(id)
        }
        DeviceStore.regions = regions
    }

    func clearRegions() {
        regions = []
        DeviceStore.regions = []
    }

    func applyAPIOverride(_ value: String) {
        APIConfig.setOverride(value)
        apiBaseURL = APIConfig.baseURL.absoluteString
    }

    @MainActor
    func loadLaunchData() async {
        async let rates = try? client.fx()
        async let brandList = try? client.brands()
        fx = await rates
        brands = await brandList ?? []
    }
}
