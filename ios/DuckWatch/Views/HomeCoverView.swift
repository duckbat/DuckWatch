import SwiftUI

struct HomeCoverView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.duckSafeAreaTop) private var safeAreaTop
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var coverHeight: CGFloat {
        max(168, DuckChrome.brandTop(safeAreaTop: safeAreaTop) + DuckChrome.logoSize + 70)
    }

    var body: some View {
        ZStack(alignment: .top) {
            painting
                .offset(y: -coverHeight)

            painting
                .mask(
                    LinearGradient(
                        stops: [
                            .init(color: .black, location: 0.22),
                            .init(color: .black.opacity(0.78), location: 0.52),
                            .init(color: .black.opacity(0.28), location: 0.78),
                            .init(color: .clear, location: 1),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
        }
        .frame(maxWidth: .infinity)
        .frame(height: coverHeight)
        .overlay(alignment: .topLeading) {
            DuckLogoMark()
                .modifier(DuckSearchMarkFade(presented: app.searchPresented, reduceMotion: reduceMotion))
                .accessibilityHidden(app.searchPresented)
                .padding(.leading, DuckChrome.brandLeading)
                .padding(.top, DuckChrome.brandTop(safeAreaTop: safeAreaTop))
        }
    }

    private var painting: some View {
        Color.clear
            .frame(maxWidth: .infinity)
            .frame(height: coverHeight)
            .overlay {
                Image("Painting")
                    .resizable()
                    .scaledToFill()
            }
            .clipped()
    }
}
