import SwiftUI
import UIKit

struct WatchCarouselView: View {
    var models: [WatchModel]
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var place = 0.0
    @State private var dragging = false
    @State private var settling = false
    @State private var dragStart = 0.0
    @State private var settleTarget = 0.0
    @State private var lastTick = Date()

    private let cardWidth: CGFloat = 248
    private let canvasHeight: CGFloat = 292
    private let stageHeight: CGFloat = 520
    private let step: CGFloat = 1.12

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: models.count < 2 || (!dragging && !settling))) { timeline in
            GeometryReader { geo in
                let width = geo.size.width
                ZStack {
                    ForEach(Array(models.enumerated()), id: \.element.id) { index, model in
                        let d = distance(index: index, count: models.count)
                        let far = abs(d)
                        NavigationLink(value: model) {
                            WatchCardView(model: model, framed: true, frameIndex: index, canvasHeight: canvasHeight)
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
                .frame(width: width, height: stageHeight)
                .contentShape(Rectangle())
                .background {
                    HorizontalCarouselPan(
                        onChanged: handleDrag,
                        onEnded: finishDrag
                    )
                }
            }
            .frame(height: stageHeight)
            .onChange(of: timeline.date) { _, now in
                tick(now)
            }
        }
        .frame(height: stageHeight)
        .padding(.bottom, 28)
    }

    private func handleDrag(_ translation: CGFloat) {
        if !dragging {
            dragging = true
            settling = false
            dragStart = place
        }
        place = dragStart - Double(translation / (cardWidth * step))
    }

    private func finishDrag(_ translation: CGFloat, _ velocity: CGFloat) {
        if !dragging {
            handleDrag(translation)
        }
        let cardsPerSecond = Double(-velocity / (cardWidth * step))
        let thrown = max(-3, min(3, cardsPerSecond * 0.22))
        settleTarget = (place + thrown).rounded()
        dragging = false
        lastTick = Date()
        if reduceMotion {
            place = settleTarget
            settling = false
        } else {
            settling = true
        }
    }

    private func tick(_ now: Date) {
        defer { lastTick = now }
        guard models.count > 1 else { return }
        let dt = min(0.05, now.timeIntervalSince(lastTick))
        if dragging { return }
        if settling {
            let delta = settleTarget - place
            place += delta * (1 - exp(-dt * 10))
            if abs(delta) < 0.002 {
                place = settleTarget
                settling = false
            }
        }
    }

    private func distance(index: Int, count: Int) -> Double {
        guard count > 0 else { return 0 }
        let raw = Double(index) - place
        let wrapped = raw - Double(count) * (raw / Double(count)).rounded()
        return wrapped
    }
}

/// Claims a sideways pan before the page scroll, and leaves taps for the watch links.
private struct HorizontalCarouselPan: UIViewRepresentable {
    var onChanged: (CGFloat) -> Void
    var onEnded: (CGFloat, CGFloat) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onChanged: onChanged, onEnded: onEnded)
    }

    func makeUIView(context: Context) -> InstallerView {
        let view = InstallerView()
        view.coordinator = context.coordinator
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ uiView: InstallerView, context: Context) {
        context.coordinator.onChanged = onChanged
        context.coordinator.onEnded = onEnded
        uiView.coordinator = context.coordinator
        uiView.install()
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var onChanged: (CGFloat) -> Void
        var onEnded: (CGFloat, CGFloat) -> Void

        init(onChanged: @escaping (CGFloat) -> Void, onEnded: @escaping (CGFloat, CGFloat) -> Void) {
            self.onChanged = onChanged
            self.onEnded = onEnded
        }

        @objc func handle(_ pan: UIPanGestureRecognizer) {
            let translation = pan.translation(in: pan.view).x
            switch pan.state {
            case .began, .changed:
                onChanged(translation)
            case .ended, .cancelled:
                onEnded(translation, pan.velocity(in: pan.view).x)
            default:
                break
            }
        }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
            false
        }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            guard let pan = gestureRecognizer as? HorizontalPanGestureRecognizer, let carousel = pan.carouselView else { return false }
            let point = touch.location(in: carousel)
            return carousel.bounds.insetBy(dx: -12, dy: -12).contains(point)
        }
    }

    final class InstallerView: UIView {
        weak var coordinator: Coordinator?
        private weak var host: UIView?
        private var pan: HorizontalPanGestureRecognizer?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            install()
        }

        override func didMoveToSuperview() {
            super.didMoveToSuperview()
            install()
        }

        func install() {
            guard let coordinator else { return }
            // Background views sit beside the cards, so attach to the page scroll view.
            guard let host = enclosingScrollView() ?? superview else { return }
            if self.host === host, pan != nil {
                pan?.carouselView = self
                return
            }
            if let pan, let old = self.host {
                old.removeGestureRecognizer(pan)
            }
            let pan = HorizontalPanGestureRecognizer(target: coordinator, action: #selector(Coordinator.handle(_:)))
            pan.delegate = coordinator
            pan.carouselView = self
            pan.maximumNumberOfTouches = 1
            pan.cancelsTouchesInView = true
            host.addGestureRecognizer(pan)
            if let scroll = host as? UIScrollView ?? host.enclosingScrollView() {
                scroll.panGestureRecognizer.require(toFail: pan)
            }
            self.pan = pan
            self.host = host
        }
    }
}

private final class HorizontalPanGestureRecognizer: UIPanGestureRecognizer {
    weak var carouselView: UIView?
    private var start: CGPoint?

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
        start = touches.first?.location(in: view)
        super.touchesBegan(touches, with: event)
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) {
        super.touchesMoved(touches, with: event)
        guard state == .possible, let start, let touch = touches.first else { return }
        let now = touch.location(in: view)
        let dx = abs(now.x - start.x)
        let dy = abs(now.y - start.y)
        if dx + dy < 8 { return }
        if dy > dx {
            state = .failed
        }
    }

    override func reset() {
        start = nil
        super.reset()
    }
}

private extension UIView {
    func enclosingScrollView() -> UIScrollView? {
        var current: UIView? = self
        while let view = current {
            if let scroll = view as? UIScrollView { return scroll }
            current = view.superview
        }
        return nil
    }
}
