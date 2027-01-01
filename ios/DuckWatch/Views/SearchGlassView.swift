import Accelerate
import SwiftUI
import UIKit

/// Search button, field and close button as real glass views. Every part of the motion is a Core Animation
/// animation, so the render server keeps it running while the main thread loads the keyboard or updates SwiftUI.
final class DuckSearchGlassView: UIView {
    let field = UITextField()
    var onOpen: () -> Void = {}
    var onClose: () -> Void = {}
    var onClear: () -> Void = {}
    private(set) var isOpen = false

    /// With Reduce Motion the pill stays in its open place and only fades, and the circle is the search button.
    var reduceMotion = false {
        didSet { if oldValue != reduceMotion { settle() } }
    }

    private static let button = DuckChrome.buttonSize
    private static let restGap: CGFloat = 12
    /// Under `restGap`, so the open field and close button rest apart, but close enough that a held close button,
    /// which grows by 8 pt on each side, reaches the field with a neck.
    private static let blendDistance: CGFloat = 10
    private static let textLeading: CGFloat = 40
    private static let placeholder = "Brand, model or reference"

    private let stage: UIVisualEffectView
    private let pill = SearchGlassShape()
    private let circle = SearchGlassShape()
    private let clip = UIView()
    private let pillIcon = UIImageView()
    private let circleIcon = UIImageView()
    private let words = SearchBlurFadeView(blur: 5)
    private let cross = SearchBlurFadeView(blur: 4)
    private let clearButton = UIButton(type: .custom)
    private let openButton = UIButton(type: .custom)
    private let circleButton = UIButton(type: .custom)
    private var closingText = ""
    private var laidOutWidth: CGFloat = 0
    private var moveCount = 0

