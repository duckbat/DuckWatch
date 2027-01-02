# DuckWatch for iPhone

Native SwiftUI app for DuckWatch. It talks to the same public APIs as the website and does not wrap the site in a web view.

## Open and run

1. Start the website locally (`npm run dev`, default `http://127.0.0.1:5173`). The dev server also listens on the Mac’s Wi-Fi address.
2. Open `ios/DuckWatch.xcodeproj` in Xcode.
3. Choose an iPhone simulator and run.

The app defaults to `http://127.0.0.1:5173`, which works in the simulator. A physical iPhone cannot use that address. On the phone, open **Settings → Developer**, enter `http://<Mac Wi-Fi IP>:5173`, and tap **Use this address**. The phone and the Mac must be on the same Wi-Fi, and `npm run dev` must be running. Local HTTP is allowed in `Info.plist`.

This folder was written on Linux, so the project still needs an Xcode build and a simulator pass.

## Screens

- **Home**: most tracked watches, recently viewed, search field
- **Search**: query, suggestions, results, brands and models, filters for brand, model line, case size, dial, material and price
- **Watch**: photo, market price, store price, variants, history, listings
- **Favourites**: saved on the device, in a grid or stacked by brand
- **Settings**: currency, region, marketplace sources, how prices work, privacy, LinkedIn, GitHub, and the catalog credit

Favourites, recents, currency and region stay on the iPhone. There is no account.
