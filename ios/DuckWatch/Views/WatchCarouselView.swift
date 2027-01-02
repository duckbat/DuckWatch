import SwiftUI
import UIKit

struct WatchCarouselView: View {
    var models: [WatchModel]
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var centeredID: String?
    @State private var placed = false
    @State private var lastHapticWatchID: String?
    @State private var hapticsReady = false

    private let cardWidth: CGFloat = 248
    private let canvasHeight: CGFloat = 292
    /// Fits the framed card and a label with a title of two lines, with room for the side-card tilt.
    private let stageHeight: CGFloat = 464
    private let spacing: CGFloat = 30
    private let copies = 5

    var body: some View {
        GeometryReader { geo in
            let side = max(16, (geo.size.width - cardWidth) / 2)
            ScrollViewReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    let motionOff = reduceMotion
                    LazyHStack(alignment: .top, spacing: spacing) {
                        ForEach(loopItems) { item in
                            NavigationLink(value: item.model) {
                                WatchCardView(model: item.model, framed: true, frameIndex: item.frameIndex, canvasHeight: canvasHeight)
                                    .frame(width: cardWidth)
                            }
                            .buttonStyle(.plain)
                            .scrollTransition(.interactive, axis: .horizontal) { content, phase in
                                let d = motionOff ? 0 : phase.value
                                return content
                                    .rotationEffect(.degrees(d * 1.1))
                                    .offset(y: CGFloat(d * d) * 4)
                                    .opacity(motionOff ? 1 : min(1, max(0.35, 1 - abs(d) * 0.28)))
                            }
                            .accessibilityHidden(item.copy != middleCopy)
                            .id(item.id)
                        }
                    }
                    .scrollTargetLayout()
                    .padding(.vertical, 18)
                }
                .contentMargins(.horizontal, side, for: .scrollContent)
                .scrollTargetBehavior(.viewAligned)
                .scrollClipDisabled()
                .scrollPosition(id: $centeredID, anchor: .center)
                .background {
                    HorizontalScrollIdle(
                        onIdle: { recenter(proxy: proxy) },
                        onOffset: { offset, inset, width in
                            noteVisibleCenter(offset: offset, inset: inset, viewportWidth: width)
                        }
                    )
                }
                .opacity(placed || models.count < 2 ? 1 : 0)
                .onAppear { placeInMiddle(proxy: proxy) }
                .onChange(of: centeredID) { _, newID in
                    noteCenteredSlot(newID)
                }
                .onChange(of: models.map(\.id).joined(separator: ",")) { _, _ in
                    placed = false
                    hapticsReady = false
                    placeInMiddle(proxy: proxy)
                }
            }
        }
        .frame(height: stageHeight)
        .padding(.bottom, 12)
    }

    private var middleCopy: Int { copies / 2 }

    private var loopItems: [CarouselLoopItem] {
        guard models.count > 1 else {
            return models.enumerated().map { index, model in
                CarouselLoopItem(id: model.id, model: model, frameIndex: index, copy: 0, index: index)
            }
        }
        return (0..<copies).flatMap { copy in
            models.enumerated().map { index, model in
                CarouselLoopItem(
                    id: "\(copy)-\(model.id)",
                    model: model,
                    frameIndex: index,
                    copy: copy,
                    index: index
                )
            }
        }
    }

    private func startID() -> String? {
        guard let first = models.first else { return nil }
        if models.count < 2 { return first.id }
        return "\(middleCopy)-\(first.id)"
    }

    private func placeInMiddle(proxy: ScrollViewProxy) {
        guard let start = startID() else { return }
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            centeredID = start
            proxy.scrollTo(start, anchor: .center)
        }
        DispatchQueue.main.async {
            withTransaction(transaction) {
                centeredID = start
                proxy.scrollTo(start, anchor: .center)
            }
            placed = true
            lastHapticWatchID = models.first?.id
            hapticsReady = true
        }
    }

    private func noteCenteredSlot(_ id: String?) {
        guard let id, let item = loopItems.first(where: { $0.id == id }) else { return }
        noteCenteredWatch(item.model.id)
    }

    private func noteVisibleCenter(offset: CGFloat, inset: CGFloat, viewportWidth: CGFloat) {
        let items = loopItems
        guard !items.isEmpty else { return }
        let stride = cardWidth + spacing
        let centerX = offset + viewportWidth / 2
        let firstCenter = inset + cardWidth / 2
        let raw = (centerX - firstCenter) / stride
        let index = min(max(Int(raw.rounded()), 0), items.count - 1)
        noteCenteredWatch(items[index].model.id)
    }

    private func noteCenteredWatch(_ watchID: String) {
        if !placed || !hapticsReady {
            lastHapticWatchID = watchID
            return
        }
        guard watchID != lastHapticWatchID else { return }
        lastHapticWatchID = watchID
        DuckHaptics.select()
    }

    private func recenter(proxy: ScrollViewProxy) {
        guard models.count > 1, let centeredID else { return }
        guard let item = loopItems.first(where: { $0.id == centeredID }) else { return }
        guard item.copy != middleCopy else { return }
        let target = "\(middleCopy)-\(item.model.id)"
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            self.centeredID = target
            proxy.scrollTo(target, anchor: .center)
        }
    }
}

