import UIKit
import Capacitor

/// Hosts the game full screen: no status bar, and the home indicator fades out.
class GameViewController: CAPBridgeViewController {
    override var prefersStatusBarHidden: Bool { true }

    override var prefersHomeIndicatorAutoHidden: Bool { true }

    /// Dialogue cards sit along the bottom edge, so a first swipe there goes to
    /// the game and it takes a second one to leave the app.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }
}
