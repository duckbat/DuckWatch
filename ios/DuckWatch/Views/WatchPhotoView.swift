import SwiftUI
import UIKit
import ImageIO

struct WatchPhotoView: View {
    @Environment(AppModel.self) private var app
    var model: WatchModel
    var height: CGFloat = 160
    /// Shows the watch without the white background of its photo.
    var cutout: Bool = false

    private var photoURL: URL? {
        app.client.photoURL(for: WatchPhotos.url(for: model))
    }

    var body: some View {
        ZStack {
            Color.clear
            if let photoURL {
                CachedPhoto(source: PhotoSource(url: photoURL, cutout: cutout), placeholder: AnyView(placeholder))
            } else {
                placeholder
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .clipped()
    }

    private var placeholder: some View {
        Image("PhosphorWatch")
            .renderingMode(.template)
            .resizable()
            .scaledToFit()
            .foregroundStyle(DuckTheme.muted)
            .frame(width: min(34, height * 0.7), height: min(34, height * 0.7))
    }
}

private struct PhotoSource: Hashable {
    var url: URL
    var cutout: Bool

    var cacheKey: NSString { "\(cutout ? "cut" : "photo")|\(url.absoluteString)" as NSString }
}

private enum PhotoMemory {
    static let images: NSCache<NSString, UIImage> = {
        let cache = NSCache<NSString, UIImage>()
        cache.totalCostLimit = 96 * 1024 * 1024
        return cache
    }()

    static func image(for source: PhotoSource) -> UIImage? {
        images.object(forKey: source.cacheKey)
    }

    static func store(_ image: UIImage, for source: PhotoSource) {
        let pixels = image.size.width * image.size.height * image.scale * image.scale
        images.setObject(image, forKey: source.cacheKey, cost: Int(pixels) * 4)
    }
}

/// Loads each photo once, however many cards show it, and cuts out one at a time away from the main thread.
private actor PhotoLoader {
    static let shared = PhotoLoader()

    private var loading: [PhotoSource: Task<UIImage?, Never>] = [:]

    func image(for source: PhotoSource) async -> UIImage? {
        if let cached = PhotoMemory.image(for: source) { return cached }
        if let running = loading[source] { return await running.value }
        let task = Task { await load(source) }
        loading[source] = task
        let image = await task.value
        loading[source] = nil
        return image
    }

    private func load(_ source: PhotoSource) async -> UIImage? {
        guard let (data, response) = try? await URLSession.shared.data(from: source.url) else { return nil }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200...299).contains(status) else { return nil }
        let cut = source.cutout ? PhotoCutout.image(from: data) : nil
        guard let image = cut ?? UIImage(data: data) else { return nil }
        PhotoMemory.store(image, for: source)
        return image
    }
}

/// Clears the white around a watch, like watch-cutout.ts on the website. The picture keeps its proportions and margins,
/// so the watch stays where it is in the photo.
private enum PhotoCutout {
    /// Enough for the largest canvas on a 3x screen.
    private static let maxSide = 640
    /// Background is light and nearly grey: the studio backdrop and the soft shadow around it.
    private static let light = 228
    private static let grey = 20
    /// On a pure white backdrop even bright steel is darker than this much below it.
    private static let shade = 12

