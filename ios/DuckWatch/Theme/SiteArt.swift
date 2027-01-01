import SwiftUI

struct ArtFrame: Hashable {
    var name: String
    var radius: CGFloat
    var oval: Bool
    var top: CGFloat
    var height: CGFloat

    var imageName: String { "Frame-\(name)" }
}

enum SiteArt {
    static let frames: [ArtFrame] = [
        ArtFrame(name: "baroque", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "octagon", radius: 0.32, oval: false, top: 16, height: 68),
        ArtFrame(name: "oval-gold", radius: 0.5, oval: true, top: 17, height: 66),
        ArtFrame(name: "ebony", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "arch-blue", radius: 0.32, oval: false, top: 18.5, height: 66),
        ArtFrame(name: "oak", radius: 0.12, oval: false, top: 16, height: 68),
        ArtFrame(name: "rococo", radius: 0.14, oval: false, top: 17, height: 68),
        ArtFrame(name: "oval-walnut", radius: 0.5, oval: true, top: 17, height: 66),
        ArtFrame(name: "silver", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "walnut", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "deco", radius: 0.14, oval: false, top: 16, height: 68),
        ArtFrame(name: "gothic", radius: 0.48, oval: false, top: 22.5, height: 64),
        ArtFrame(name: "red-lacquer", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "oval-silver", radius: 0.5, oval: true, top: 17, height: 66),
        ArtFrame(name: "arch-oak", radius: 0.32, oval: false, top: 18.5, height: 66),
        ArtFrame(name: "cassetta", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "oval-ebony", radius: 0.5, oval: true, top: 17, height: 66),
        ArtFrame(name: "octagon-gold", radius: 0.32, oval: false, top: 16, height: 68),
        ArtFrame(name: "teal", radius: 0.12, oval: false, top: 16, height: 68),
        ArtFrame(name: "bamboo", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "gothic-gold", radius: 0.48, oval: false, top: 22.5, height: 64),
        ArtFrame(name: "cream", radius: 0.14, oval: false, top: 16, height: 68),
        ArtFrame(name: "mahogany", radius: 0, oval: false, top: 16, height: 68),
        ArtFrame(name: "deco-green", radius: 0.14, oval: false, top: 16, height: 68),
    ]

    static func frame(at index: Int) -> ArtFrame {
        frames[index % frames.count]
    }
}
