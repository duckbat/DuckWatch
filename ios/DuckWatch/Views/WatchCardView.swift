import SwiftUI
import UIKit

/// Sizes and spacing are those of `museumLabel` in the website's watch-card/styles.ts.
struct MuseumLabelView: View {
    var model: WatchModel
    var small: Bool = false
    /// Leaves room for a second title line, so cards next to each other are equally tall.
    var equalHeight: Bool = false
    /// Cards show brand, title and reference. The watch page keeps the full label.
    var card: Bool = false
    /// Follows Dynamic Type like the custom fonts do.
    @ScaledMetric(relativeTo: .body) private var typeScale: CGFloat = 1

    private static let lineHeight: CGFloat = 1.35
    /// Inter's own line height.
    private static let interLineHeight: CGFloat = 1.21

    private var titleSize: CGFloat { small ? 12 : 13.5 }
    private var topPadding: CGFloat { small ? 6 : 8 }
    private var bottomPadding: CGFloat { small ? 8 : 10 }
    private var fineGap: CGFloat { small ? 4 : 6 }

    private var twoLineHeight: CGFloat {
        let text = (titleSize * 3 + 11) * Self.lineHeight * typeScale
        return (topPadding + text + fineGap + bottomPadding).rounded(.up)
    }

    var body: some View {
        let split = WatchName.split(model)
        VStack(alignment: .leading, spacing: 0) {
            line(Text(model.brand), size: titleSize, weight: .bold)
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(1)
            line(Text(titleLine(split.title)), size: titleSize)
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)
            if !card, !small, !split.detail.isEmpty {
                line(Text(split.detail.replacingOccurrences(of: " · ", with: ", ")), size: 12)
                    .foregroundStyle(DuckTheme.ink)
                    .lineLimit(1)
            }
            line(Text(card ? "Ref. \(model.reference)" : referenceLine), size: 11)
                .foregroundStyle(DuckTheme.ink2)
                .lineLimit(card ? 1 : 2)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, fineGap)
            if !card, let market = model.market {
                line(
                    Text("\(money(market.price, currency: market.currency)) · \(market.count) \(market.count == 1 ? "price" : "prices")"),
                    size: 11
                )
                .foregroundStyle(DuckTheme.ink2)
                .lineLimit(1)
                .padding(.top, 4)
            }
        }
        .padding(.horizontal, small ? 8 : 10)
        .padding(.top, topPadding)
        .padding(.bottom, bottomPadding)
        .frame(maxWidth: .infinity, minHeight: equalHeight ? twoLineHeight : nil, alignment: .topLeading)
        .duckPaper()
    }

    /// CSS puts half of the extra line height above the first line and half below the last.
    private func line(_ text: Text, size: CGFloat, weight: Font.Weight = .regular) -> some View {
        let extra = size * (Self.lineHeight - Self.interLineHeight) * typeScale
        return text
            .font(DuckTheme.sans(size, weight: weight))
            .lineSpacing(extra)
            .padding(.vertical, extra / 2)
    }

    private func titleLine(_ title: String) -> AttributedString {
        var name = AttributedString(title)
        name.font = DuckTheme.boldItalic(titleSize)
        guard let size = caseSize, !title.contains(size) else { return name }
        return name + AttributedString(", \(size)\u{00a0}mm")
    }

    /// The catalog writes sizes as "41 mm" or "42.00 mm".
    private var caseSize: String? {
        guard
            let number = model.size?.split(separator: " ").first.flatMap({ Double($0) }),
            number > 0
        else { return nil }
        return number == number.rounded() ? String(Int(number)) : String(number)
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
            WatchPhotoView(model: model, height: height * 0.8, cutout: true)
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
                WatchPhotoView(model: model, height: h * frame.height / 100, cutout: true)
                    .frame(width: w * 0.68, height: h * frame.height / 100)
                    .offset(y: h * ((frame.top + frame.height / 2) / 100 - 0.5))
                Image(decorative: frame.imageName)
                    .framePicture(card: CGSize(width: w, height: h))
            }
            .frame(width: w, height: h)
            .contentShape(Rectangle())
        }
        .aspectRatio(300 / 364, contentMode: .fit)
        .frame(maxWidth: .infinity)
        .padding(.bottom, frameBottomPad ?? 16)
    }
}

/// The picture of a frame has a margin with its shadow on the wall: 8% on each side of the card and 11% below it.
private enum FramePicture {
    static let side: CGFloat = 0.08
    static let bottom: CGFloat = 0.11

    static func size(card: CGSize) -> CGSize {
        CGSize(width: card.width * (1 + 2 * side), height: card.height * (1 + bottom))
    }
}

private extension Image {
    /// Lets the margin hang over the card without taking part in layout or touches.
    func framePicture(card: CGSize) -> some View {
        let size = FramePicture.size(card: card)
        return resizable()
            .frame(width: size.width, height: size.height)
            .offset(y: card.height * FramePicture.bottom / 2)
            .allowsHitTesting(false)
    }
}

