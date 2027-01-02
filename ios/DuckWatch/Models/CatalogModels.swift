import Foundation

struct MarketQuote: Codable, Hashable {
    var price: Double
    var currency: String
    var count: Int
}

struct WatchModel: Codable, Hashable, Identifiable {
    var id: String
    var brand: String
    var name: String
    var reference: String
    var color: String?
    var size: String?
    var imageUrl: String?
    var imageSource: String?
    var family: String?
    var sourceUrl: String?
    var nickname: String?
    var priced: Int?
    var variants: Int?
    var market: MarketQuote?
    var label: String?
    var dial: String?

    var displayName: String {
        if let size, !name.localizedCaseInsensitiveContains(size) {
            return "\(name), \(size)"
        }
        return name
    }
}

struct CatalogSearchResponse: Codable {
    var items: [WatchModel]
    var total: Int?
    var filters: SearchFilters?
    var facets: SearchFacets?
    var page: Int?
    var pages: Int?
    var pageSize: Int?
}

struct SearchFilters: Codable, Hashable {
    var dials: [String]
    var materials: [String]
}

struct FacetOption: Codable, Hashable, Identifiable {
    var value: String
    /// Results with this choice next to the other filters. Nil from a server without counts.
    var count: Int?
    var id: String { value }
}

struct PriceFacet: Codable, Hashable {
    var count: Int
    var min: Double?
    var max: Double?
}

/// The values each filter can still take.
struct SearchFacets: Codable, Hashable {
    var brands: [FacetOption] = []
    var families: [FacetOption] = []
    var sizes: [FacetOption] = []
    var dials: [FacetOption] = []
    var materials: [FacetOption] = []
    var prices: PriceFacet?

    /// A server without counts also takes only one value per filter.
    var allowsSeveral: Bool { prices != nil }
}

extension CatalogSearchResponse {
    var availableFacets: SearchFacets {
        facets ?? SearchFacets(
            dials: (filters?.dials ?? []).map { FacetOption(value: $0) },
            materials: (filters?.materials ?? []).map { FacetOption(value: $0) }
        )
    }
}

struct PopularResponse: Codable {
    var items: [WatchModel]
    var hasMore: Bool?
}

struct CatalogItemsResponse: Codable {
    var items: [WatchModel]
}

struct BrandFacet: Codable, Hashable, Identifiable {
    var brand: String
    var count: Int
    var id: String { brand }
}

struct BrandsResponse: Codable {
    var brands: [BrandFacet]
}

struct ModelLine: Codable, Hashable, Identifiable {
    var family: String
    var count: Int
    var model: WatchModel
    var id: String { family }
}

struct ModelLinesResponse: Codable {
    var models: [ModelLine]
}

struct APIErrorBody: Codable {
    var error: String?
}