    override init(frame: CGRect) {
        if #available(iOS 26, *) {
            let container = UIGlassContainerEffect()
            container.spacing = Self.blendDistance
            stage = UIVisualEffectView(effect: container)
        } else {
            stage = UIVisualEffectView(effect: nil)
        }
        super.init(frame: frame)
        build()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    private func build() {
        let ink = UIColor(DuckTheme.ink)
        // The magnifier and the cross come out equally wide and equally heavy.
        let magnifier = UIImage.SymbolConfiguration(pointSize: 18, weight: .semibold)
        let symbol = UIImage.SymbolConfiguration(pointSize: 20, weight: .medium)
        addSubview(stage)
        circle.add(to: stage.contentView)
        pill.add(to: stage.contentView)

        clip.layer.cornerRadius = Self.button / 2
        clip.clipsToBounds = true
        clip.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        clip.frame = pill.contentView.bounds
        pill.contentView.addSubview(clip)

        for icon in [pillIcon, circleIcon] {
            icon.image = UIImage(systemName: "magnifyingglass", withConfiguration: magnifier)
            icon.tintColor = ink
            icon.contentMode = .center
        }
        let crossImage = UIImage(systemName: "xmark", withConfiguration: symbol)?.withTintColor(ink, renderingMode: .alwaysOriginal)
        cross.show(image: crossImage, in: CGSize(width: Self.button, height: Self.button))

        field.borderStyle = .none
        field.backgroundColor = .clear
        field.font = UIFont(name: "Inter-Regular", size: 16)
        field.textColor = ink
        field.tintColor = UIColor(DuckTheme.accentText)
        field.returnKeyType = .search
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.accessibilityIdentifier = "DuckSearchField"
        field.accessibilityLabel = "Search field"
        field.addAction(UIAction { [weak self] _ in self?.textChanged() }, for: .editingChanged)

        let palette = UIImage.SymbolConfiguration(paletteColors: [.white, ink])
            .applying(UIImage.SymbolConfiguration(pointSize: 18))
        clearButton.setImage(UIImage(systemName: "xmark.circle.fill", withConfiguration: palette), for: .normal)
        clearButton.accessibilityLabel = "Clear text"
        clearButton.addAction(UIAction { [weak self] _ in self?.onClear() }, for: .touchUpInside)
        openButton.accessibilityLabel = "Search"
        openButton.addAction(UIAction { [weak self] _ in self?.onOpen() }, for: .touchUpInside)
        circleButton.addAction(UIAction { [weak self] _ in
            guard let self else { return }
            isOpen ? onClose() : onOpen()
        }, for: .touchUpInside)

        for view in [pillIcon, words, field, clearButton, openButton] { clip.addSubview(view) }
        for view in [circleIcon, cross, circleButton] { circle.contentView.addSubview(view) }
        settle()
        registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (view: Self, _) in
            view.drawWords()
        }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        guard bounds.width != laidOutWidth else { return }
        laidOutWidth = bounds.width
        let button = Self.button
        let fieldWidth = openPill.width
        stage.frame = bounds
        pillIcon.frame = CGRect(x: 0, y: 0, width: button, height: button)
        openButton.frame = pillIcon.frame
        circleIcon.frame = pillIcon.frame
        cross.frame = pillIcon.frame
        circleButton.frame = pillIcon.frame
        words.frame = CGRect(x: Self.textLeading, y: 0, width: max(0, fieldWidth - Self.textLeading - 16), height: button)
        field.frame = CGRect(x: Self.textLeading, y: 0, width: max(0, fieldWidth - Self.textLeading - button), height: button)
        clearButton.frame = CGRect(x: fieldWidth - button, y: 0, width: button, height: button)
        circle.place(CGRect(x: max(0, bounds.width - button), y: 0, width: button, height: button))
        drawWords()
        settle()
    }

    /// Only the glass takes touches. The page and the tap that closes search stay reachable around it.
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        return hit === self || hit === stage || hit === stage.contentView ? nil : hit
    }

    private var openPill: CGRect {
        let width = max(Self.button, bounds.width - Self.button - Self.restGap)
        return CGRect(x: 0, y: 0, width: width, height: Self.button)
    }

    private var closedPill: CGRect {
        CGRect(x: max(0, bounds.width - Self.button), y: 0, width: Self.button, height: Self.button)
    }

    // MARK: Motion

    /// For a bar that appears already open. It has nothing to open from, so it only takes its place.
    func appear(open: Bool) {
        isOpen = open
        drawWords()
        settle()
    }

    /// For a picture of the bar on a page that is fading out.
    func copyLook(of other: DuckSearchGlassView) {
        isUserInteractionEnabled = false
        accessibilityElementsHidden = true
        frame = other.frame
        reduceMotion = other.reduceMotion
        field.text = other.field.text
        layoutIfNeeded()
        appear(open: other.isOpen)
    }

    func move(open: Bool) {
        guard open != isOpen else { return }
        isOpen = open
        moveCount += 1
        let move = moveCount
        closingText = open ? "" : (field.text ?? "")
        drawWords()
        DuckSearchMarkView.setHidden(open, reduceMotion: reduceMotion)
        updateControls()

        if reduceMotion {
            fadePill()
        } else {
            circle.isHidden = false
            let target = open ? openPill : closedPill
            if open {
                // The left edge leads and the right edge trails, which forms the neck before the close button.
                // UIKit adds the two springs together, so each edge keeps its own, also when reversed halfway.
                let leftOnly = CGRect(x: target.minX, y: 0, width: pill.target.maxX - target.minX, height: Self.button)
                spring(0.34, bounce: 0.26) { self.pill.place(leftOnly) }
                spring(0.46, bounce: 0) { self.pill.place(target) }
            } else {
                spring(0.30, bounce: 0) { self.pill.place(target) } completion: {
                    // A second circle under the resting button would stay put while a held button grows.
                    if move == self.moveCount { self.circle.isHidden = true }
                }
            }
            pill.requestFullFrameRate(for: 0.6)
        }
        words.set(shown: open, reduceMotion: reduceMotion)
        cross.set(shown: open, reduceMotion: reduceMotion)
        showField(animated: true)
    }

    private func spring(_ duration: TimeInterval, bounce: CGFloat, _ changes: @escaping () -> Void, completion: (() -> Void)? = nil) {
        UIView.animate(
            springDuration: duration,
            bounce: bounce,
            options: [.allowUserInteraction, .beginFromCurrentState],
            animations: changes
        ) { _ in completion?() }
    }

    private func fadePill() {
        UIView.animate(withDuration: 0.2, delay: 0, options: [.allowUserInteraction, .beginFromCurrentState, .curveEaseInOut]) {
            self.pill.setGlass(visible: self.isOpen)
            self.pillIcon.alpha = self.isOpen ? 1 : 0
            self.circleIcon.alpha = self.isOpen ? 0 : 1
        }
    }

    /// Puts everything in its resting place without animation.
    private func settle() {
        UIView.performWithoutAnimation {
            pill.place(isOpen || reduceMotion ? openPill : closedPill)
            pill.setGlass(visible: isOpen || !reduceMotion)
            pillIcon.alpha = isOpen || !reduceMotion ? 1 : 0
            circleIcon.alpha = reduceMotion && !isOpen ? 1 : 0
            circle.isHidden = !isOpen && !reduceMotion
            words.set(shown: isOpen, reduceMotion: reduceMotion, animated: false)
            cross.set(shown: isOpen, reduceMotion: reduceMotion, animated: false)
            showField(animated: false)
            updateControls()
        }
    }

    private func updateControls() {
        openButton.isHidden = isOpen || reduceMotion
        pill.isUserInteractionEnabled = isOpen || !reduceMotion
        field.accessibilityElementsHidden = !isOpen
        field.isAccessibilityElement = isOpen
        circleButton.accessibilityLabel = isOpen ? "Close search" : "Search"
        updateClearButton()
    }

    // MARK: Text

    func textChanged() {
        let typed = !(field.text ?? "").isEmpty
        if isOpen {
            words.isHidden = typed
            if typed { showField(animated: false) }
        }
        UIView.animate(withDuration: 0.12, delay: 0, options: [.allowUserInteraction, .beginFromCurrentState, .curveEaseOut]) {
            self.updateClearButton()
        }
    }

    private func updateClearButton() {
        let shown = isOpen && !(field.text ?? "").isEmpty
        clearButton.alpha = shown ? 1 : 0
        clearButton.isUserInteractionEnabled = shown
        clearButton.isAccessibilityElement = shown
    }

    private func showField(animated: Bool) {
        field.layer.removeAnimation(forKey: "opacity")
        guard isOpen, animated else {
            field.alpha = isOpen ? 1 : 0
            return
        }
        // The caret waits until the placeholder has stopped moving. Words already in the field have no placeholder to wait for.
        let delay = reduceMotion || !(field.text ?? "").isEmpty ? 0.14 : 0.38
        UIView.animate(withDuration: 0.12, delay: delay, options: [.allowUserInteraction, .curveEaseOut]) {
            self.field.alpha = 1
        }
    }

    /// Closing clears the query at once. The words stay here so they can fade with the pill.
    private func drawWords() {
        let label = UILabel()
        let font = UIFont(name: "Inter-Regular", size: 16) ?? .systemFont(ofSize: 16)
        label.font = UIFontMetrics(forTextStyle: .body).scaledFont(for: font, compatibleWith: traitCollection)
        label.text = closingText.isEmpty ? Self.placeholder : closingText
        label.textColor = UIColor(closingText.isEmpty ? DuckTheme.muted : DuckTheme.ink)
        words.show(label: label)
        words.isHidden = isOpen && !(field.text ?? "").isEmpty
    }
}

