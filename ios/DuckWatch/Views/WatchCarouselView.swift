import SwiftUI

struct WatchCarouselView: View {
    var models: [WatchModel]
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private let cardWidth: CGFloat = 248
    private let canvasHeight: CGFloat = 292
    private let stageHeight: CGFloat = 520
    private let spacing: CGFloat = 30

    var body: some View {
        GeometryReader { geo in
            let side = max(16, (geo.size.width - cardWidth) / 2)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .center, spacing: spacing) {
                    ForEach(Array(models.enumerated()), id: \.element.id) { index, model in
                        NavigationLink(value: model) {
                            WatchCardView(model: model, framed: true, frameIndex: index, canvasHeight: canvasHeight)
                                .frame(width: cardWidth)
                        }
                        .buttonStyle(.plain)
                        .scrollTransition(.interactive, axis: .horizontal) { content, phase in
                            let d = reduceMotion ? 0 : phase.value
                            return content
                                .rotationEffect(.degrees(d * 1.1))
                                .offset(y: CGFloat(d * d) * 4)
                                .opacity(reduceMotion ? 1 : min(1, max(0.35, 1 - abs(d) * 0.28)))
                        }
                    }
                }
                .scrollTargetLayout()
                .padding(.vertical, 18)
            }
            .contentMargins(.horizontal, side, for: .scrollContent)
            .scrollTargetBehavior(.viewAligned)
            .scrollClipDisabled()
        }
        .frame(height: stageHeight)
        .padding(.bottom, 28)
    }
}
