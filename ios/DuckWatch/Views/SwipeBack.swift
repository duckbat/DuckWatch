import SwiftUI
import UIKit

/// Left-edge back, matching the system swipe. Stack pages keep the native pop.
/// Tab roots and an open search field use the same edge so a drag on the carousel still scrolls.
struct DuckSwipeBackInstaller: UIViewRepresentable {
    var searchOpen: Bool
    var stackOpen: Bool
    var canPopTab: Bool
    var reduceMotion: Bool
    var onCloseSearch: () -> Void
    var onPopStack: () -> Void
    var onBeganTabBack: () -> Void
    var onEndedTabBack: (_ commit: Bool) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        context.coordinator.attach(from: view)
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        let coordinator = context.coordinator
        coordinator.searchOpen = searchOpen
        coordinator.stackOpen = stackOpen
        coordinator.canPopTab = canPopTab
        coordinator.onPopStack = onPopStack
        coordinator.reduceMotion = reduceMotion
        coordinator.onCloseSearch = onCloseSearch
        coordinator.onBeganTabBack = onBeganTabBack
        coordinator.onEndedTabBack = onEndedTabBack
        coordinator.attach(from: uiView)
        DuckInteractivePop.enable(from: uiView)
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var searchOpen = false
        var stackOpen = false
        var canPopTab = false
        var reduceMotion = false
        var onCloseSearch: () -> Void = {}
        var onPopStack: () -> Void = {}
        var onBeganTabBack: () -> Void = {}
        var onEndedTabBack: (_ commit: Bool) -> Void = { _ in }

        private weak var window: UIWindow?
        private var recognizer: UIScreenEdgePanGestureRecognizer?
        private var overlay: DuckSwipeBackOverlay?
        private var mode: Mode = .none
        private var width: CGFloat = 1

        private enum Mode {
            case none, closeSearch, popStack, tabBack
        }

        func attach(from view: UIView) {
            DispatchQueue.main.async { [weak self, weak view] in
                guard let self, let window = view?.window else { return }
                DuckInteractivePop.enable(from: window)
                if self.window === window, self.recognizer != nil { return }
                self.detach()
                let pan = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(self.handle(_:)))
                pan.edges = .left
                pan.delegate = self
                pan.cancelsTouchesInView = true
                window.addGestureRecognizer(pan)
                self.window = window
                self.recognizer = pan
            }
        }

        func detach() {
            overlay?.removeFromSuperview()
            overlay = nil
            if let recognizer, let window {
                window.removeGestureRecognizer(recognizer)
            }
            recognizer = nil
            window = nil
            mode = .none
        }

        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard let window else { return false }
            if DuckInteractivePop.isPresenting(window.rootViewController) { return false }
            if searchOpen { return true }
            if stackIsOpen(in: window) {
                // The system edge pop owns a pushed page when that gesture is alive.
                return !DuckInteractivePop.frontStackCanPop(in: window)
            }
            return canPopTab
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            false
        }

        @objc private func handle(_ gesture: UIScreenEdgePanGestureRecognizer) {
            guard let window else { return }
            let translation = max(0, gesture.translation(in: window).x)
            let velocity = gesture.velocity(in: window).x
            width = max(window.bounds.width, 1)

            switch gesture.state {
            case .began:
                if searchOpen {
                    mode = .closeSearch
                } else if stackIsOpen(in: window) {
                    mode = .popStack
                } else if canPopTab {
                    mode = .tabBack
                    // With Reduce Motion nothing slides, so the page only changes once the swipe is completed.
                    if !reduceMotion {
                        overlay = DuckSwipeBackOverlay.cover(window)
                        withoutTabFade(in: window) { onBeganTabBack() }
                    }
                } else {
                    mode = .none
                }
            case .changed:
                if mode == .tabBack {
                    overlay?.move(translation: translation, width: width)
                }
            case .ended, .cancelled, .failed:
                finish(translation: translation, velocity: velocity, cancelled: gesture.state != .ended)
            default:
                break
            }
        }

        private func finish(translation: CGFloat, velocity: CGFloat, cancelled: Bool) {
            let current = mode
            mode = .none
            let commit = !cancelled && (translation > width * 0.35 || velocity > 800)
            switch current {
            case .closeSearch:
                overlay?.removeFromSuperview()
                overlay = nil
                if commit { onCloseSearch() }
            case .popStack:
                overlay?.removeFromSuperview()
                overlay = nil
                if commit {
                    if let window, DuckInteractivePop.popFront(in: window) { return }
                    onPopStack()
                }
            case .tabBack:
                guard let slide = overlay else {
                    if commit {
                        onBeganTabBack()
                        onEndedTabBack(true)
                    }
                    return
                }
                overlay = nil
                if commit {
                    onEndedTabBack(true)
                    slide.finish(commit: true, width: width)
                } else {
                    if let window {
                        withoutTabFade(in: window) { onEndedTabBack(false) }
                    } else {
                        onEndedTabBack(false)
                    }
                    slide.finish(commit: false, width: width)
                }
            case .none:
                overlay?.removeFromSuperview()
                overlay = nil
            }
        }

        /// The tab view cross-fades its pages even in a transaction without animations,
        /// which would show the page being left behind itself.
        private func withoutTabFade(in window: UIWindow, _ change: () -> Void) {
            UIView.performWithoutAnimation {
                change()
                window.layoutIfNeeded()
            }
        }

        private func stackIsOpen(in window: UIWindow) -> Bool {
            DuckInteractivePop.frontStackCount(in: window) > 1 || stackOpen
        }

        deinit {
            detach()
        }
    }
}