/// One piece of glass. Before iOS 26 it is frosted material with the same edge and shadow as the other buttons.
private final class SearchGlassShape: UIVisualEffectView {
    private(set) var target = CGRect.zero
    private var shadow: UIImageView?

    init() {
        super.init(effect: nil)
        setGlass(visible: true)
        if #available(iOS 26, *) {
            cornerConfiguration = .capsule()
        } else {
            layer.cornerRadius = DuckChrome.buttonSize / 2
            clipsToBounds = true
            layer.borderColor = UIColor.white.withAlphaComponent(0.7).cgColor
            layer.borderWidth = 0.5
            shadow = UIImageView(image: Self.shadowImage)
        }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override var isHidden: Bool {
        didSet { shadow?.isHidden = isHidden }
    }

    func add(to view: UIView) {
        if let shadow { view.addSubview(shadow) }
        view.addSubview(self)
    }

    /// Sets bounds and centre, because glass scales itself while it is held and `frame` is undefined then.
    func place(_ rect: CGRect) {
        target = rect
        bounds.size = rect.size
        center = CGPoint(x: rect.midX, y: rect.midY)
        shadow?.frame = rect.insetBy(dx: -Self.shadowReach, dy: -Self.shadowReach)
    }

    func setGlass(visible: Bool) {
        if #available(iOS 26, *) {
            let glass = UIGlassEffect(style: .regular)
            glass.isInteractive = true
            effect = visible ? glass : nil
        } else {
            effect = visible ? UIBlurEffect(style: .systemUltraThinMaterial) : nil
            layer.borderWidth = visible ? 0.5 : 0
            shadow?.alpha = visible ? 1 : 0
        }
    }

    /// `UIView` springs cannot ask for a frame rate. This adds nothing to the position, but asks for 120 Hz while it runs.
    func requestFullFrameRate(for duration: TimeInterval) {
        let hint = CABasicAnimation(keyPath: "position.x")
        hint.isAdditive = true
        hint.fromValue = 0
        hint.toValue = 0
        hint.duration = duration
        hint.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
        layer.add(hint, forKey: "duckFullFrameRate")
    }

    private static let shadowReach: CGFloat = 24

    /// A stretchable shadow with the capsule cut out, so its width can animate without redrawing.
    private static let shadowImage: UIImage = {
        let side = DuckChrome.buttonSize
        let size = CGSize(width: side + 2 * shadowReach, height: side + 2 * shadowReach)
        let shape = UIBezierPath(ovalIn: CGRect(x: shadowReach, y: shadowReach, width: side, height: side))
        let image = UIGraphicsImageRenderer(size: size).image { context in
            let outside = UIBezierPath(rect: CGRect(origin: .zero, size: size))
            outside.append(shape)
            outside.usesEvenOddFillRule = true
            outside.addClip()
            context.cgContext.setShadow(offset: CGSize(width: 0, height: 2), blur: 16, color: UIColor.black.withAlphaComponent(0.08).cgColor)
            UIColor.black.setFill()
            shape.fill()
        }
        let cap = size.width / 2 - 0.5
        return image.resizableImage(withCapInsets: UIEdgeInsets(top: cap, left: cap, bottom: cap, right: cap), resizingMode: .stretch)
    }()
}

