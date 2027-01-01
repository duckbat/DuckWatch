import SwiftUI

struct HomeCoverView: View {
    var body: some View {
        ZStack(alignment: .top) {
            painting
                .offset(y: -168)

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
        .frame(height: 168)
        .overlay(alignment: .topLeading) {
            DuckLogoMark()
                .padding(.leading, DuckChrome.brandLeading)
                .padding(.top, DuckChrome.brandTop)
        }
    }

    private var painting: some View {
        Color.clear
            .frame(maxWidth: .infinity)
            .frame(height: 168)
            .overlay {
                Image("Painting")
                    .resizable()
                    .scaledToFill()
            }
            .clipped()
    }
}
