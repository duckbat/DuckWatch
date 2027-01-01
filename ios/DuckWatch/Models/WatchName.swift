import Foundation

enum WatchName {
    private static let material = try! NSRegularExpression(
        pattern: #"\s(?:-\s+)?(?:stainless steel|oystersteel|steel|(?:yellow|white|rose|pink|red|king|sedna|moonshine|canopus|everose)\s+gold|everose|rolesor|platinum|titanium|ceramic|bronze|carbon)\b"#,
        options: .caseInsensitive
    )

    /// Catalog names list everything in one line. Splits the model from what it is made of.
    static func split(_ model: WatchModel) -> (title: String, detail: String) {
        let brand = model.brand
        var full = model.name
        if full.lowercased().hasPrefix(brand.lowercased() + " ") {
            full = String(full.dropFirst(brand.count + 1))
        }
        let pieces = full.components(separatedBy: "/")
        let head = pieces.first?.trimmingCharacters(in: .whitespaces) ?? full
        let rest = pieces.dropFirst().map { $0.trimmingCharacters(in: .whitespaces) }
        let range = NSRange(head.startIndex..., in: head)
        let match = material.firstMatch(in: head, range: range)
        let at = match.flatMap { Range($0.range, in: head) }?.lowerBound
        let title = (at.map { String(head[..<$0]) } ?? head).trimmingCharacters(in: .whitespaces)
        var detailParts: [String] = []
        if let at {
            detailParts.append(contentsOf: String(head[at...]).components(separatedBy: " - ").map { $0.trimmingCharacters(in: .whitespaces) })
        }
        detailParts.append(contentsOf: rest)
        let detail = detailParts
            .map { $0.replacingOccurrences(of: "stainless steel", with: "Steel", options: .caseInsensitive) }
            .filter { !$0.isEmpty }
            .joined(separator: " · ")
        return title.isEmpty ? (model.name, "") : (title, detail)
    }
}