/// Fades a picture in from blurred to sharp. iOS has no public animated blur for a layer, and SwiftUI's runs on the
/// main thread, so this cross-fades between a sharp picture and one that was blurred beforehand.
final class SearchBlurFadeView: UIView {
    private let sharp = UIImageView()
    private let soft = UIImageView()
    private let blur: CGFloat
    private var showDelay = 0.09
    private var showDuration = 0.16
    private var hideDuration = 0.14

    init(blur: CGFloat) {
        self.blur = blur
        super.init(frame: .zero)
        isUserInteractionEnabled = false
        soft.alpha = 0
        addSubview(soft)
        addSubview(sharp)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    func setTiming(showDelay: Double, showDuration: Double, hideDuration: Double) {
        self.showDelay = showDelay
        self.showDuration = showDuration
        self.hideDuration = hideDuration
    }

    func show(image: UIImage?, in size: CGSize) {
        guard let image, size.width > 0, size.height > 0 else { return }
        draw(size: size) { _ in
            image.draw(at: CGPoint(x: (size.width - image.size.width) / 2, y: (size.height - image.size.height) / 2))
        }
    }

    func show(label: UILabel) {
        guard bounds.width > 0, bounds.height > 0 else { return }
        label.frame = bounds
        draw(size: bounds.size) { label.layer.render(in: $0) }
    }

    private func draw(size: CGSize, _ content: (CGContext) -> Void) {
        let margin = (blur * 3).rounded(.up)
        let canvas = CGRect(x: -margin, y: -margin, width: size.width + 2 * margin, height: size.height + 2 * margin)
        let picture = UIGraphicsImageRenderer(bounds: canvas).image { content($0.cgContext) }
        sharp.image = picture
        soft.image = picture.duckBlurred(radius: blur)
        sharp.frame = canvas
        soft.frame = canvas
    }

    func set(shown: Bool, reduceMotion: Bool, animated: Bool = true) {
        guard animated else {
            sharp.layer.removeAllAnimations()
            soft.layer.removeAllAnimations()
            sharp.alpha = shown ? 1 : 0
            return
        }
        let total = shown ? showDelay + showDuration : hideDuration
        let options: UIView.AnimationOptions = [.beginFromCurrentState, .curveEaseOut]
        if reduceMotion {
            soft.layer.removeAnimation(forKey: "soft")
            UIView.animate(withDuration: total, delay: 0, options: options) { self.sharp.alpha = shown ? 1 : 0 }
            return
        }
        let now = soft.layer.presentation()?.opacity ?? 0
        let pulse = CAKeyframeAnimation(keyPath: "opacity")
        pulse.values = [now, 1, 0]
        pulse.keyTimes = [0, 0.4, 1]
        pulse.duration = total
        pulse.timingFunctions = [CAMediaTimingFunction(name: .easeOut), CAMediaTimingFunction(name: .easeInEaseOut)]
        soft.layer.add(pulse, forKey: "soft")
        UIView.animate(
            withDuration: shown ? showDuration : hideDuration * 0.6,
            delay: shown ? showDelay : 0,
            options: options
        ) { self.sharp.alpha = shown ? 1 : 0 }
    }
}

private extension UIImage {
    /// Three box blurs, which look the same as a Gaussian blur and need no GPU context at launch.
    func duckBlurred(radius: CGFloat) -> UIImage? {
        guard let source = cgImage else { return nil }
        let width = source.width, height = source.height, rowBytes = width * 4
        let info = CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
              let front = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: rowBytes, space: space, bitmapInfo: info),
              let back = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: rowBytes, space: space, bitmapInfo: info)
        else { return nil }
        front.draw(source, in: CGRect(x: 0, y: 0, width: width, height: height))
        var a = vImage_Buffer(data: front.data, height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: rowBytes)
        var b = vImage_Buffer(data: back.data, height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: rowBytes)
        let kernel = UInt32(radius * scale * 3 * sqrt(2 * .pi) / 4 + 0.5) | 1
        let flags = vImage_Flags(kvImageEdgeExtend)
        vImageBoxConvolve_ARGB8888(&a, &b, nil, 0, 0, kernel, kernel, nil, flags)
        vImageBoxConvolve_ARGB8888(&b, &a, nil, 0, 0, kernel, kernel, nil, flags)
        vImageBoxConvolve_ARGB8888(&a, &b, nil, 0, 0, kernel, kernel, nil, flags)
        return back.makeImage().map { UIImage(cgImage: $0, scale: scale, orientation: .up) }
    }
}

