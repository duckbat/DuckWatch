import SwiftUI
import UIKit

struct MuseumLabelView: View {
    var model: WatchModel
    var small: Bool = false
    var minHeight: CGFloat? = nil
    /// Cards show brand, title and reference. The watch page keeps the full label.
    var card: Bool = false

    var body: some View {
        let split = WatchName.split(model)
        let size = Double(model.size ?? "") ?? 0
        let title = split.title.replacingOccurrences(of: "-", with: "\u{2011}")
        VStack(alignment: .leading, spacing: 2) {
            Text(model.brand)
                .font(DuckTheme.sans(small ? 12 : 13.5, weight: .bold))
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(1)
            Text(titleLine(title: title, size: size))
                .font(DuckTheme.sans(small ? 12 : 13.5, weight: .bold))
                .italic()
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)
            if !card, !small, !split.detail.isEmpty {
                Text(split.detail.replacingOccurrences(of: " · ", with: ", "))
                    .font(DuckTheme.sans(12))
                    .foregroundStyle(DuckTheme.ink)
                    .lineLimit(1)
            }
            Text(card ? "Ref. \(model.reference)" : referenceLine)
                .font(DuckTheme.sans(11))
                .foregroundStyle(DuckTheme.ink2)
                .lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 4)
            if !card, let market = model.market {
                Text("\(money(market.price, currency: market.currency)) · \(market.count) \(market.count == 1 ? "price" : "prices")")
                    .font(DuckTheme.sans(11))
                    .foregroundStyle(DuckTheme.ink2)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
            }
        }
        .padding(.horizontal, small ? 8 : 10)
        .padding(.top, small ? 6 : 8)
        .padding(.bottom, small ? 8 : 10)
        .frame(maxWidth: .infinity, minHeight: minHeight, alignment: .topLeading)
        .duckPaper()
    }

    private func titleLine(title: String, size: Double) -> String {
        if size > 0 && !splitTitleContainsSize(title, size: size) {
            return "\(title), \(Int(size)) mm"
        }
        return title
    }

    private func splitTitleContainsSize(_ title: String, size: Double) -> Bool {
        title.contains(String(Int(size)))
    }

    private var referenceLine: String {
        if let nickname = model.nickname, !nickname.isEmpty {
            return "Ref. \(model.reference) · \(nickname)"
        }
        return "Ref. \(model.reference)"
    }
}

struct WatchCanvasView: View {
    var model: WatchModel
    var frame: ArtFrame? = nil
    var height: CGFloat
    var frameBottomPad: CGFloat? = nil

    var body: some View {
        if let frame {
            framed(frame)
        } else {
            bare
        }
    }

    private var bare: some View {
        ZStack {
            Color.clear
                .overlay {
                    Image("Canvas")
                        .resizable()
                        .scaledToFill()
                }
            WatchPhotoView(model: model, height: height * 0.8)
                .padding(height * 0.08)
        }
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .clipped()
        .clipShape(RoundedRectangle(cornerRadius: 3, style: .continuous))
        .shadow(color: Color(red: 60 / 255, green: 44 / 255, blue: 20 / 255).opacity(0.18), radius: 8, y: 10)
        .padding(.bottom, 12)
    }

    private func framed(_ frame: ArtFrame) -> some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            ZStack {
                FramedPlateView(frame: frame, size: CGSize(width: w, height: h))
                WatchPhotoView(model: model, height: h * frame.height / 100)
                    .frame(width: w * 0.68, height: h * frame.height / 100)
                    .offset(y: h * ((frame.top + frame.height / 2) / 100 - 0.5))
            }
            .frame(width: w, height: h)
        }
        .aspectRatio(300 / 364, contentMode: .fit)
        .frame(maxWidth: .infinity)
        .padding(.bottom, frameBottomPad ?? 16)
    }
}

/// Darkened back frame, canvas and front frame, drawn once per frame and size.
private struct FramedPlateView: View {
    var frame: ArtFrame
    var size: CGSize
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        if size.width > 1, size.height > 1, let image = FramedPlateCache.image(frame: frame, size: size, scale: displayScale) {
            Image(uiImage: image)
                .resizable()
                .frame(width: size.width, height: size.height)
        } else {
            FramedPlateArt(frame: frame, size: size)
        }
    }
}

private struct FramedPlateArt: View {
    var frame: ArtFrame
    var size: CGSize

