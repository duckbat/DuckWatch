import SwiftUI

/// The glass button that lays the favourites in piles and back. Its icon shows what a tap will do, as on the website.
struct StackToggleButton: View {
    var stacked: Bool
    var action: () -> Void

    var body: some View {
        Button {
            DuckHaptics.tap()
            action()
        } label: {
            StackIcon(piled: !stacked)
                .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .duckGlassCircle()
        .accessibilityLabel(stacked ? "Unstack" : "Stack")
    }
}

/// Four squares that slide into a pile, as a stack of sheets seen from the side, and out again.
private struct StackIcon: View {
    var piled: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// Bottom one first. The last two lie on each other in the pile.
    private static let squares = [
        Square(x: 11.5, y: 11.5, dx: -5, dy: -0.6),
        Square(x: 1.5, y: 11.5, dx: 5, dy: -5),
        Square(x: 11.5, y: 1.5, dx: -5, dy: 0.6),
        Square(x: 1.5, y: 1.5, dx: 5, dy: 0.6),
    ]

    var body: some View {
        ZStack {
            ForEach(Array(Self.squares.enumerated()), id: \.offset) { index, square in
                let sheet = StackSheet(square: square, progress: piled ? 1 : 0)
                sheet
                    .fill(DuckTheme.page)
                    .overlay { sheet.stroke(DuckTheme.ink, lineWidth: 1.7) }
                    .animation(
                        reduceMotion ? nil : .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.45).delay(Double(index) * 0.03),
                        value: piled
                    )
            }
        }
        .frame(width: 20, height: 20)
    }

    fileprivate struct Square {
        var x: CGFloat
        var y: CGFloat
        var dx: CGFloat
        var dy: CGFloat
    }
}

private struct StackSheet: Shape {
    var square: StackIcon.Square
    var progress: CGFloat

    var animatableData: CGFloat {
        get { progress }
        set { progress = newValue }
    }

    func path(in rect: CGRect) -> Path {
        let side: CGFloat = 7
        let transform = CGAffineTransform(
            translationX: rect.minX + square.x + side / 2 + square.dx * progress,
            y: rect.minY + square.y + side / 2 + square.dy * progress
        )
        .scaledBy(x: 1, y: 1 - 0.5 * progress)
        .rotated(by: .pi / 4 * progress)
        .scaledBy(x: 1 + 0.7 * progress, y: 1 + 0.7 * progress)
        return Path(roundedRect: CGRect(x: -side / 2, y: -side / 2, width: side, height: side), cornerRadius: 0.8)
            .applying(transform)
    }
}
