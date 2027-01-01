import Foundation

enum ExhibitKind: String, Codable {
    case movement
    case tourbillon
}

struct Exhibit: Identifiable, Hashable {
    var id: String
    var kind: ExhibitKind
    var name: String
    var about: String
    var model: String
    var high: Double
    var turned: Double
    var wide: Double
    var middle: Double
}

enum MuseumCatalog {
    static let exhibits: [Exhibit] = [
        Exhibit(id: "silver-tourbillon", kind: .tourbillon, name: "Silver triple-axis tourbillon", about: "Three cages, turning about three axes.", model: "/tourbillon-silver.bin", high: 0.66, turned: -0.32, wide: 18.2, middle: -0.9),
        Exhibit(id: "gold-tourbillon", kind: .tourbillon, name: "Gold one-minute tourbillon", about: "One cage that shows the seconds.", model: "/tourbillon-gold.bin", high: 0.98, turned: -0.3, wide: 15.6, middle: 0),
        Exhibit(id: "blue-tourbillon", kind: .tourbillon, name: "Blue triple-axis tourbillon", about: "A domed balance inside three blue cages.", model: "/tourbillon-blue.bin", high: 0.66, turned: -0.32, wide: 21.4, middle: 0),
        Exhibit(id: "calibre-3235", kind: .movement, name: "Calibre 3235", about: "Automatic, with date. 97 parts.", model: "/movement-3235.bin", high: 1.2, turned: -0.2, wide: 35, middle: -3.2),
        Exhibit(id: "calibre-4130", kind: .movement, name: "Calibre 4130", about: "Chronograph with column wheel. 100 parts.", model: "/movement-4130.bin", high: 1.2, turned: -0.2, wide: 37, middle: -3.2),
        Exhibit(id: "calibre-7135", kind: .movement, name: "Calibre 7135", about: "Ten beats a second, with date. 91 parts.", model: "/movement-7135.bin", high: 1.2, turned: -0.2, wide: 37, middle: -3.2),
        Exhibit(id: "calibre-8900", kind: .movement, name: "Calibre 8900", about: "Co-axial escapement, two barrels. 91 parts.", model: "/movement-8900.bin", high: 1.2, turned: -0.2, wide: 37, middle: -3.2),
    ]

    static func exhibit(id: String) -> Exhibit? {
        exhibits.first { $0.id == id }
    }
}
