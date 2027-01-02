import SwiftUI
import UIKit

enum DuckChrome {
    static let logoSize: CGFloat = 36
    static let buttonSize: CGFloat = 44
    static let brandLeading: CGFloat = 20
    static let buttonTrailing: CGFloat = 16
    static let islandGap: CGFloat = 12

    static func buttonTop(safeAreaTop: CGFloat) -> CGFloat {
        let top = safeAreaTop > 0 ? safeAreaTop : 59
        // Island phones already clear the island with the top safe area.
        // Status-bar phones need the extra gap under the shorter inset.
        return top >= 54 ? top : top + islandGap
    }

    static func brandTop(safeAreaTop: CGFloat) -> CGFloat {
        buttonTop(safeAreaTop: safeAreaTop) + (buttonSize - logoSize) / 2
    }

    static func titleTop(safeAreaTop: CGFloat) -> CGFloat {
        buttonTop(safeAreaTop: safeAreaTop)
    }
}

/// Switches already have system haptics, so they must not call these.
@MainActor
enum DuckHaptics {
    private static let impact = UIImpactFeedbackGenerator(style: .light)
    private static let selection = UISelectionFeedbackGenerator()

    static func tap() {
        impact.impactOccurred()
        impact.prepare()
    }

    static func select() {
        selection.selectionChanged()
        selection.prepare()
    }
}

extension View {
    /// Pulling down at the top of the page opens search. iOS 17 has no scroll phases, so there only the button opens it.
    @ViewBuilder
    func duckPullToSearch() -> some View {
        if #available(iOS 18, *) {
            modifier(DuckPullToSearch())
        } else {
            self
        }
    }
}

@available(iOS 18, *)
private struct DuckPullToSearch: ViewModifier {
    @Environment(AppModel.self) private var app
    /// False while the page coasts or bounces, so catching a fast scroll or its bounce is not a new pull.
    @State private var resting = true
    /// True only while a finger drags a page that was resting at the top. Opening search uses it up.
    @State private var armed = false

    /// How far the page moves, not the finger. The page lags behind, so the finger travels about twice as far.
    private static let threshold: CGFloat = 64
    /// A page left this close to the top still looks like it is at the top.
    private static let slack: CGFloat = 12

    func body(content: Content) -> some View {
        content
            .onScrollPhaseChange { _, phase, context in
                switch phase {
                case .interacting:
                    let pulled = Self.pulled(context.geometry)
                    armed = resting && pulled >= -Self.slack && !app.searchPresented
                    app.pullingSearchOpen = armed
                    // A very fast pull can pass the threshold in its first step.
                    if pulled >= Self.threshold { open() }
                case .idle:
                    // A touch that catches the bounce also reports idle, with the page still pulled down.
                    resting = Self.pulled(context.geometry) <= 0.5
                    endPull()
                case .decelerating:
                    resting = false
                    endPull()
                case .animating:
                    // Tapping the tab of a page that is already at the top reports this and never goes idle again.
                    resting = true
                    endPull()
                default:
                    break
                }
            }
            .onScrollGeometryChange(for: Bool.self) { geometry in
                Self.pulled(geometry) >= Self.threshold
            } action: { _, passed in
                if passed { open() }
            }
            .onChange(of: app.searchPresented) { _, _ in
                // Starting a drag can close search by dropping the keyboard. That drag must not open it again.
                armed = false
            }
            // A page that is left while it coasts stops without reporting idle, and would refuse every pull after that.
            .onChange(of: app.selectedTab) { _, _ in restart() }
            .onAppear { restart() }
    }

    private func restart() {
        resting = true
        endPull()
    }

    private func endPull() {
        armed = false
        if app.pullingSearchOpen { app.pullingSearchOpen = false }
    }

    private func open() {
        guard armed else { return }
        armed = false
        @Bindable var app = app
        DuckSearchFieldStore.open($app.searchPresented)
    }

    private static func pulled(_ geometry: ScrollGeometry) -> CGFloat {
        -(geometry.contentOffset.y + geometry.contentInsets.top)
    }
}

private struct DuckSafeAreaTopKey: EnvironmentKey {
    static let defaultValue: CGFloat = 59
}