private struct CarouselLoopItem: Identifiable {
    var id: String
    var model: WatchModel
    var frameIndex: Int
    var copy: Int
    var index: Int
}

/// Fires when the horizontal carousel stops, so a copy jump is never seen mid-scroll.
private struct HorizontalScrollIdle: UIViewRepresentable {
    var onIdle: () -> Void
    var onOffset: (CGFloat, CGFloat, CGFloat) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onIdle: onIdle, onOffset: onOffset)
    }

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        context.coordinator.attach(from: view)
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.onIdle = onIdle
        context.coordinator.onOffset = onOffset
        context.coordinator.attach(from: uiView)
    }

    final class Coordinator: NSObject {
        var onIdle: () -> Void
        var onOffset: (CGFloat, CGFloat, CGFloat) -> Void
        private weak var scroll: UIScrollView?
        private var link: CADisplayLink?
        private var lastOffset: CGFloat = .nan
        private var stableTicks = 0
        private var wasMoving = false

        init(onIdle: @escaping () -> Void, onOffset: @escaping (CGFloat, CGFloat, CGFloat) -> Void) {
            self.onIdle = onIdle
            self.onOffset = onOffset
        }

        func attach(from view: UIView) {
            DispatchQueue.main.async { [weak self, weak view] in
                guard let self, let view else { return }
                guard let found = view.enclosingHorizontalScrollView() else { return }
                if self.scroll === found, self.link != nil { return }
                self.scroll = found
                self.link?.invalidate()
                let link = CADisplayLink(target: self, selector: #selector(self.tick))
                link.add(to: .main, forMode: .common)
                self.link = link
            }
        }

        @objc private func tick() {
            guard let scroll else { return }
            let moving = scroll.isDragging || scroll.isDecelerating || scroll.isTracking
            let offset = scroll.contentOffset.x
            if moving {
                onOffset(offset, scroll.adjustedContentInset.left, scroll.bounds.width)
            }
            if moving || lastOffset.isNaN || abs(offset - lastOffset) > 0.5 {
                wasMoving = true
                stableTicks = 0
                lastOffset = offset
                return
            }
            stableTicks += 1
            if wasMoving && stableTicks >= 2 {
                wasMoving = false
                onIdle()
            }
        }

        deinit {
            link?.invalidate()
        }
    }
}

private extension UIView {
    func enclosingHorizontalScrollView() -> UIScrollView? {
        var current: UIView? = self
        while let view = current {
            if let scroll = view as? UIScrollView, scroll.contentSize.width > scroll.bounds.width + 1 {
                return scroll
            }
            current = view.superview
        }
        return nil
    }
}