    var body: some View {
        let w = size.width
        let h = size.height
        ZStack {
            Image(frame.imageName)
                .resizable()
                .scaledToFill()
                .brightness(-0.6)
                .frame(width: w * 1.16, height: h * 1.11)
                .offset(y: h * 0.055)
            Image("Canvas")
                .resizable()
                .scaledToFill()
                .frame(width: w * 0.89, height: h * 0.89)
                .clipShape(canvasClip(frame))
            Image(frame.imageName)
                .resizable()
                .scaledToFill()
                .frame(width: w * 1.16, height: h * 1.11)
                .offset(y: h * 0.055)
        }
        .frame(width: w, height: h)
    }

    private func canvasClip(_ frame: ArtFrame) -> AnyShape {
        if frame.oval {
            return AnyShape(Ellipse())
        }
        return AnyShape(RoundedRectangle(cornerRadius: frame.radius * 80, style: .continuous))
    }
}

@MainActor
private enum FramedPlateCache {
    static var images: [String: UIImage] = [:]

    static func image(frame: ArtFrame, size: CGSize, scale: CGFloat) -> UIImage? {
        let key = "\(frame.name)|\(Int((size.width * scale).rounded()))x\(Int((size.height * scale).rounded()))"
        if let hit = images[key] { return hit }
        let renderer = ImageRenderer(content: FramedPlateArt(frame: frame, size: size))
        renderer.scale = scale
        renderer.isOpaque = false
        guard let image = renderer.uiImage else { return nil }
        images[key] = image
        return image
    }
}

struct WatchCardView: View {
    @Environment(AppModel.self) private var app
    var model: WatchModel
    var compact: Bool = false
    var framed: Bool = false
    var frameIndex: Int = 0
    var canvasHeight: CGFloat? = nil
    var compactLabel: Bool = false
    var labelGap: CGFloat? = nil
    var showsFavorite: Bool = false
    var equalHeight: Bool = false
    var labelHidden: Bool = false

    var body: some View {
        VStack(alignment: .center, spacing: labelGap ?? (framed ? 12 : 10)) {
            ZStack(alignment: .topTrailing) {
                WatchCanvasView(
                    model: model,
                    frame: framed ? SiteArt.frame(at: frameIndex) : nil,
                    height: canvasHeight ?? (framed ? (compact ? 248 : 312) : (compact ? 140 : 200)),
                    frameBottomPad: compactLabel ? 8 : nil
                )
                if showsFavorite {
                    favoriteButton
                        .padding(framed ? 10 : 8)
                }
            }
            MuseumLabelView(
                model: model,
                small: compactLabel || (compact && !framed),
                minHeight: equalHeight ? ((compactLabel || (compact && !framed)) ? 68 : 78) : nil,
                card: true
            )
            .padding(.horizontal, framed ? 14 : 6)
            .opacity(labelHidden ? 0 : 1)
        }
    }

    private var favoriteButton: some View {
        Button {
            app.toggleFavorite(model.id)
        } label: {
            Image(systemName: app.isFavorite(model.id) ? "heart.fill" : "heart")
                .foregroundStyle(app.isFavorite(model.id) ? DuckTheme.ink : DuckTheme.ink2)
                .font(.system(size: 16, weight: .medium))
                .frame(width: 44, height: 44)
                .duckGlassCircle()
        }
        .buttonStyle(.plain)
    }
}

struct WatchRowLink: View {
    @Environment(AppModel.self) private var app
    var model: WatchModel
    var showsFavorite: Bool = false

    var body: some View {
        HStack(spacing: 8) {
            NavigationLink(value: model) {
                HStack(spacing: 12) {
                    WatchPhotoView(model: model, height: 48)
                        .frame(width: 48)
                        .background(Color(red: 243 / 255, green: 242 / 255, blue: 241 / 255), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(model.brand) \(WatchName.split(model).title)")
                            .font(DuckTheme.sans(15))
                            .foregroundStyle(DuckTheme.ink)
                            .lineLimit(1)
                        Text("Ref. \(model.reference)")
                            .font(DuckTheme.sans(12))
                            .foregroundStyle(DuckTheme.muted)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 8)
                    if let market = model.market {
                        Text(money(market.price, currency: market.currency))
                            .font(DuckTheme.sans(13, weight: .semibold))
                            .foregroundStyle(DuckTheme.ink)
                    }
                }
                .padding(.vertical, 6)
            }
            if showsFavorite {
                Button {
                    app.toggleFavorite(model.id)
                } label: {
                    Image(systemName: app.isFavorite(model.id) ? "heart.fill" : "heart")
                        .font(.system(size: 16, weight: .medium))
                        .foregroundStyle(app.isFavorite(model.id) ? DuckTheme.ink : DuckTheme.ink2)
                        .frame(width: 44, height: 44)
                        .duckGlassCircle()
                }
                .buttonStyle(.plain)
                .accessibilityLabel(app.isFavorite(model.id) ? "Remove favourite" : "Add favourite")
            }
        }
    }
}