    static func image(from data: Data) -> UIImage? {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxSide,
        ]
        guard
            let source = CGImageSourceCreateWithData(data as CFData, nil),
            let photo = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
            let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil,
                width: photo.width,
                height: photo.height,
                bitsPerComponent: 8,
                bytesPerRow: photo.width * 4,
                space: space,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            )
        else { return nil }
        let area = CGRect(x: 0, y: 0, width: photo.width, height: photo.height)
        context.draw(photo, in: area)
        guard let pixels = context.data?.assumingMemoryBound(to: UInt8.self) else { return nil }
        // The fill would eat into the bright steel of a watch that is cut out already.
        if !isClear(pixels, width: photo.width, height: photo.height) {
            context.setBlendMode(.destinationOver)
            context.setFillColor(red: 1, green: 1, blue: 1, alpha: 1)
            context.fill(area)
            if !removeBackground(pixels, width: photo.width, height: photo.height) {
                turnWhiteClear(pixels, count: photo.width * photo.height)
            }
        }
        return context.makeImage().map { UIImage(cgImage: $0) }
    }

    private static func corners(_ width: Int, _ height: Int) -> [Int] {
        [0, width - 1, width * (height - 1), width * height - 1]
    }

    private static func isClear(_ px: UnsafeMutablePointer<UInt8>, width: Int, height: Int) -> Bool {
        corners(width, height).allSatisfy { px[$0 * 4 + 3] < 16 }
    }

    /// Fills from the border inwards, so white dials and polished steel inside the watch are kept. False when there is
    /// hardly any white to clear.
    private static func removeBackground(_ px: UnsafeMutablePointer<UInt8>, width w: Int, height h: Int) -> Bool {
        func lightness(_ p: Int) -> Int {
            Int(min(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]))
        }
        let backdrop = corners(w, h).map(lightness).min() ?? 0
        let limit = max(light, backdrop - shade)
        func isBackground(_ p: Int) -> Bool {
            let darkest = lightness(p)
            return darkest > limit && Int(max(px[p * 4], px[p * 4 + 1], px[p * 4 + 2])) - darkest < grey
        }

        let removed = UnsafeMutablePointer<Bool>.allocate(capacity: w * h)
        removed.initialize(repeating: false, count: w * h)
        defer { removed.deallocate() }
        var stack: [Int] = []
        stack.reserveCapacity(w * h / 2)
        for x in 0..<w {
            stack.append(x)
            stack.append((h - 1) * w + x)
        }
        for y in 0..<h {
            stack.append(y * w)
            stack.append(y * w + w - 1)
        }
        var count = 0
        while let p = stack.popLast() {
            if removed[p] || !isBackground(p) { continue }
            removed[p] = true
            count += 1
            let x = p % w
            if x > 0 { stack.append(p - 1) }
            if x < w - 1 { stack.append(p + 1) }
            if p >= w { stack.append(p - w) }
            if p < w * (h - 1) { stack.append(p + w) }
        }
        if Double(count) < Double(w * h) * 0.08 { return false }

        for p in 0..<(w * h) {
            if removed[p] {
                for channel in 0..<4 { px[p * 4 + channel] = 0 }
                continue
            }
            let x = p % w
            let edge = (x > 0 && removed[p - 1])
                || (x < w - 1 && removed[p + 1])
                || (p >= w && removed[p - w])
                || (p < w * (h - 1) && removed[p + w])
            guard edge else { continue }
            // Light pixels along the cut fade with their lightness. Their colour is premultiplied, so it fades too.
            let own = lightness(p)
            guard own > 200 else { continue }
            for channel in 0..<4 {
                px[p * 4 + channel] = UInt8(Int(px[p * 4 + channel]) * (255 - own) / 55)
            }
        }
        return true
    }

    /// Looks like the website's multiply on the white cloth, without blending while the card scrolls.
    private static func turnWhiteClear(_ px: UnsafeMutablePointer<UInt8>, count: Int) {
        for p in 0..<count {
            let white = min(px[p * 4], px[p * 4 + 1], px[p * 4 + 2])
            for channel in 0..<4 { px[p * 4 + channel] -= white }
        }
    }
}

private struct CachedPhoto: View {
    var source: PhotoSource
    var placeholder: AnyView
    @State private var image: UIImage?
    @State private var failed = false

    var body: some View {
        Group {
            if let shown = image ?? PhotoMemory.image(for: source) {
                Image(uiImage: shown)
                    .resizable()
                    .scaledToFit()
                    .padding(10)
            } else if failed {
                placeholder
            } else {
                ProgressView()
            }
        }
        .task(id: source) {
            await load()
        }
    }

    private func load() async {
        if let loaded = await PhotoLoader.shared.image(for: source) {
            if !Task.isCancelled { image = loaded }
        } else if !Task.isCancelled {
            failed = true
        }
    }
}