/// What hangs behind the watch: the darkened back of the frame and the cloth.
private struct FramedPlateView: View {
    var frame: ArtFrame
    var size: CGSize
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        if size.width > 1, size.height > 1 {
            Image(uiImage: FramedPlateCache.image(frame: frame, size: size, scale: displayScale))
                .framePicture(card: size)
        }
    }
}

@MainActor
private enum FramedPlateCache {
    private static let images: NSCache<NSString, UIImage> = {
        let cache = NSCache<NSString, UIImage>()
        cache.totalCostLimit = 64 * 1024 * 1024
        return cache
    }()

    static func image(frame: ArtFrame, size: CGSize, scale: CGFloat) -> UIImage {
        // The cloth's picture has two pixels per point, so a sharper plate would only take more memory.
        let scale = min(scale, 2)
        let key = "\(frame.name)|\(Int((size.width * scale).rounded()))x\(Int((size.height * scale).rounded()))" as NSString
        if let hit = images.object(forKey: key) { return hit }
        let image = draw(frame: frame, card: size, scale: scale)
        images.setObject(image, forKey: key, cost: Int(image.size.width * image.size.height * scale * scale) * 4)
        return image
    }

    private static func draw(frame: ArtFrame, card: CGSize, scale: CGFloat) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        format.opaque = false
        format.preferredRange = .standard
        let size = FramePicture.size(card: card)
        return UIGraphicsImageRenderer(size: size, format: format).image { context in
            let picture = CGRect(origin: .zero, size: size)
            UIImage(named: frame.imageName)?.draw(in: picture)
            // Like the website's brightness(0.4). Source-atop keeps the picture's own transparency.
            UIColor(white: 0, alpha: 0.6).setFill()
            context.fill(picture, blendMode: .sourceAtop)

            let cloth = CGRect(
                x: card.width * (FramePicture.side + 0.055),
                y: card.height * 0.055,
                width: card.width * 0.89,
                height: card.height * 0.89
            )
            context.cgContext.addPath(ClothShape(corner: frame.corner).path(in: cloth).cgPath)
            context.cgContext.clip()
            UIColor(red: 253 / 255, green: 253 / 255, blue: 252 / 255, alpha: 1).setFill()
            context.fill(cloth)
            let weave = UIImage(named: "Canvas")
            let tile: CGFloat = 360
            for y in stride(from: cloth.minY, to: cloth.maxY, by: tile) {
                for x in stride(from: cloth.minX, to: cloth.maxX, by: tile) {
                    weave?.draw(in: CGRect(x: x, y: y, width: tile, height: tile))
                }
            }
        }
    }
}

/// A rectangle with elliptical corners, like a CSS border radius in percent.
private struct ClothShape: Shape {
    var corner: ArtFrame.Corner

    func path(in rect: CGRect) -> Path {
        let rx = rect.width * corner.x
        let ry = rect.height * corner.y
        let bottomX = corner.topOnly ? 0 : rx
        let bottomY = corner.topOnly ? 0 : ry
        // How far the control points of a quarter ellipse lie from its corner.
        let pull: CGFloat = 1 - 0.5523
        var path = Path()
        path.move(to: CGPoint(x: rect.minX + rx, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX - rx, y: rect.minY))
        path.addCurve(
            to: CGPoint(x: rect.maxX, y: rect.minY + ry),
            control1: CGPoint(x: rect.maxX - rx * pull, y: rect.minY),
            control2: CGPoint(x: rect.maxX, y: rect.minY + ry * pull)
        )
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY - bottomY))
        path.addCurve(
            to: CGPoint(x: rect.maxX - bottomX, y: rect.maxY),
            control1: CGPoint(x: rect.maxX, y: rect.maxY - bottomY * pull),
            control2: CGPoint(x: rect.maxX - bottomX * pull, y: rect.maxY)
        )
        path.addLine(to: CGPoint(x: rect.minX + bottomX, y: rect.maxY))
        path.addCurve(
            to: CGPoint(x: rect.minX, y: rect.maxY - bottomY),
            control1: CGPoint(x: rect.minX + bottomX * pull, y: rect.maxY),
            control2: CGPoint(x: rect.minX, y: rect.maxY - bottomY * pull)
        )
        path.addLine(to: CGPoint(x: rect.minX, y: rect.minY + ry))
        path.addCurve(
            to: CGPoint(x: rect.minX + rx, y: rect.minY),
            control1: CGPoint(x: rect.minX, y: rect.minY + ry * pull),
            control2: CGPoint(x: rect.minX + rx * pull, y: rect.minY)
        )
        path.closeSubpath()
        return path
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
                equalHeight: equalHeight,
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
    var model: WatchModel

    var body: some View {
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
    }
}
