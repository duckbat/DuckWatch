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
                ZStack {
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .fill(DuckTheme.surface)
                    if let decoded {
                        MovementSceneView(scene: decoded.scene, high: exhibit.high, turned: exhibit.turned)
                            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                    } else if loading {
                        ProgressView("Loading the model…")
                    } else {
                        VStack(spacing: 8) {
                            Image(systemName: "rotate.3d")
                                .font(.largeTitle)
                            Text(error ?? "The 3D model could not be shown.")
                                .font(.subheadline)
                                .multilineTextAlignment(.center)
                                .foregroundStyle(DuckTheme.ink2)
                        }
                        .padding()
                    }
                }
                .frame(height: 320)

                Text(exhibit.about)
                    .foregroundStyle(DuckTheme.ink2)

                if let chapters = decoded?.header.chapters, !chapters.isEmpty {
                    ForEach(chapters, id: \.title) { chapter in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(chapter.title).font(.headline)
                            Text(chapter.text).font(.subheadline).foregroundStyle(DuckTheme.ink2)
                        }
                    }
                }

                if let groups = decoded?.header.groups {
                    Text("Parts")
                        .font(.title3.weight(.semibold))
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
                                                    .font(.caption)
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
        .background(DuckTheme.page)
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
            decoded = try await MovementDecoder.load(from: app.client.modelFileURL(exhibit.model))
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }
}
