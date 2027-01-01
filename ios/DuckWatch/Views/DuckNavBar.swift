import SwiftUI

/// Header drawn inside a pushed page, so it slides with that page.
struct DuckPageHeader: View {
    var title: String
    var subtitle: String? = nil
    var largeTitle: Bool = false
    var favoriteID: String? = nil
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                backButton
                Spacer(minLength: 8)
                if !largeTitle {
                    titleBlock
                        .frame(maxWidth: .infinity)
                }
                Spacer(minLength: 8)
                trailing
            }
            .padding(.horizontal, 16)
            .frame(minHeight: 45)

            if largeTitle {
                Text(title)
                    .duckPageTitle(34)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .padding(.horizontal, 16)
                    .padding(.top, 13)
                    .padding(.bottom, 8)
                    .accessibilityAddTraits(.isHeader)
            }
        }
        .frame(maxWidth: .infinity)
        .background(DuckTheme.page)
        .accessibilityElement(children: .contain)
    }

    private var backButton: some View {
        Button {
            dismiss()
        } label: {
            DuckBackChevron()
                .stroke(DuckTheme.ink, style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round))
                .frame(width: 7.4, height: 14.4)
                // Chevron weight sits toward the open side, so nudge it onto the circle's centre.
                .offset(x: -1.5)
                .frame(width: 45, height: 45)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .duckGlassCircle()
        .accessibilityLabel("Back")
    }

    @ViewBuilder
    private var titleBlock: some View {
        if let subtitle {
            VStack(spacing: 0) {
                Text(title)
                    .font(.caption)
                    .foregroundStyle(DuckTheme.ink2)
                    .lineLimit(1)
                Text(subtitle)
                    .font(.headline)
                    .foregroundStyle(DuckTheme.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            }
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isHeader)
        } else {
            Text(title)
                .font(.headline)
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .accessibilityAddTraits(.isHeader)
        }
    }

    @ViewBuilder
    private var trailing: some View {
        if let favoriteID {
            DuckGlassIconButton(
                systemName: app.isFavorite(favoriteID) ? "heart.fill" : "heart",
                label: app.isFavorite(favoriteID) ? "Remove favourite" : "Add favourite",
                symbolSize: 18,
                circleSize: 45,
                touchSize: 45
            ) {
                app.toggleFavorite(favoriteID)
            }
        } else {
            Color.clear.frame(width: 45, height: 45)
        }
    }
}

/// Stroke matched to the search close X, lighter than the system back chevron.
struct DuckBackChevron: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.maxX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.minX, y: rect.midY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        return path
    }
}

extension View {
    /// Hides the system bar and puts this page's own header above its content.
    func duckPageHeader(
        title: String,
        subtitle: String? = nil,
        largeTitle: Bool = false,
        favoriteID: String? = nil
    ) -> some View {
        modifier(DuckPageHeaderModifier(
            title: title,
            subtitle: subtitle,
            largeTitle: largeTitle,
            favoriteID: favoriteID
        ))
    }
}

private struct DuckPageHeaderModifier: ViewModifier {
    var title: String
    var subtitle: String?
    var largeTitle: Bool
    var favoriteID: String?

    func body(content: Content) -> some View {
        content
            .toolbar(.hidden, for: .navigationBar)
            .navigationBarBackButtonHidden(true)
            .navigationTitle(subtitle ?? title)
            .safeAreaInset(edge: .top, spacing: 0) {
                DuckPageHeader(
                    title: title,
                    subtitle: subtitle,
                    largeTitle: largeTitle,
                    favoriteID: favoriteID
                )
            }
            .background { DuckInteractivePopEnabler() }
    }
}