/// The duck on Home and Search. It leaves quickly when search opens and returns from blur to sharp when it closes,
/// together with the glass and not after the next SwiftUI update.
struct DuckSearchMark: UIViewRepresentable {
    var presented: Bool
    var reduceMotion: Bool

    func makeUIView(context: Context) -> DuckSearchMarkView {
        let view = DuckSearchMarkView()
        view.setHidden(presented, reduceMotion: reduceMotion, animated: false)
        return view
    }

    func updateUIView(_ view: DuckSearchMarkView, context: Context) {
        // The glass has usually done this already. Waiting a turn keeps the fade when a list updates its rows without animation.
        DispatchQueue.main.async { view.setHidden(presented, reduceMotion: reduceMotion, animated: true) }
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: DuckSearchMarkView, context: Context) -> CGSize? {
        CGSize(width: DuckChrome.logoSize, height: DuckChrome.logoSize)
    }
}

final class DuckSearchMarkView: UIView {
    private static let all = NSHashTable<DuckSearchMarkView>.weakObjects()
    private let fade = SearchBlurFadeView(blur: 5)
    private var away = false

    init() {
        super.init(frame: .zero)
        let side = DuckChrome.logoSize
        fade.setTiming(showDelay: 0.06, showDuration: 0.19, hideDuration: 0.08)
        let logo = UIImage(named: "Logo").map { logo in
            UIGraphicsImageRenderer(size: CGSize(width: side, height: side)).image { _ in
                let scale = min(side / logo.size.width, side / logo.size.height)
                let size = CGSize(width: logo.size.width * scale, height: logo.size.height * scale)
                logo.draw(in: CGRect(x: (side - size.width) / 2, y: (side - size.height) / 2, width: size.width, height: size.height))
            }
        }
        fade.show(image: logo, in: CGSize(width: side, height: side))
        addSubview(fade)
        isUserInteractionEnabled = false
        isAccessibilityElement = true
        accessibilityTraits = .image
        accessibilityLabel = "DuckWatch"
        Self.all.add(self)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    static func setHidden(_ hidden: Bool, reduceMotion: Bool) {
        for mark in all.allObjects { mark.setHidden(hidden, reduceMotion: reduceMotion, animated: true) }
    }

    func setHidden(_ hidden: Bool, reduceMotion: Bool, animated: Bool) {
        guard hidden != away else { return }
        away = hidden
        isAccessibilityElement = !hidden
        fade.set(shown: !hidden, reduceMotion: reduceMotion, animated: animated)
    }
}
