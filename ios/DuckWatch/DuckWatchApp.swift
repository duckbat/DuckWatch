import SwiftUI
import UIKit

@main
struct DuckWatchApp: App {
    @State private var app = AppModel()

    init() {
        let page = UIColor(red: 253 / 255, green: 252 / 255, blue: 249 / 255, alpha: 1)
        UIWindow.appearance().backgroundColor = page
        UIScrollView.appearance().backgroundColor = page
        UITableView.appearance().backgroundColor = page
        UICollectionView.appearance().backgroundColor = page
        UIView.appearance().overrideUserInterfaceStyle = .light
    }

    var body: some Scene {
        WindowGroup {
            RootTabView()
                .environment(app)
                .font(DuckTheme.sans(14))
                .tint(DuckTheme.accentText)
                .preferredColorScheme(.light)
                .background(DuckTheme.page.ignoresSafeArea())
        }
    }
}
