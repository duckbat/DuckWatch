import SwiftUI

struct WatchCardView: View {
    @Environment(AppModel.self) private var app
    var model: WatchModel
    var compact: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ZStack(alignment: .topTrailing) {
                WatchPhotoView(model: model, height: compact ? 120 : 168)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                Button {
                    app.toggleFavorite(model.id)
                } label: {
                    Image(systemName: app.isFavorite(model.id) ? "heart.fill" : "heart")
                        .foregroundStyle(app.isFavorite(model.id) ? DuckTheme.ink : DuckTheme.ink2)
                        .padding(8)
                        .duckGlass(cornerRadius: 16)
                }
                .buttonStyle(.plain)
                .padding(8)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(model.brand)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(DuckTheme.ink)
                Text(model.displayName)
                    .font(.subheadline)
                    .foregroundStyle(DuckTheme.ink)
                    .lineLimit(2)
                Text("Ref. \(model.reference)")
                    .font(.caption)
                    .foregroundStyle(DuckTheme.muted)
                if let market = model.market {
                    Text("\(money(market.price, currency: market.currency)) · \(market.count) prices")
                        .font(.caption.weight(.medium))
                        .foregroundStyle(DuckTheme.ink2)
                } else {
                    Text("See market price")
                        .font(.caption)
                        .foregroundStyle(DuckTheme.muted)
                }
            }
            .padding(.horizontal, 4)
        }
    }
}

struct WatchRowLink: View {
    var model: WatchModel

    var body: some View {
        NavigationLink(value: model) {
            HStack(spacing: 12) {
                WatchPhotoView(model: model, height: 64)
                    .frame(width: 64)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text(model.brand).font(.subheadline.weight(.semibold))
                    Text(model.displayName).font(.subheadline).foregroundStyle(DuckTheme.ink2)
                    Text("Ref. \(model.reference)").font(.caption).foregroundStyle(DuckTheme.muted)
                }
                Spacer()
                if let market = model.market {
                    Text(money(market.price, currency: market.currency))
                        .font(.subheadline.weight(.medium))
                }
            }
        }
    }
}
