import SwiftUI

/// The framed favourites. Every card stays the same view in the grid and in the piles, so it can fly from one to the
/// other and turn back halfway. Touches on a pile go to clear views above it, because the row scrolls and the cards do not.
struct FavoritesWallView: View {
    var watches: [WatchModel]
    var width: CGFloat
    var stacked: Bool
    @Binding var open: String?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.displayScale) private var displayScale
    @State private var wanted: FavoritesPlan.Arrangement
    @State private var shown: FavoritesPlan.Arrangement
    @State private var front: String?
    @State private var heights: [String: CGFloat] = [:]
    @State private var mounted: Set<String> = []
    @State private var scroll = PileScroll()
    @State private var flying = false
    @State private var staggered = false
    @State private var landing: Task<Void, Never>?
    @State private var veil = 0.0
    /// The piles the veil covers. Nil covers everything.
    @State private var veiled: Set<String>?
    @State private var veiling = false
    @AccessibilityFocusState private var focused: String?

    /// The frame picture hangs its shadow 8% of the card width past each side. 16 pt keeps that shadow on screen.
    static let sideMargin: CGFloat = 16
    private static let firstMounted = 6

    init(watches: [WatchModel], width: CGFloat, stacked: Bool, open: Binding<String?>) {
        self.watches = watches
        self.width = width
        self.stacked = stacked
        _open = open
        let start = FavoritesPlan.Arrangement(stacked: stacked, open: stacked ? open.wrappedValue : nil)
        _wanted = State(initialValue: start)
        _shown = State(initialValue: start)
    }

    var body: some View {
        let plan = plan
        let ids = watches.map(\.id)
        let first = Set(mountOrder(plan).prefix(Self.firstMounted))
        Color.clear
            .frame(height: plan.height)
            .overlay(alignment: .topLeading) {
                ZStack(alignment: .topLeading) {
                    ForEach(plan.piles) { pile in
                        header(pile)
                            .offset(y: pile.headerY)
                            .accessibilitySortPriority(-0.5 - Double(plan.places[pile.watches[0].id]?.order ?? 0))
                            .transition(.opacity)
                    }
                    .zIndex(-1)
                    ForEach(Array(watches.enumerated()), id: \.element.id) { index, model in
                        if let place = plan.places[model.id], mounted.contains(model.id) || first.contains(model.id) {
                            card(model, index: index, place: place, width: plan.cardWidth, ids: ids)
                        }
                    }
                    ForEach(plan.piles) { pile in
                        touches(pile, cardWidth: plan.cardWidth)
                            .accessibilityHidden(true)
                            .transition(.identity)
                    }
                    .zIndex(1000)
                    veilView(plan)
                        .zIndex(2000)
                }
                .animation(reduceMotion ? nil : .easeOut(duration: 0.5), value: shown.stacked)
            }
            .animation(reduceMotion ? nil : Self.curve(flying ? 0.65 : 0.5), value: Setting(arrangement: shown, ids: ids))
            .onChange(of: FavoritesPlan.Arrangement(stacked: stacked, open: stacked ? open : nil)) { _, new in
                rearrange(new)
            }
            .onChange(of: ids) { _, _ in
                if let open, !stacked || watches.filter({ $0.brand == open }).count < 2 { self.open = nil }
            }
            .onChange(of: focused) { _, id in
                guard let id, shown.stacked, let pile = plan.piles.first(where: { $0.watches.contains { $0.id == id } }) else { return }
                guard pile.watches.count > 1 else { return }
                front = id
                open = pile.brand
            }
            .task(id: ids) { await mountRest() }
    }

    private var plan: FavoritesPlan {
        FavoritesPlan(
            watches: watches,
            row: width,
            scale: displayScale,
            arrangement: shown,
            front: front,
            heights: heights
        )
    }

    private struct Setting: Equatable {
        var arrangement: FavoritesPlan.Arrangement
        var ids: [String]
    }

    private static func curve(_ duration: Double) -> Animation {
        .timingCurve(0.22, 1, 0.36, 1, duration: duration)
    }

    // MARK: Cards

    private func card(_ model: WatchModel, index: Int, place: FavoritesPlan.Place, width: CGFloat, ids: [String]) -> some View {
        let isOpen = shown.stacked && shown.open == model.brand
        // A long list must not take longer than a short one.
        let delay = staggered ? min(Double(place.order) * 0.022, 0.26) : 0
        return NavigationLink(value: model) {
            WatchCardView(
                model: model,
                framed: true,
                frameIndex: index,
                compactLabel: true,
                labelGap: 8,
                labelHidden: place.behind
            )
            .animation(.easeInOut(duration: 0.3), value: place.behind)
        }
        .buttonStyle(.plain)
        .frame(width: width)
        .fixedSize(horizontal: false, vertical: true)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
            if abs((heights[model.id] ?? 0) - height) > 0.1 { heights[model.id] = height }
        }
        .rotationEffect(.degrees(place.tilt), anchor: UnitPoint(x: 0.5, y: 0.36))
        .offset(x: place.x, y: place.y)
        .animation(
            reduceMotion ? nil : Self.curve(flying ? 0.65 : 0.5).delay(delay),
            value: Setting(arrangement: shown, ids: ids)
        )
        .modifier(PileShift(scroll: isOpen ? scroll : nil, animation: reduceMotion ? nil : Self.curve(flying ? 0.65 : 0.5)))
        .zIndex(shown.stacked || flying ? place.z : 0)
        .allowsHitTesting(place.single)
        .accessibilityLabel(Self.spokenName(model))
        .accessibilitySortPriority(-1 - Double(place.order))
        .accessibilityFocused($focused, equals: model.id)
    }

    private static func spokenName(_ model: WatchModel) -> String {
        "\(model.brand), \(WatchName.split(model).title), Ref. \(model.reference)"
    }

    private func header(_ pile: FavoritesPlan.Pile) -> some View {
        HStack(spacing: 8) {
            Text(pile.brand)
                .font(DuckTheme.title(22))
                .tracking(-0.3)
                .foregroundStyle(DuckTheme.ink)
                .lineLimit(1)
            if pile.watches.count > 1 {
                Text("\(pile.watches.count)")
                    .font(DuckTheme.sans(12))
                    .foregroundStyle(DuckTheme.muted)
                    .padding(.horizontal, 7)
                    .padding(.vertical, 2)
                    .background(Color(red: 241 / 255, green: 239 / 255, blue: 234 / 255), in: RoundedRectangle(cornerRadius: 4))
                    .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(DuckTheme.line) }
            }
        }
        .frame(height: FavoritesPlan.headerHeight)
        .padding(.leading, 10)
        .allowsHitTesting(false)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }

    // MARK: Touches

    @ViewBuilder
    private func touches(_ pile: FavoritesPlan.Pile, cardWidth: CGFloat) -> some View {
        if pile.watches.count > 1 {
            if shown.open == pile.brand {
                openRow(pile, cardWidth: cardWidth)
                    .frame(width: width + Self.sideMargin * 2, height: pile.cardHeight)
                    .offset(x: -Self.sideMargin, y: pile.cardY)
            } else {
                Button {
                    DuckHaptics.tap()
                    front = nil
                    open = pile.brand
                } label: {
                    Color.clear.contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .frame(width: pile.heap(cardWidth: cardWidth), height: pile.cardHeight)
                .offset(y: pile.cardY)
            }
        }
    }

    private func openRow(_ pile: FavoritesPlan.Pile, cardWidth: CGFloat) -> some View {
        let top = pile.watches.firstIndex { $0.id == front } ?? 0
        let spread = pile.spread(cardWidth: cardWidth)
        return ScrollViewReader { reader in
            ScrollView(.horizontal, showsIndicators: false) {
                ZStack(alignment: .topLeading) {
                    Color.clear
                        .contentShape(Rectangle())
                        .onTapGesture { open = nil }
                    ForEach(Array(pile.watches.enumerated()), id: \.element.id) { index, model in
                        spot(model, opens: index == top || !pile.overlaps)
                            .frame(width: cardWidth, height: pile.cardHeight)
                            .id(model.id)
                            .padding(.leading, CGFloat(index) * pile.step)
                            .zIndex(Double(pile.watches.count - abs(index - top)))
                    }
                }
                .frame(width: max(width, spread), height: pile.cardHeight, alignment: .topLeading)
                .padding(.horizontal, Self.sideMargin)
                .onGeometryChange(for: CGFloat.self) { $0.frame(in: .scrollView(axis: .horizontal)).minX } action: { scroll.x = $0 }
            }
            .scrollDisabled(spread <= width + 0.5)
            .onChange(of: front, initial: true) { _, id in
                guard let id else { return }
                withAnimation(reduceMotion ? nil : .easeOut(duration: 0.3)) { reader.scrollTo(id) }
            }
        }
        .id(pile.brand)
    }

    @ViewBuilder
    private func spot(_ model: WatchModel, opens: Bool) -> some View {
        if opens {
            NavigationLink(value: model) {
                Color.clear.contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        } else {
            Button {
                DuckHaptics.select()
                front = model.id
            } label: {
                Color.clear.contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
    }

    // MARK: Changes

    private func rearrange(_ new: FavoritesPlan.Arrangement) {
        wanted = new
        guard reduceMotion else { return settle() }
        veiled = new.stacked == shown.stacked ? Set([new.open, shown.open].compactMap { $0 }) : nil
        guard !veiling else { return }
        veiling = true
        withAnimation(.easeOut(duration: 0.15)) {
            veil = 1
        } completion: {
            veiling = false
            settle()
            withAnimation(.easeIn(duration: 0.2)) { veil = 0 }
        }
    }

    private func settle() {
        if wanted.stacked != shown.stacked {
            // Turning back halfway starts at once. Waiting for its turn, a card would first fly on the wrong way.
            staggered = !flying
            flying = true
            landing?.cancel()
            landing = Task {
                try? await Task.sleep(for: .seconds(1))
                guard !Task.isCancelled else { return }
                flying = false
                staggered = false
            }
        } else {
            staggered = false
        }
        if wanted.open == nil { front = nil }
        scroll.x = 0
        shown = wanted
    }

    /// Covers the cards with the page instead of fading them, so those in a pile never show through each other.
    @ViewBuilder
    private func veilView(_ plan: FavoritesPlan) -> some View {
        Group {
            if let veiled {
                ForEach(plan.piles.filter { veiled.contains($0.brand) }) { pile in
                    DuckTheme.page
                        .frame(width: width + Self.sideMargin * 2, height: pile.cardHeight + 46)
                        .offset(x: -Self.sideMargin, y: pile.cardY - 14)
                }
            } else {
                DuckTheme.page.padding(-16)
            }
        }
        .opacity(veil)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    // MARK: Mounting

    private func mountOrder(_ plan: FavoritesPlan) -> [String] {
        plan.places.sorted { ($0.value.depth, $0.value.order) < ($1.value.depth, $1.value.order) }.map(\.key)
    }

    /// The first look at a frame draws it, so a long list is built over some frames instead of holding up the page.
    private func mountRest() async {
        let order = mountOrder(plan)
        mounted = mounted.intersection(order).union(order.prefix(Self.firstMounted))
        for id in order where !mounted.contains(id) {
            try? await Task.sleep(for: .milliseconds(16))
            if Task.isCancelled { return }
            mounted.insert(id)
        }
    }
}

/// How far the open row is scrolled. Its own object, so scrolling redraws only the cards that move.
@Observable
private final class PileScroll {
    var x: CGFloat = 0
}

private struct PileShift: ViewModifier {
    var scroll: PileScroll?
    var animation: Animation?

    func body(content: Content) -> some View {
        content
            .offset(x: scroll?.x ?? 0)
            .animation(animation, value: scroll == nil)
    }
}
