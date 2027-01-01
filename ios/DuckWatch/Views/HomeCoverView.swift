import SwiftUI

struct HomeCoverView: View {
    var body: some View {
        ZStack(alignment: .top) {
            painting
                .offset(y: -268)

            painting
                .mask(
                    LinearGradient(
                        stops: [
                            .init(color: .black, location: 0.28),
                            .init(color: .black.opacity(0.72), location: 0.55),
                            .init(color: .black.opacity(0.26), location: 0.78),
                            .init(color: .clear, location: 1),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )

            VStack(spacing: 18) {
                Image("Logo")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 46, height: 46)
                    .accessibilityLabel("DuckWatch")
                    .padding(.top, 58)

                NavigationLink {
                    SearchView()
                        .navigationDestination(for: WatchModel.self) { WatchDetailView(model: $0) }
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "magnifyingglass")
                            .font(.system(size: 16, weight: .light))
                        Text("Search by brand, model or reference")
                            .font(DuckTheme.sans(16, weight: .light))
                            .lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .foregroundStyle(DuckTheme.ink2)
                    .padding(.horizontal, 20)
                    .frame(maxWidth: .infinity)
                    .frame(height: 48)
                    .background(.white.opacity(0.45), in: Capsule())
                    .overlay(Capsule().stroke(.white.opacity(0.7), lineWidth: 1))
                    .shadow(color: DuckTheme.ink.opacity(0.28), radius: 14, y: 10)
                    .background(.ultraThinMaterial, in: Capsule())
                }
                .buttonStyle(.plain)
                .padding(.horizontal, 16)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: 268)
    }

    private var painting: some View {
        Color.clear
            .frame(maxWidth: .infinity)
            .frame(height: 268)
            .overlay {
                Image("Painting")
                    .resizable()
                    .scaledToFill()
            }
            .clipped()
    }
}
