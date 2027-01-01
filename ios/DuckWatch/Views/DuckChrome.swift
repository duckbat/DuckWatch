import SwiftUI
import UIKit

enum DuckChrome {
    static let logoSize: CGFloat = 36
    static let buttonSize: CGFloat = 54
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

/// Switches and pull to refresh already have system haptics, so they must not call these.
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

struct DuckLogoMark: View {
    var body: some View {
        Image("Logo")
            .resizable()
            .scaledToFit()
            .frame(width: DuckChrome.logoSize, height: DuckChrome.logoSize)
            .accessibilityLabel("DuckWatch")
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