extension EnvironmentValues {
    var duckSafeAreaTop: CGFloat {
        get { self[DuckSafeAreaTopKey.self] }
        set { self[DuckSafeAreaTopKey.self] = newValue }
    }
}

struct DuckSafeAreaReader: UIViewRepresentable {
    @Binding var top: CGFloat

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        DispatchQueue.main.async {
            let value = uiView.window?.safeAreaInsets.top ?? 0
            if value > 0, abs(value - top) > 0.5 {
                top = value
            }
        }
    }
}

struct DuckPageTitle: View {
    var title: String
    @Environment(\.duckSafeAreaTop) private var safeAreaTop

    var body: some View {
        Text(title)
            .duckHeading(34, tracking: -0.8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: DuckChrome.buttonSize, alignment: .center)
            .padding(.leading, 20)
            .padding(.top, DuckChrome.titleTop(safeAreaTop: safeAreaTop))
            .accessibilityAddTraits(.isHeader)
    }
}

extension ToolbarContent {
    @ToolbarContentBuilder
    func duckHideSharedBackground() -> some ToolbarContent {
        if #available(iOS 26, *) {
            sharedBackgroundVisibility(.hidden)
        } else {
            self
        }
    }
}

struct DuckSearchButton: View {
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 20, weight: .medium))
                .foregroundStyle(DuckTheme.ink)
                .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .duckGlassCircle()
        .accessibilityLabel("Search")
    }
}

struct DuckPinnedSearchButton: View {
    var action: () -> Void
    @Environment(\.duckSafeAreaTop) private var safeAreaTop

    var body: some View {
        HStack {
            Spacer(minLength: 0)
            DuckSearchButton(action: action)
        }
        .padding(.top, DuckChrome.buttonTop(safeAreaTop: safeAreaTop))
        .padding(.trailing, DuckChrome.buttonTrailing)
    }
}

struct DuckGlassIconButton: View {
    var systemName: String
    var label: String
    var active: Bool = false
    var disabled: Bool = false
    var symbolSize: CGFloat = 20
    var circleSize: CGFloat = DuckChrome.buttonSize
    var touchSize: CGFloat? = nil
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.system(size: symbolSize, weight: .medium))
                .foregroundStyle(active ? DuckTheme.accentText : DuckTheme.ink)
                .frame(width: circleSize, height: circleSize)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .duckGlassCircle()
        .frame(width: touchSize ?? circleSize, height: touchSize ?? circleSize)
        .contentShape(Rectangle())
        .disabled(disabled)
        .opacity(disabled ? 0.45 : 1)
        .accessibilityLabel(label)
        .accessibilityAddTraits(active ? .isSelected : [])
    }
}

struct DuckGlassChip: View {
    var systemName: String
    var title: String
    var count: Int = 0
    var active: Bool = false
    var action: () -> Void

    var body: some View {
        Button {
            DuckHaptics.tap()
            action()
        } label: {
            HStack(spacing: 6) {
                Image(systemName: systemName)
                    .font(.system(size: 13, weight: .medium))
                Text(title)
                    .font(DuckTheme.sans(13, weight: .medium))
                if count > 0 {
                    Text("\(count)")
                        .font(DuckTheme.sans(13, weight: .medium))
                        .foregroundStyle(DuckTheme.muted)
                }
            }
            .foregroundStyle(active ? DuckTheme.accentText : DuckTheme.ink)
            .padding(.horizontal, 12)
            .frame(minHeight: 36)
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .duckGlassCapsule()
        .accessibilityLabel(count == 0 ? title : "\(title), \(count) on")
        .accessibilityAddTraits(active ? .isSelected : [])
    }
}

struct DuckGlassTextButton: View {
    var title: String
    var emphasized: Bool = false
    var disabled: Bool = false
    var action: () -> Void

    var body: some View {
        Button {
            DuckHaptics.tap()
            action()
        } label: {
            Text(title)
                .font(DuckTheme.sans(17, weight: emphasized ? .semibold : .medium))
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(1)
                .fixedSize()
                .padding(.horizontal, 20)
                .frame(minHeight: 48)
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .duckGlassCapsule()
        .disabled(disabled)
        .opacity(disabled ? 0.45 : 1)
    }
}
