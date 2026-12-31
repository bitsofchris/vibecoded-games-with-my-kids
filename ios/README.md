# Firehouse for iPhone and iPad

The app is the game from `../firehouse`, unchanged, in a small native shell. No internet, no accounts, no libraries, and no data leaves the device.

| File | What it does |
| --- | --- |
| `Firehouse.xcodeproj` | Open this in Xcode |
| `copy-game.sh` | Copies the game into the app. Xcode runs it on every build, so there is nothing to keep in step by hand |
| `Firehouse/FirehouseApp.swift` | The window: full screen, follows the silent switch, a swipe at the edge does not leave the game at once |
| `Firehouse/GameView.swift` | Shows the game and keeps a second copy of the save |
| `Firehouse/GameFiles.swift` | Hands the game's files to the web view |
| `Firehouse/PrivacyInfo.xcprivacy` | Tells Apple that nothing is collected |
| `app-test.py` | Plays the app's copy in a browser: nothing loads from outside, and the save comes back after a clean-up |

**Status:** the Swift code passes a syntax check on Linux and `app-test.py` passes. It has not been compiled in Xcode or run on an iPad yet.

## Put it on an iPad with a cable

You need a Mac with Xcode (free in the Mac App Store) and this branch of the repo on it.

1. Open `ios/Firehouse.xcodeproj`.
2. Click the blue Firehouse icon at the top left, then the target Firehouse, then **Signing & Capabilities**. Under **Team**, choose your Apple Account (**Add an Account…** the first time). If Xcode says the bundle identifier is taken, change `com.sophiaethan.firehouse` a little.
3. Connect the iPad with a cable, unlock it and tap **Trust**.
4. Pick the iPad at the top of the Xcode window and press the ▶ button.
5. The first time, the iPad asks for Developer Mode: **Settings → Privacy & Security → Developer Mode**, then restart. With a free account, also approve yourself under **Settings → General → VPN & Device Management**.
6. Press ▶ again.

With a free Apple Account the app stops after 7 days: connect and press ▶ again. The save stays. With the paid Apple Developer Program it keeps working much longer, and TestFlight becomes possible for other grown-ups.

## Before the App Store

Not in this version yet: the one-time purchase (with a "Restore" button), a privacy page, and store pictures.
