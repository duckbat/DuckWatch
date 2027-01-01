import SwiftUI

struct SearchFilterState: Equatable {
    var dial: String = ""
    var material: String = ""
    var min: String = ""
    var max: String = ""

    var isActive: Bool {
        !dial.isEmpty || !material.isEmpty || !min.isEmpty || !max.isEmpty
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
            Form {
                Section("Price in \(currency)") {
                    TextField("Minimum", text: $filters.min)
                        .keyboardType(.numberPad)
                    TextField("Maximum", text: $filters.max)
                        .keyboardType(.numberPad)
                }
                if !dials.isEmpty {
                    Section("Dial colour") {
                        ForEach(dials, id: \.self) { dial in
                            Button {
                                filters.dial = filters.dial == dial ? "" : dial
                            } label: {
                                HStack {
                                    Text(dial.localizedCapitalized)
                                    Spacer()
                                    if filters.dial == dial {
                                        Image(systemName: "checkmark")
                                    }
                                }
                            }
                            .foregroundStyle(DuckTheme.ink)
                        }
                    }
                }
                if !materials.isEmpty {
                    Section("Material") {
                        ForEach(materials, id: \.self) { material in
                            Button {
                                filters.material = filters.material == material ? "" : material
                            } label: {
                                HStack {
                                    Text(material)
                                    Spacer()
                                    if filters.material == material {
                                        Image(systemName: "checkmark")
                                    }
                                }
                            }
                            .foregroundStyle(DuckTheme.ink)
                        }
                    }
                }
                if filters.isActive {
                    Section {
                        Button("Clear filters", role: .destructive) {
                            filters = SearchFilterState()
                        }
                    }
                }
            }
            .navigationTitle("Filter")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }
}
