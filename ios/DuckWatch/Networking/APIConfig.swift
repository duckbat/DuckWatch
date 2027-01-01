import Foundation

enum APIConfig {
    static let localDefaultBaseURL = "http://127.0.0.1:5173"
    static let overrideKey = "duckwatch.apiBaseURL"

    /// Phone builds can bake in the Mac address. A saved Settings address still wins.
    static var defaultBaseURL: String {
        let raw = Bundle.main.object(forInfoDictionaryKey: "DuckWatchAPIBaseURL") as? String
        let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if trimmed.isEmpty || trimmed.hasPrefix("$(") { return localDefaultBaseURL }
        return trimmed
    }

    static var baseURL: URL {
        let raw = UserDefaults.standard.string(forKey: overrideKey)?.trimmingCharacters(in: .whitespacesAndNewlines)
        let value = (raw?.isEmpty == false ? raw! : defaultBaseURL).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        return URL(string: value) ?? URL(string: defaultBaseURL)!
    }

    static func setOverride(_ value: String?) {
        let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if trimmed.isEmpty {
            UserDefaults.standard.removeObject(forKey: overrideKey)
        } else {
            UserDefaults.standard.set(trimmed, forKey: overrideKey)
        }
    }
}
