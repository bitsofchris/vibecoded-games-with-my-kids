import AVFAudio
import SwiftUI

@main
struct FirehouseApp: App {
    init() {
        // Follows the silent switch, and does not stop music that is already playing.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .background(Color(red: 0.17, green: 0.11, blue: 0.17))
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                // Drawing a line near the edge of the screen must not open the app switcher.
                .defersSystemGestures(on: .all)
        }
    }
}
