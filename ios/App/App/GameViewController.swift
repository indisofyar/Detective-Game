import UIKit
import Capacitor

/// Hosts the game full screen. The home indicator is hidden by the SystemBars
/// setting in capacitor.config.json, because Capacitor doesn't allow overriding it here.
class GameViewController: CAPBridgeViewController {
    override var prefersStatusBarHidden: Bool { true }

    /// Dialogue cards sit along the bottom edge, so a first swipe there goes to
    /// the game and it takes a second one to leave the app.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }
}
