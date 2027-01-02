import Foundation

enum PriceMath {
    static func convert(_ price: Double, from: String, to: String, fx: FXRates?) -> Double? {
        if from == to { return price }
        guard let rates = fx?.rates, let a = rates[from], let b = rates[to], a != 0 else { return nil }
        return (price / a) * b
    }

    /// Three significant digits, so a converted amount still looks like one somebody typed.
    static func roundedAmount(_ value: Double) -> Double {
        guard value >= 1000 else { return value.rounded() }
        let step = pow(10, floor(log10(value)) - 2)
        return (value / step).rounded() * step
    }

    static func median(_ values: [Double]) -> Double? {
        guard !values.isEmpty else { return nil }
        let sorted = values.sorted()
        let mid = sorted.count / 2
        return sorted.count.isMultiple(of: 2) ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
    }

    static func withoutOutliers(_ values: [Double]) -> [Double] {
        guard values.count >= 5, let mid = median(values) else { return values }
        let deviations = values.map { abs($0 - mid) }
        let mad = max(median(deviations) ?? 0, mid * 0.05)
        return values.filter { price in
            abs(price - mid) / (1.4826 * mad) <= 4 && price >= mid * 0.4 && price <= mid * 2.5
        }
    }

    static func prices(
        live: LiveMarket?,
        currency: String,
        regions: [String],
        fx: FXRates?
    ) -> WatchPrices {
        let listings = convert(live?.listings ?? [], currency: currency, fx: fx)
            .filter { $0.match != "similar" && RegionCatalog.contains(country: $0.country, regions: regions) }
        let pool = withoutOutliers(listings.map(\.price))
        let kept = listings.filter { pool.contains($0.price) }
        let asking = kept.filter { $0.status == "asking" && $0.archived != true }
        let lowestSource = asking.isEmpty ? kept : asking

        let offers = convert(live?.retailOffers ?? [], currency: currency, fx: fx)
            .filter { $0.archived != true && RegionCatalog.contains(country: $0.country, regions: regions) }
        let offerPrices = offers.map(\.price)

        return WatchPrices(
            marketMedian: median(kept.map(\.price)),
            marketLowest: lowestSource.map(\.price).min(),
            marketCount: kept.count,
            storeMedian: median(offerPrices),
            storeLowest: offerPrices.min(),
            listings: listings.sorted { $0.price < $1.price },
            offers: offers.sorted { $0.price < $1.price }
        )
    }

    private static func convert(_ listings: [LiveListing], currency: String, fx: FXRates?) -> [LiveListing] {
        listings.compactMap { listing in
            if listing.currency == currency { return listing }
            guard let converted = convert(listing.price, from: listing.currency, to: currency, fx: fx) else { return nil }
            var copy = listing
            copy.originalPrice = listing.price
            copy.originalCurrency = listing.currency
            copy.price = converted.rounded()
            copy.currency = currency
            return copy
        }
    }
}
