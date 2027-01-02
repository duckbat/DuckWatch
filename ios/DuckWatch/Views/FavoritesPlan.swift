import SwiftUI

/// Where every framed favourite lies, in the grid or in piles. The sizes of the piles are the website's.
struct FavoritesPlan {
    struct Arrangement: Equatable {
        var stacked: Bool
        /// The brand whose pile is slid out.
        var open: String?
    }

    struct Place: Equatable {
        var x: CGFloat
        var y: CGFloat
        var tilt: Double = 0
        /// Order within a pile. The grid keeps it while the cards fly.
        var z: Double
        /// Only the label of the card in front can be read.
        var behind = false
        /// Alone in its pile or in the grid, so a tap opens the watch.
        var single = true
        /// Reading order, and the order in which the cards leave.
        var order: Int
        var depth: Int
    }

    struct Pile: Identifiable {
        var brand: String
        var watches: [WatchModel]
        var headerY: CGFloat
        var cardY: CGFloat
        var cardHeight: CGFloat
        /// From one card to the next when the pile is slid out.
        var step: CGFloat
        var id: String { brand }

        var overlaps: Bool
        func spread(cardWidth: CGFloat) -> CGFloat { CGFloat(watches.count - 1) * step + cardWidth }
        func heap(cardWidth: CGFloat) -> CGFloat {
            cardWidth * (1 + 0.09 * CGFloat(min(watches.count, FavoritesPlan.tilts.count) - 1))
        }
    }

    static let columnGap: CGFloat = 8
    static let rowGap: CGFloat = 22
    static let headerHeight: CGFloat = 28
    /// How the pictures lie in the pile, from the top one down.
    static let tilts = [0, 2.4, -1.8, 3.2, -2.8, 1.5]
    /// The part of a watch that still shows when many share the row. Past that the row scrolls.
    private static let minShown: CGFloat = 44
    private static let firstBrand = "Rolex"

    private(set) var places: [String: Place] = [:]
    private(set) var piles: [Pile] = []
    private(set) var height: CGFloat = 0
    let cardWidth: CGFloat

    /// A single row looks the same in piles.
    static func canStack(_ count: Int) -> Bool { count > 2 }

    static func cardWidth(row: CGFloat, scale: CGFloat) -> CGFloat {
        ((row - columnGap) / 2 * scale).rounded(.down) / scale
    }

    init(
        watches: [WatchModel],
        row: CGFloat,
        scale: CGFloat,
        arrangement: Arrangement,
        front: String?,
        heights: [String: CGFloat]
    ) {
        cardWidth = Self.cardWidth(row: row, scale: scale)
        let guess = heights.values.max() ?? cardWidth * 364 / 300 + 78
        let heightOf = { (watch: WatchModel) in heights[watch.id] ?? guess }
        let pixel = { (value: CGFloat) in (value * scale).rounded() / scale }
        let groups = Self.byBrand(watches)

        if arrangement.stacked {
            var y: CGFloat = 0
            var order = 0
            for (brand, group) in groups {
                let last = group.count - 1
                let step = last > 0
                    ? min(cardWidth + Self.columnGap, max(Self.minShown, (row - cardWidth) / CGFloat(last)))
                    : 0
                let pile = Pile(
                    brand: brand,
                    watches: group,
                    headerY: y,
                    cardY: y + Self.headerHeight + 20,
                    cardHeight: group.map(heightOf).max() ?? guess,
                    step: step,
                    overlaps: step < cardWidth
                )
                let isOpen = arrangement.open == brand
                let top = isOpen ? group.firstIndex { $0.id == front } ?? 0 : 0
                for (index, watch) in group.enumerated() {
                    let depth = min(index, Self.tilts.count - 1)
                    places[watch.id] = Place(
                        x: isOpen ? pixel(CGFloat(index) * step) : CGFloat(depth) * cardWidth * 0.09,
                        y: pile.cardY + (isOpen ? 0 : CGFloat(depth) * 1.5),
                        tilt: isOpen ? 0 : Self.tilts[depth],
                        z: Double(group.count - abs(index - top)),
                        behind: isOpen ? pile.overlaps && index != top : index > 0,
                        single: last == 0,
                        order: order,
                        depth: index
                    )
                    order += 1
                }
                piles.append(pile)
                y = pile.cardY + pile.cardHeight + 36
            }
            height = y
        } else {
            var z: [String: Double] = [:]
            for (_, group) in groups {
                for (index, watch) in group.enumerated() { z[watch.id] = Double(group.count - index) }
            }
            var y: CGFloat = 0
            for start in stride(from: 0, to: watches.count, by: 2) {
                let pair = watches[start..<min(start + 2, watches.count)]
                let rowHeight = pair.map(heightOf).max() ?? guess
                for (column, watch) in pair.enumerated() {
                    places[watch.id] = Place(
                        x: column == 0 ? 0 : pixel(cardWidth + Self.columnGap),
                        y: pixel(y + (rowHeight - heightOf(watch)) / 2),
                        z: z[watch.id] ?? 0,
                        order: start + column,
                        depth: 0
                    )
                }
                y += rowHeight + Self.rowGap
            }
            height = max(0, y - Self.rowGap)
        }
    }

    /// The brand with the newest favourite comes first, after Rolex.
    private static func byBrand(_ watches: [WatchModel]) -> [(String, [WatchModel])] {
        var brands = [firstBrand]
        for watch in watches where !brands.contains(watch.brand) { brands.append(watch.brand) }
        return brands.compactMap { brand in
            let group = watches.filter { $0.brand == brand }
            return group.isEmpty ? nil : (brand, group)
        }
    }
}
