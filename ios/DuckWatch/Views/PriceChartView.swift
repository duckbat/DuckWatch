import Charts
import SwiftUI

struct PriceChartView: View {
    var days: [HistoryDay]
    var currency: String
    var fx: FXRates?

    var body: some View {
        let points = converted
        if points.isEmpty {
            Text("No recorded market prices yet.")
                .font(.subheadline)
                .foregroundStyle(DuckTheme.muted)
                .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            Chart(points) { point in
                LineMark(
                    x: .value("Day", point.date),
                    y: .value("Price", point.price)
                )
                .foregroundStyle(DuckTheme.accentText)
                AreaMark(
                    x: .value("Day", point.date),
                    y: .value("Price", point.price)
                )
                .foregroundStyle(DuckTheme.accent.opacity(0.18))
            }
            .chartYAxis {
                AxisMarks(position: .leading)
            }
            .frame(height: 180)
        }
    }

    private var converted: [ChartPoint] {
        days.compactMap { day in
            guard let eur = day.priceEur else { return nil }
            let price = PriceMath.convert(eur, from: "EUR", to: currency, fx: fx) ?? eur
            let formatter = DateFormatter()
            formatter.calendar = Calendar(identifier: .gregorian)
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.dateFormat = "yyyy-MM-dd"
            guard let date = formatter.date(from: day.day) else { return nil }
            return ChartPoint(id: day.day, date: date, price: price)
        }
    }
}

private struct ChartPoint: Identifiable {
    var id: String
    var date: Date
    var price: Double
}
