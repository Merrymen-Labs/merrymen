import UIKit

@main
final class App: UIResponder, UIApplicationDelegate {
  func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    keepOutOfBackup()
    return true
  }

  func application(_ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
    configuration.delegateClass = Scene.self
    return configuration
  }

  /// The sign-in and what the page keeps lie here. The folders may be made anew, so they are marked at every start.
  private func keepOutOfBackup() {
    for name in ["WebKit", "Cookies", "HTTPStorages"] {
      var folder = URL.libraryDirectory.appending(path: name, directoryHint: .isDirectory), marked = URLResourceValues()
      marked.isExcludedFromBackup = true
      try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      try? folder.setResourceValues(marked)
    }
  }
}

final class Scene: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
    guard let scene = scene as? UIWindowScene else { return }
    window = UIWindow(windowScene: scene)
    window?.rootViewController = Shell()
    window?.makeKeyAndVisible()
  }
}
