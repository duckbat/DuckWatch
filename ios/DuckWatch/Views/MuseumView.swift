import SwiftUI

struct MuseumView: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Museum")
                        .duckHeading(30, tracking: -0.6)
                    Text("Movements and tourbillons from the catalog.")
                        .font(DuckTheme.sans(14))
                        .foregroundStyle(DuckTheme.ink2)
                }
                .padding(.top, 8)

                room(kind: .movement, title: "Movements", about: "From the winding weight to the hands.")
                room(kind: .tourbillon, title: "Tourbillons", about: "A turning cage, so gravity pulls from every side.")
            }
            .padding(16)
        }
        .duckPageScreen()
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .navigationBar)
    }

    private func room(kind: ExhibitKind, title: String, about: String) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .duckHeading(19, tracking: -0.2)
            Text(about)
                .font(DuckTheme.sans(14))
                .foregroundStyle(DuckTheme.ink2)
            ForEach(MuseumCatalog.exhibits.filter { $0.kind == kind }) { exhibit in
                ExhibitPreviewCard(exhibit: exhibit, small: kind == .tourbillon)
            }
        }
    }
}

struct ExhibitPreviewCard: View {
    var exhibit: Exhibit
    var small: Bool

    var body: some View {
        NavigationLink(value: exhibit) {
            VStack(alignment: .leading, spacing: 6) {
                Text(exhibit.name)
                    .font(DuckTheme.sans(small ? 14 : 16, weight: .semibold))
                    .foregroundStyle(DuckTheme.ink)
                Text(exhibit.about)
                    .font(DuckTheme.sans(small ? 12 : 13))
                    .foregroundStyle(DuckTheme.ink2)
            }
            .padding(.horizontal, small ? 12 : 16)
            .padding(.vertical, small ? 14 : 18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .duckPaper(cornerRadius: 12)
        }
        .buttonStyle(.plain)
    }
}
