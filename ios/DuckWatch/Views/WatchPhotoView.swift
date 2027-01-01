import SwiftUI

struct WatchPhotoView: View {
    @Environment(AppModel.self) private var app
    var model: WatchModel
    var height: CGFloat = 160

    var body: some View {
        ZStack {
            DuckTheme.surface
            if let url = app.client.photoURL(for: WatchPhotos.url(for: model)) {
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .success(let image):
                        image.resizable().scaledToFit().padding(10)
                    case .failure:
                        placeholder
                    default:
                        ProgressView()
                    }
                }
            } else {
                placeholder
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .clipped()
    }

    private var placeholder: some View {
        Image(systemName: "applewatch")
            .font(.largeTitle)
            .foregroundStyle(DuckTheme.muted)
    }
}
