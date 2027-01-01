import Foundation

enum RegionCatalog {
    static let choices: [(id: String, name: String)] = [
        ("EU", "Europe"),
        ("Nordic", "Nordic"),
        ("GB", "UK"),
        ("US", "US"),
        ("Asia", "Asia"),
        ("JP", "Japan"),
        ("HK", "Hong Kong"),
        ("Latin", "Latin America"),
    ]

    static func flag(for chosen: [String]) -> String {
        if chosen.isEmpty { return "🌍" }
        if chosen.count > 1 { return "🌍" }
        switch chosen[0] {
        case "EU": return "🇪🇺"
        case "Nordic": return "🇫🇮🇸🇪🇳🇴🇩🇰🇮🇸"
        case "GB": return "🇬🇧"
        case "US": return "🇺🇸"
        case "Asia": return "🌏"
        case "JP": return "🇯🇵"
        case "HK": return "🇭🇰"
        case "Latin": return "🌎"
        default: return "🌍"
        }
    }

    static func names(_ chosen: [String]) -> String {
        let names = choices.filter { chosen.contains($0.id) }.map(\.name)
        if names.isEmpty { return "All world" }
        if names.count > 2 { return "\(names[0]) + \(names.count - 1) more" }
        return names.joined(separator: ", ")
    }

    static func contains(country: String, regions: [String]) -> Bool {
        regions.isEmpty || regions.contains { inRegion(country, $0) }
    }

    static func inRegion(_ country: String, _ region: String) -> Bool {
        if region == "Global" { return true }
        switch region {
        case "EU": return europe.contains(country)
        case "Nordic": return nordic.contains(country)
        case "Asia": return asia.contains(country)
        case "Latin": return latin.contains(country)
        default: return country == region
        }
    }

    private static let nordic: Set<String> = ["FI", "SE", "NO", "DK", "IS"]
    private static let europe: Set<String> = [
        "FI", "DE", "FR", "IT", "ES", "NL", "SE", "DK", "AT", "BE", "IE", "PT", "PL", "CZ",
        "EE", "LV", "LT", "LU", "MT", "CY", "GR", "HR", "SI", "SK", "HU", "RO", "BG", "NO", "IS",
    ]
    private static let latin: Set<String> = [
        "MX", "GT", "BZ", "HN", "SV", "NI", "CR", "PA", "CU", "DO", "PR", "HT",
        "CO", "VE", "EC", "PE", "BO", "BR", "PY", "UY", "AR", "CL",
    ]
    private static let asia: Set<String> = [
        "AF", "AM", "AZ", "BH", "BD", "BT", "BN", "KH", "CN", "CY", "GE", "HK", "IN", "ID",
        "IR", "IQ", "IL", "JP", "JO", "KZ", "KW", "KG", "LA", "LB", "MO", "MY", "MV", "MN",
        "MM", "NP", "KP", "OM", "PK", "PS", "PH", "QA", "SA", "SG", "KR", "LK", "SY", "TW",
        "TJ", "TH", "TL", "TR", "TM", "AE", "UZ", "VN", "YE",
    ]
}
