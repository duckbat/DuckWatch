import SwiftUI

@main
struct DuckWatchApp: App {
    @State private var app = AppModel()

    var body: some Scene {
        WindowGroup {
            RootTabView()
                .environment(app)
                .tint(DuckTheme.accentText)
        }
    }
}
