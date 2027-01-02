import SwiftUI

/// A picture frame. Lengths are in percent of the framed picture.
struct ArtFrame: Hashable {
    var name: String
    var corner: Corner
    var top: CGFloat
    var height: CGFloat

    var imageName: String { "Frame-\(name)" }

    /// Rounds the cloth so it stays behind the frame, as fractions of the cloth's width and height.
    struct Corner: Hashable {
        var x: CGFloat
        var y: CGFloat
        var topOnly = false

        static let square = Corner(x: 0, y: 0)
        static let oval = Corner(x: 0.5, y: 0.5)
        static let octagon = Corner(x: 0.35, y: 0.29)
        static let arch = Corner(x: 0.5, y: 0.324, topOnly: true)
        static let gothic = Corner(x: 0.5, y: 0.48, topOnly: true)
        static let soft = Corner(x: 0.13, y: 0.11)
        static let round = Corner(x: 0.15, y: 0.12)
    }
}

enum SiteArt {
    static let frames: [ArtFrame] = [
        ArtFrame(name: "baroque", corner: .square, top: 16, height: 68),
        ArtFrame(name: "octagon", corner: .octagon, top: 16, height: 68),
        ArtFrame(name: "oval-gold", corner: .oval, top: 17, height: 66),
        ArtFrame(name: "ebony", corner: .square, top: 16, height: 68),
        ArtFrame(name: "arch-blue", corner: .arch, top: 18.5, height: 66),
        ArtFrame(name: "oak", corner: .soft, top: 16, height: 68),
        ArtFrame(name: "rococo", corner: .round, top: 17, height: 68),
        ArtFrame(name: "oval-walnut", corner: .oval, top: 17, height: 66),
        ArtFrame(name: "silver", corner: .square, top: 16, height: 68),
        ArtFrame(name: "walnut", corner: .square, top: 16, height: 68),
        ArtFrame(name: "deco", corner: .round, top: 16, height: 68),
        ArtFrame(name: "gothic", corner: .gothic, top: 22.5, height: 64),
        ArtFrame(name: "red-lacquer", corner: .square, top: 16, height: 68),
        ArtFrame(name: "oval-silver", corner: .oval, top: 17, height: 66),
        ArtFrame(name: "arch-oak", corner: .arch, top: 18.5, height: 66),
        ArtFrame(name: "cassetta", corner: .square, top: 16, height: 68),
        ArtFrame(name: "oval-ebony", corner: .oval, top: 17, height: 66),
        ArtFrame(name: "octagon-gold", corner: .octagon, top: 16, height: 68),
        ArtFrame(name: "teal", corner: .soft, top: 16, height: 68),
        ArtFrame(name: "bamboo", corner: .square, top: 16, height: 68),
        ArtFrame(name: "gothic-gold", corner: .gothic, top: 22.5, height: 64),
        ArtFrame(name: "cream", corner: .round, top: 16, height: 68),
        ArtFrame(name: "mahogany", corner: .square, top: 16, height: 68),
        ArtFrame(name: "deco-green", corner: .round, top: 16, height: 68),
    ]

    static func frame(at index: Int) -> ArtFrame {
        frames[index % frames.count]
    }
}
