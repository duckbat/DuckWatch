import SwiftUI

struct MuseumView: View {
    var body: some View {
        List {
            Section {
                Text("Press one to take it apart. Drag to look around.")
                    .font(.subheadline)
                    .foregroundStyle(DuckTheme.ink2)
                    .listRowBackground(Color.clear)
            }
            room(kind: .movement, title: "Movements", about: "From the winding weight to the hands.")
            room(kind: .tourbillon, title: "Tourbillons", about: "A turning cage, so gravity pulls from every side.")
        }
        .scrollContentBackground(.hidden)
        .background(DuckTheme.page)
        .navigationTitle("Museum")
        .navigationBarTitleDisplayMode(.large)
    }

    private func room(kind: ExhibitKind, title: String, about: String) -> some View {
        Section {
            ForEach(MuseumCatalog.exhibits.filter { $0.kind == kind }) { exhibit in
                NavigationLink(value: exhibit) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(exhibit.name)
                            .font(.headline)
                        Text(exhibit.about)
                            .font(.subheadline)
                            .foregroundStyle(DuckTheme.ink2)
                    }
                    .padding(.vertical, 6)
                }
            }
        } header: {
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                Text(about)
                    .font(.caption)
                    .foregroundStyle(DuckTheme.muted)
                    .textCase(nil)
            }
        }
    }
}
