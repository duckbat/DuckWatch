# DuckWatch for iPhone

Native SwiftUI app for DuckWatch. It talks to the same public APIs as the website and does not wrap the site in a web view.

## Open and run

1. Start the website locally (`npm run dev`, default `http://127.0.0.1:5173`).
2. Open `ios/DuckWatch.xcodeproj` in Xcode.
3. Choose an iPhone simulator and run.

The app defaults to `http://127.0.0.1:5173`. Change it under **Menu → Developer** if the API is elsewhere, including `http://localhost:5173` when the dev server is only on IPv6 localhost. Local HTTP is allowed in `Info.plist`.

This folder was written on Linux, so the project still needs an Xcode build and a simulator pass.

## Screens

- **Home**: most tracked watches, recently viewed, search field
- **Search**: query, suggestions, results, filters for dial, material and price
- **Watch**: photo, market price, store price, variants, history, listings
- **Favourites**: saved on the device
- **Museum**: exhibits from the same list as the website, with a SceneKit view of the gzip `.bin` models
- **Menu**: brands, currency, region

Favourites, recents, currency and region stay on the iPhone. There is no account.
