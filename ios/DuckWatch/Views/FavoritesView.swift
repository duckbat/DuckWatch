import SwiftUI

struct FavoritesView: View {
    @Environment(AppModel.self) private var app
    @State private var watches: [WatchModel] = []
    @State private var error: String?
    @State private var loading = false

    var body: some View {
        GeometryReader { geo in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    DuckPageTitle(title: "Favourites")
                    favoritesBody(minHeight: max(280, geo.size.height - 160))
                }
            }
        }
        .duckPageScreen()
        .ignoresSafeArea(edges: .top)
        .navigationTitle("Favourites")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .navigationBar)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Favourites")
        .task(id: "\(app.favoriteIDs.joined())-\(app.currency)-\(app.regions.joined())") {
            await load()
        }
    }

    @ViewBuilder
    private func favoritesBody(minHeight: CGFloat) -> some View {
        if app.favoriteIDs.isEmpty {
            DuckStatusView(kind: .love, title: "No favourites yet", detail: "Save a watch from its card or page. Favourites stay on this iPhone.")
                .frame(maxWidth: .infinity, minHeight: minHeight)
        } else if loading && watches.isEmpty {
            ProgressView("Loading favourites…")
                .frame(maxWidth: .infinity, minHeight: minHeight)
        } else if let error, watches.isEmpty {
            DuckStatusView(kind: .offline, title: "Could not load favourites", detail: error)
                .frame(maxWidth: .infinity, minHeight: minHeight)
        } else {
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 22) {
                ForEach(Array(watches.enumerated()), id: \.element.id) { index, model in
                    NavigationLink(value: model) {
                        WatchCardView(model: model, framed: true, frameIndex: index, compactLabel: true, labelGap: 8)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 10)
            .padding(.bottom, 16)
        }
    }

    @MainActor
    private func load() async {
        guard !app.favoriteIDs.isEmpty else {
            watches = []
            return
        }
        loading = true
        error = nil
        do {
            let fetched = try await app.client.models(ids: app.favoriteIDs, currency: app.currency, regions: app.regions)
            let byID = Dictionary(uniqueKeysWithValues: fetched.map { ($0.id, $0) })
            watches = app.favoriteIDs.compactMap { byID[$0] }
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }
}
