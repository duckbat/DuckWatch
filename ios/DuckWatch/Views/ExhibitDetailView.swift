import SwiftUI

struct ExhibitDetailView: View {
    @Environment(AppModel.self) private var app
    var exhibit: Exhibit

    @State private var decoded: DecodedMovement?
    @State private var error: String?
    @State private var loading = true
    @State private var selected: MovementPart?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(exhibit.about)
                    .font(DuckTheme.sans(15))
                    .foregroundStyle(DuckTheme.ink2)

                if loading {
                    ProgressView("Loading exhibit notes…")
                } else if let error, decoded == nil {
                    Text(error)
                        .font(DuckTheme.sans(13))
                        .foregroundStyle(DuckTheme.ink2)
                }

                if let chapters = decoded?.header.chapters, !chapters.isEmpty {
                    ForEach(chapters, id: \.title) { chapter in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(chapter.title)
                                .font(DuckTheme.sans(16, weight: .semibold))
                                .foregroundStyle(DuckTheme.ink)
                            Text(chapter.text)
                                .font(DuckTheme.sans(14))
                                .foregroundStyle(DuckTheme.ink2)
                        }
                    }
                }

                if let groups = decoded?.header.groups {
                    Text("Parts")
                        .duckHeading(19, tracking: -0.2)
                    ForEach(groups, id: \.self) { group in
                        let parts = decoded?.header.parts.filter { $0.group == group } ?? []
                        if !parts.isEmpty {
                            DisclosureGroup(group) {
                                ForEach(parts) { part in
                                    Button {
                                        selected = part
                                    } label: {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(part.label ?? part.name)
                                                .foregroundStyle(DuckTheme.ink)
                                            if let about = part.about {
                                                Text(about)
                                                    .font(DuckTheme.sans(12))
                                                    .foregroundStyle(DuckTheme.muted)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            .padding(16)
        }
        .duckPageScreen()
        .navigationTitle(exhibit.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .task { await load() }
        .sheet(item: $selected) { part in
            NavigationStack {
                List {
                    Text(part.about ?? "No description for this part.")
                    if let group = part.group {
                        LabeledContent("Group", value: group)
                    }
                }
                .navigationTitle(part.label ?? part.name)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { selected = nil }
                    }
                }
            }
            .presentationDetents([.medium])
        }
    }

    @MainActor
    private func load() async {
        loading = true
        error = nil
        do {
            decoded = try await MovementStore.shared.load(url: app.client.modelFileURL(exhibit.model))
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }
}
