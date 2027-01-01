import Foundation

/// Picked photos for starter catalog IDs. The popular API often omits imageUrl for these.
enum WatchPhotos {
    static func url(for model: WatchModel) -> String? {
        picked[model.id] ?? model.imageUrl
    }

    private static let picked: [String: String] = [
        "ref-f1e7566953daa3d95100":
            "https://res.cloudinary.com/wc-photo/image/upload/e_trim/q_auto:good/f_webp/c_limit,h_960/v1698409911/cms/BUY/Inventory/Rolex/W01278_RLX_116610LN/01_Product_Photo/W01278_RLX_001_1fe0ac8a90.png",
        "ref-dc96c23883ebcbbcdb98":
            "https://res.cloudinary.com/wc-photo/image/upload/e_trim/q_auto:good/f_webp/c_limit,h_960/v1698409912/cms/BUY/Inventory/Rolex/W01269_RLX_116610LV/01_Product_Photo/W01269_RLX_001_d0320ca7eb.png",
        "rolex-124060":
            "https://www.watchclub.com/upload/watches/originali/watch-club-15408-1689010202141-15408-wb.png",
        "omega-31030425001001":
            "https://backend.altherr.de/media/0b/87/06/1770625504/Product_21680_F5FE9DBB.png?ts=1770625504",
        "tudor-79030n":
            "https://i.ebayimg.com/images/g/H8EAAOSwOFJoSJm~/s-l1600.jpg",
        "cartier-wssa0029":
            "https://cdn.shopify.com/s/files/1/0566/7982/5558/files/4.Cartier-Santos-WSSA0029-White-Dial_2_432da802-b2ec-4501-9dae-8fc79cbca14c.jpg?v=1731896577",
        "seiko-spb143":
            "https://topperjewelers.com/cdn/shop/products/SPB143.jpg?v=1608201108",
        "grandseiko-sbga211":
            "https://www.hassin.co.jp/cdn/shop/files/SBGA211_e49f98bd-bd85-41f5-80ce-40bd06d410f8.jpg?v=1778222258&width=600",
    ]
}
