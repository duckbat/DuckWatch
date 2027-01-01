import SwiftUI
import UIKit

@main
struct DuckWatchApp: App {
    @State private var app = AppModel()

    init() {
        let page = UIColor(red: 253 / 255, green: 252 / 255, blue: 249 / 255, alpha: 1)
        UIWindow.appearance().backgroundColor = page
        UIScrollView.appearance().backgroundColor = page
        // A text field's editor is a scroll view, and would paint the page colour over the search glass.
        UIScrollView.appearance(whenContainedInInstancesOf: [UITextField.self]).backgroundColor = .clear
        UITableView.appearance().backgroundColor = page
        UICollectionView.appearance().backgroundColor = page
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
