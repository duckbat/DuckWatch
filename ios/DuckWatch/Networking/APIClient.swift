import Foundation

enum APIClientError: LocalizedError {
    case badURL
    case http(Int, String)
    case decoding
    case unreachable

    var errorDescription: String? {
        switch self {
        case .badURL: return "The API address is not valid."
        case .http(_, let message): return message
        case .decoding: return "DuckWatch sent a response the app could not read."
        case .unreachable: return "Could not reach DuckWatch. Check the API address and that the site is running."
        }
    }
}

struct APIClient {
    var baseURL: URL = APIConfig.baseURL

    func popular(limit: Int, currency: String, regions: [String]) async throws -> [WatchModel] {
        let response: PopularResponse = try await get("/api/catalog", query: scope(currency: currency, regions: regions, extra: [
            "popular": "1",
            "limit": String(limit),
        ]))
        return response.items
    }

    func search(
        q: String = "",
        brand: String = "",
        family: String = "",
        dial: String = "",
        material: String = "",
        min: Double? = nil,
        max: Double? = nil,
        page: Int = 1,
        limit: Int = 24,
        currency: String,
        regions: [String]
    ) async throws -> CatalogSearchResponse {
        var extra = [
            "q": q,
            "brand": brand,
            "family": family,
            "dial": dial,
            "material": material,
            "page": String(page),
            "limit": String(Swift.min(limit, 24)),
        ]
        if let min { extra["min"] = String(Int(min)) }
        if let max { extra["max"] = String(Int(max)) }
        return try await get("/api/catalog", query: scope(currency: currency, regions: regions, extra: extra))
    }

    func models(ids: [String], currency: String, regions: [String]) async throws -> [WatchModel] {
        guard !ids.isEmpty else { return [] }
        let chunks = stride(from: 0, to: ids.count, by: 200).map { Array(ids[$0..<Swift.min($0 + 200, ids.count)]) }
        var items: [WatchModel] = []
        for chunk in chunks {
            let response: CatalogItemsResponse = try await get("/api/catalog", query: scope(currency: currency, regions: regions, extra: [
                "ids": chunk.joined(separator: ","),
            ]))
            items.append(contentsOf: response.items)
        }
        return items
    }

    func variants(id: String, currency: String, regions: [String]) async throws -> [WatchModel] {
        let response: CatalogItemsResponse = try await get("/api/catalog", query: scope(currency: currency, regions: regions, extra: [
            "variants": id,
        ]))
        return response.items
    }

    func brands() async throws -> [BrandFacet] {
        let response: BrandsResponse = try await get("/api/catalog", query: ["facets": "brands"])
        return response.brands
    }

    func modelLines(brand: String) async throws -> [ModelLine] {
        let response: ModelLinesResponse = try await get("/api/catalog", query: ["facets": "models", "brand": brand])
        return response.models
    }

    func live(modelId: String) async throws -> LiveMarket {
        try await get("/api/market/live", query: ["modelId": modelId])
    }

    func similar(modelId: String) async throws -> [LiveListing] {
        let response: SimilarListingsResponse = try await get("/api/market/live", query: ["modelId": modelId, "similar": "1"])
        return response.listings
    }

    func history(modelId: String) async throws -> HistoryResponse {
        try await get("/api/market/history", query: ["modelId": modelId])
    }

    func fx() async throws -> FXRates {
        try await get("/api/fx", query: [:])
    }

    func photoURL(for source: String?) -> URL? {
        guard let source, !source.isEmpty else { return nil }
        var components = URLComponents(url: baseURL, resolvingAgainstBaseURL: false)
        components?.path = "/api/photo"
        components?.queryItems = [URLQueryItem(name: "url", value: source)]
        return components?.url
    }

    func modelFileURL(_ path: String) -> URL {
        var components = URLComponents(url: baseURL, resolvingAgainstBaseURL: false)
        components?.path = path.hasPrefix("/") ? path : "/\(path)"
        return components?.url ?? baseURL
    }

    private func scope(currency: String, regions: [String], extra: [String: String]) -> [String: String] {
        var query = extra
        query["currency"] = currency
        if !regions.isEmpty {
            query["regions"] = regions.sorted().joined(separator: ",")
        }
        return query
    }

    private func get<T: Decodable>(_ path: String, query: [String: String]) async throws -> T {
        var components = URLComponents(url: baseURL, resolvingAgainstBaseURL: false)
        components?.path = path
        components?.queryItems = query
            .filter { !$0.value.isEmpty }
            .map { URLQueryItem(name: $0.key, value: $0.value) }
        guard let url = components?.url else { throw APIClientError.badURL }
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await URLSession.shared.data(from: url)
        } catch {
            throw APIClientError.unreachable
        }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if !(200...299).contains(status) {
            let message = (try? JSONDecoder().decode(APIErrorBody.self, from: data))?.error
                ?? HTTPURLResponse.localizedString(forStatusCode: status)
            throw APIClientError.http(status, message)
        }
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw APIClientError.decoding
        }
    }
}
