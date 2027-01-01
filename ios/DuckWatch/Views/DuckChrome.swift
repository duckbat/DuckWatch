import SwiftUI

enum DuckChrome {
    static let logoSize: CGFloat = 36
    static let buttonSize: CGFloat = 54
    static let brandTop: CGFloat = 62
    static let brandLeading: CGFloat = 20
    static let buttonTop: CGFloat = 53
    static let buttonTrailing: CGFloat = 16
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

    var body: some View {
        HStack {
            Spacer(minLength: 0)
            DuckSearchButton(action: action)
        }
        .padding(.top, DuckChrome.buttonTop)
        .padding(.trailing, DuckChrome.buttonTrailing)
    }
}

struct DuckGlassIconButton: View {
    var systemName: String
    var label: String
    var active: Bool = false
    var disabled: Bool = false
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.system(size: 20, weight: .medium))
                .foregroundStyle(active ? DuckTheme.accentText : DuckTheme.ink)
                .frame(width: DuckChrome.buttonSize, height: DuckChrome.buttonSize)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .duckGlassCircle()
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
        Button(action: action) {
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
        Button(action: action) {
            Text(title)
                .font(DuckTheme.sans(16, weight: .medium))
                .foregroundStyle(emphasized ? DuckTheme.ink : DuckTheme.ink2)
                .padding(.horizontal, 16)
                .frame(minHeight: 36)
        }
        .buttonStyle(.plain)
        .duckGlassCapsule()
        .disabled(disabled)
        .opacity(disabled ? 0.45 : 1)
    }
}
