import SwiftUI

struct WatchCarouselView: View {
    var models: [WatchModel]
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var place = 0.0
    @State private var dragging = false
    @State private var dragStart = 0.0
    @State private var lastTick = Date()

    private let cardWidth: CGFloat = 232
    private let step: CGFloat = 1.17

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: reduceMotion || dragging || models.count < 2)) { timeline in
            GeometryReader { geo in
                let width = geo.size.width
                ZStack {
                    ForEach(Array(models.enumerated()), id: \.element.id) { index, model in
                        let d = distance(index: index, count: models.count)
                        let far = abs(d)
                        NavigationLink(value: model) {
                            WatchCardView(model: model, framed: true, frameIndex: index)
                                .frame(width: cardWidth)
                        }
                        .buttonStyle(.plain)
                        .offset(
                            x: CGFloat(d) * cardWidth * step,
                            y: CGFloat(d * d) * 4
                        )
                        .rotationEffect(.degrees(d * 1.1))
                        .opacity(min(1, max(0, (Double(models.count) / 2 - far) * 1.5)))
                        .zIndex(-far)
                        .allowsHitTesting(far < 1.6)
                    }
                }
                .frame(width: width, height: 540)
                .contentShape(Rectangle())
                .gesture(drag)
            }
            .frame(height: 540)
            .onChange(of: timeline.date) { _, now in
                tick(now)
            }
        }
        .frame(height: 560)
        .padding(.bottom, 8)
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 6)
            .onChanged { value in
                if !dragging {
                    dragging = true
                    dragStart = place
                }
                place = dragStart - Double(value.translation.width / (cardWidth * step))
            }
            .onEnded { value in
                let thrown = Double(-value.predictedEndTranslation.width + value.translation.width) / Double(cardWidth * step) * 0.22
                place = (place + max(-3, min(3, thrown))).rounded()
                dragging = false
                lastTick = Date()
            }
    }

    private func tick(_ now: Date) {
        defer { lastTick = now }
        guard !reduceMotion, !dragging, models.count > 1 else { return }
        let dt = min(0.05, now.timeIntervalSince(lastTick))
        // Cards drift from left to right, so the row itself travels rightward.
        place -= dt * 0.18
    }

    private func distance(index: Int, count: Int) -> Double {
        guard count > 0 else { return 0 }
        let raw = Double(index) - place
        let wrapped = raw - Double(count) * (raw / Double(count)).rounded()
        return wrapped
    }
}
