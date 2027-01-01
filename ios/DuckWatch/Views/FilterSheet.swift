import SwiftUI

struct SearchFilterState: Equatable {
    var priceOn = false
    var dialOn = false
    var materialOn = false
    var dial: String = ""
    var material: String = ""
    var min: String = ""
    var max: String = ""

    var appliedDial: String { dialOn ? dial : "" }
    var appliedMaterial: String { materialOn ? material : "" }
    var appliedMin: Double? { priceOn ? Double(min) : nil }
    var appliedMax: Double? { priceOn ? Double(max) : nil }

    var isActive: Bool {
        (priceOn && (!min.isEmpty || !max.isEmpty))
            || (dialOn && !dial.isEmpty)
            || (materialOn && !material.isEmpty)
    }

    var activeCount: Int {
        var count = 0
        if priceOn && (!min.isEmpty || !max.isEmpty) { count += 1 }
        if dialOn && !dial.isEmpty { count += 1 }
        if materialOn && !material.isEmpty { count += 1 }
        return count
    }
}

struct FilterSheet: View {
    @Environment(\.dismiss) private var dismiss
    var dials: [String]
    var materials: [String]
    var currency: String
    @Binding var filters: SearchFilterState

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    filterGroup("Price") {
                        toggleRow("Price in \(currency)", isOn: priceBinding)
                        if filters.priceOn {
                            divider
                            TextField("Minimum", text: $filters.min)
                                .keyboardType(.numberPad)
                                .font(DuckTheme.sans(16))
                                .padding(.horizontal, 16)
                                .frame(minHeight: 48)
                            divider
                            TextField("Maximum", text: $filters.max)
                                .keyboardType(.numberPad)
                                .font(DuckTheme.sans(16))
                                .padding(.horizontal, 16)
                                .frame(minHeight: 48)
                        }
                    }
                    if !dials.isEmpty {
                        filterGroup("Dial colour") {
                            toggleRow("Dial colour", isOn: dialBinding)
                            if filters.dialOn {
                                ForEach(dials, id: \.self) { dial in
                                    divider
                                    checkRow(title: dial.localizedCapitalized, selected: filters.dial == dial) {
                                        filters.dial = filters.dial == dial ? "" : dial
                                    }
                                }
                            }
                        }
                    }
                    if !materials.isEmpty {
                        filterGroup("Material") {
                            toggleRow("Material", isOn: materialBinding)
                            if filters.materialOn {
                                ForEach(materials, id: \.self) { material in
                                    divider
                                    checkRow(title: material, selected: filters.material == material) {
                                        filters.material = filters.material == material ? "" : material
                                    }
                                }
                            }
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)
                .padding(.bottom, 28)
            }
            .duckPageScreen()
            .navigationTitle("Filter")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    DuckGlassTextButton(title: "Reset", disabled: !hasDraft) {
                        filters = SearchFilterState()
                    }
                }
                .duckHideSharedBackground()
                ToolbarItem(placement: .confirmationAction) {
                    DuckGlassTextButton(title: "Done", emphasized: true) { dismiss() }
                }
                .duckHideSharedBackground()
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .presentationCornerRadius(28)
    }

    private var hasDraft: Bool {
        filters.priceOn || filters.dialOn || filters.materialOn || filters.isActive
    }

    private var priceBinding: Binding<Bool> {
        Binding(
            get: { filters.priceOn },
            set: { on in
                filters.priceOn = on
                if !on {
                    filters.min = ""
                    filters.max = ""
                }
            }
        )
    }

    private var dialBinding: Binding<Bool> {
        Binding(
            get: { filters.dialOn },
            set: { on in
                filters.dialOn = on
                if !on { filters.dial = "" }
            }
        )
    }

    private var materialBinding: Binding<Bool> {
        Binding(
            get: { filters.materialOn },
            set: { on in
                filters.materialOn = on
                if !on { filters.material = "" }
            }
        )
    }

    private var divider: some View {
        Rectangle()
            .fill(DuckTheme.line)
            .frame(height: 1)
            .padding(.leading, 16)
    }

    private func filterGroup(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(DuckTheme.sans(13, weight: .semibold))
                .foregroundStyle(DuckTheme.muted)
                .padding(.horizontal, 4)
            VStack(spacing: 0, content: content)
                .duckCard()
        }
    }

    private func toggleRow(_ title: String, isOn: Binding<Bool>) -> some View {
        Toggle(isOn: isOn) {
            Text(title)
                .font(DuckTheme.sans(16))
                .foregroundStyle(DuckTheme.ink)
        }
        .tint(DuckTheme.accentText)
        .padding(.horizontal, 16)
        .frame(minHeight: 48)
    }

    private func checkRow(title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                Text(title)
                    .font(DuckTheme.sans(16))
                    .foregroundStyle(DuckTheme.ink)
                Spacer()
                if selected {
                    Image(systemName: "checkmark")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(DuckTheme.accentText)
                }
            }
            .padding(.horizontal, 16)
            .frame(minHeight: 48)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}