/// Turns the navigation controller's edge pop back on. Hiding the bar on a tab root switches it off.
struct DuckInteractivePopEnabler: UIViewRepresentable {
    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        DispatchQueue.main.async {
            DuckInteractivePop.enable(from: uiView)
        }
    }
}

@MainActor
enum DuckInteractivePop {
    private static let delegate = Delegate()

    static func enable(from view: UIView) {
        for navigation in navigations(from: view) {
            guard let pop = navigation.interactivePopGestureRecognizer else { continue }
            pop.isEnabled = true
            pop.delegate = delegate
        }
    }

    static func frontStackCount(in window: UIWindow) -> Int {
        frontNavigation(in: window)?.viewControllers.count ?? 0
    }

    static func frontStackCanPop(in window: UIWindow) -> Bool {
        guard let navigation = frontNavigation(in: window) else { return false }
        guard navigation.viewControllers.count > 1 else { return false }
        guard let pop = navigation.interactivePopGestureRecognizer else { return false }
        return pop.isEnabled
    }

    @discardableResult
    static func popFront(in window: UIWindow) -> Bool {
        guard let navigation = frontNavigation(in: window), navigation.viewControllers.count > 1 else { return false }
        navigation.popViewController(animated: true)
        return true
    }

    private static func frontNavigation(in window: UIWindow) -> UINavigationController? {
        let point = CGPoint(x: window.bounds.midX, y: window.bounds.midY)
        var responder: UIResponder? = window.hitTest(point, with: nil)
        while let current = responder {
            if let navigation = current as? UINavigationController {
                return navigation
            }
            if let controller = current as? UIViewController, let navigation = controller.navigationController {
                return navigation
            }
            responder = current.next
        }
        return nil
    }

    private static func navigations(from view: UIView) -> [UINavigationController] {
        let root = view.window?.rootViewController ?? (view as? UIWindow)?.rootViewController
        var found: [UINavigationController] = []
        collect(from: root, into: &found)
        return found
    }

    private static func collect(from controller: UIViewController?, into found: inout [UINavigationController]) {
        guard let controller else { return }
        if let navigation = controller as? UINavigationController {
            found.append(navigation)
        }
        for child in controller.children {
            collect(from: child, into: &found)
        }
        if let presented = controller.presentedViewController {
            collect(from: presented, into: &found)
        }
    }

    static func isPresenting(_ controller: UIViewController?) -> Bool {
        guard let controller else { return false }
        if controller.presentedViewController != nil { return true }
        return controller.children.contains { isPresenting($0) }
    }

    private final class Delegate: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            var responder: UIResponder? = gestureRecognizer.view
            while let current = responder {
                if let navigation = current as? UINavigationController {
                    return navigation.viewControllers.count > 1
                }
                responder = current.next
            }
            return false
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldBeRequiredToFailBy otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            otherGestureRecognizer is UIPanGestureRecognizer
        }
    }
}

/// Covers the window with the page being left, then slides it off like a navigation pop.
private final class DuckSwipeBackOverlay: UIView {
    private let imageView = UIImageView()
    private let dim = UIView()

    static func cover(_ window: UIWindow) -> DuckSwipeBackOverlay? {
        let overlay = DuckSwipeBackOverlay(frame: window.bounds)
        overlay.isUserInteractionEnabled = false
        overlay.backgroundColor = .clear

        overlay.dim.frame = window.bounds
        overlay.dim.backgroundColor = UIColor.black.withAlphaComponent(0.12)
        overlay.addSubview(overlay.dim)

        let renderer = UIGraphicsImageRenderer(bounds: window.bounds)
        let image = renderer.image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
        }
        overlay.imageView.image = image
        overlay.imageView.frame = window.bounds
        overlay.imageView.layer.shadowColor = UIColor.black.cgColor
        overlay.imageView.layer.shadowOpacity = 0.18
        overlay.imageView.layer.shadowRadius = 8
        overlay.imageView.layer.shadowOffset = CGSize(width: -2, height: 0)
        overlay.addSubview(overlay.imageView)

        window.addSubview(overlay)
        return overlay
    }

    func move(translation: CGFloat, width: CGFloat) {
        let x = min(max(translation, 0), width)
        imageView.frame.origin.x = x
        dim.alpha = 1 - (x / max(width, 1))
    }

    func finish(commit: Bool, width: CGFloat) {
        UIView.animate(withDuration: 0.28, delay: 0, options: [.curveEaseOut, .beginFromCurrentState]) {
            if commit {
                self.imageView.frame.origin.x = width
                self.dim.alpha = 0
            } else {
                self.imageView.frame.origin.x = 0
                self.dim.alpha = 1
            }
        } completion: { _ in
            self.removeFromSuperview()
        }
    }
}
