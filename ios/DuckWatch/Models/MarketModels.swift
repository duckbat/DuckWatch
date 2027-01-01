import Foundation

struct LiveListing: Codable, Hashable, Identifiable {
    var modelId: String?
    var sourceId: String
    var country: String
    var currency: String
    var price: Double
    var status: String
    var observedAt: String
    var condition: String?
    var sellerType: String?
    var contents: String?
    var url: String
    var title: String
    var collectedAt: String?
    var match: String
    var matchDetails: String?
    var image: String?
    var listedAt: String?
    var archived: Bool?
    var firstSeenAt: String?
    var lastSeenAt: String?
    var originalPrice: Double?
    var originalCurrency: String?
    var priceChanges: [PriceChange]?

    var id: String { url }
}

struct PriceChange: Codable, Hashable {
    var date: String
    var price: Double
}

struct SourceStatus: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var status: String
    var count: Int
    var message: String?
    var searchUrl: String?
}

struct LiveMarket: Codable {
    var modelId: String
    var fetchedAt: String
    var listings: [LiveListing]
    var retailOffers: [LiveListing]?
    var sources: [SourceStatus]
    var refreshing: Bool?
    var otherSimilar: Int?
    var note: String?
}

struct SimilarListingsResponse: Codable {
    var listings: [LiveListing]
}

struct HistoryDay: Codable, Hashable, Identifiable {
    var day: String
    var priceEur: Double?
    var price90dEur: Double?
    var lowEur: Double?
    var highEur: Double?
    var count: Int?
    var sold: Int?
    var priced: Int?
    var id: String { day }
}

struct HistoryResponse: Codable {
    var modelId: String
    var currency: String
    var days: [HistoryDay]
}

struct FXRates: Codable {
    var date: String
    var rates: [String: Double]
    var source: String?
}

struct WatchPrices {
    var marketMedian: Double?
    var marketLowest: Double?
    var marketCount: Int
    var storeMedian: Double?
    var storeLowest: Double?
    var listings: [LiveListing]
    var offers: [LiveListing]
}
