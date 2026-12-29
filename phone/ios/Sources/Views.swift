import WebKit

/// A web view that knows which page stands in it, and for a window of the page the frame it is shown in.
final class Page: WKWebView {
  var stands: URL?
  weak var holder: UIViewController?
}

/// Over the start picture: one sentence and one button.
final class Trouble: UIView {
  let again = UIButton(configuration: .filled())

  init() {
    super.init(frame: .zero)
    // What lies under it is not read out.
    accessibilityViewIsModal = true
    let said = UILabel()
    said.text = String(localized: "Merrymen can’t be reached right now.")
    said.font = .preferredFont(forTextStyle: .title3)
    said.adjustsFontForContentSizeCategory = true
    said.textColor = UIColor(red: 1, green: 0.96, blue: 0.9, alpha: 1)
    said.textAlignment = .center
    said.numberOfLines = 0
    again.configuration?.title = String(localized: "Try again")
    again.configuration?.buttonSize = .large
    again.configuration?.baseBackgroundColor = UIColor(red: 1, green: 0.79, blue: 0.24, alpha: 1)
    again.configuration?.baseForegroundColor = UIColor(red: 0.07, green: 0.06, blue: 0.07, alpha: 1)
    let both = UIStackView(arrangedSubviews: [said, again])
    both.axis = .vertical
    both.alignment = .center
    both.spacing = 18
    both.backgroundColor = UIColor(red: 0.17, green: 0.1, blue: 0.25, alpha: 1)
    both.layer.cornerRadius = 22
    both.isLayoutMarginsRelativeArrangement = true
    both.directionalLayoutMargins = .init(top: 22, leading: 22, bottom: 22, trailing: 22)
    both.translatesAutoresizingMaskIntoConstraints = false
    addSubview(both)
    NSLayoutConstraint.activate([
      both.bottomAnchor.constraint(equalTo: safeAreaLayoutGuide.bottomAnchor, constant: -28),
      both.centerXAnchor.constraint(equalTo: centerXAnchor),
      both.widthAnchor.constraint(lessThanOrEqualTo: safeAreaLayoutGuide.widthAnchor, constant: -32),
    ])
  }

  required init?(coder: NSCoder) { fatalError() }
}
