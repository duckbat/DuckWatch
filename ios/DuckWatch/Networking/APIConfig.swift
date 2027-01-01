import Foundation

enum APIConfig {
    static let defaultBaseURL = "http://127.0.0.1:5173"
    static let overrideKey = "duckwatch.apiBaseURL"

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
