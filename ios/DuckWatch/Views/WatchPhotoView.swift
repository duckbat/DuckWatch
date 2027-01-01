import SwiftUI
import UIKit

struct WatchPhotoView: View {
    @Environment(AppModel.self) private var app
    var model: WatchModel
    var height: CGFloat = 160

    private var photoURL: URL? {
        app.client.photoURL(for: WatchPhotos.url(for: model))
    }

    var body: some View {
        ZStack {
            Color.clear
            if let photoURL {
                CachedPhoto(url: photoURL, placeholder: AnyView(placeholder))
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

private enum PhotoMemory {
    static let images = NSCache<NSURL, UIImage>()

    static func image(for url: URL) -> UIImage? {
        images.object(forKey: url as NSURL)
    }

    static func store(_ image: UIImage, for url: URL) {
        images.setObject(image, forKey: url as NSURL)
    }
}

private struct CachedPhoto: View {
    var url: URL
    var placeholder: AnyView
    @State private var image: UIImage?
    @State private var failed = false

    var body: some View {
        Group {
            if let shown = image ?? PhotoMemory.image(for: url) {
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
        .task(id: url) {
            await load()
        }
    }

    private func load() async {
        if let cached = PhotoMemory.image(for: url) {
            image = cached
            return
        }
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            guard (200...299).contains(status), let loaded = UIImage(data: data) else {
                failed = true
                return
            }
            PhotoMemory.store(loaded, for: url)
            image = loaded
        } catch {
            if !Task.isCancelled { failed = true }
        }
    }
}
