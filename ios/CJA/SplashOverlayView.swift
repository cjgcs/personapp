import UIKit

/// Edge-to-edge native launch screen built directly on the Cyber Aurora Star-Core icon.
///
/// Matches LaunchScreen.storyboard pixel-for-pixel (#02050A + 160x160 centered SplashIcon)
/// on frame 0, then awakens a Google 4-color ambient aura and wide-tracked brand wordmark,
/// and finally executes a Portal Warp zoom-through directly into the live WKWebView.
final class SplashOverlayView: UIView {
    private static let obsidianColor = UIColor(red: 2.0 / 255.0, green: 5.0 / 255.0, blue: 10.0 / 255.0, alpha: 1.0)
    private static let minDisplayDuration: TimeInterval = 0.70
    private static let maxFailsafeDuration: TimeInterval = 2.20

    private let onExitStart: () -> Void
    private let onExitComplete: () -> Void

    private let haloView = AuroraHaloView()
    private let iconView = UIImageView()
    private let brandStack = UIStackView()

    private let createdAt = CACurrentMediaTime()
    private var contentReady = false
    private var exitStarted = false
    private var failsafeWorkItem: DispatchWorkItem?

    init(onExitStart: @escaping () -> Void, onExitComplete: @escaping () -> Void) {
        self.onExitStart = onExitStart
        self.onExitComplete = onExitComplete
        super.init(frame: .zero)
        setupViews()
        scheduleFailsafe()
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    deinit {
        failsafeWorkItem?.cancel()
    }

    private func setupViews() {
        backgroundColor = Self.obsidianColor
        isUserInteractionEnabled = true

        // 1. Google 4-color radial ambient aurora halo behind icon
        haloView.translatesAutoresizingMaskIntoConstraints = false
        haloView.alpha = 0
        haloView.transform = CGAffineTransform(scaleX: 0.72, y: 0.72)
        addSubview(haloView)

        // 2. Centered Cyber Aurora Star-Core emblem (pixel-matched to LaunchScreen.storyboard 160x160)
        iconView.translatesAutoresizingMaskIntoConstraints = false
        iconView.image = UIImage(named: "SplashIcon")
        iconView.contentMode = .scaleAspectFit
        addSubview(iconView)

        // 3. Futuristic brand wordmark + Google 4-color dots below emblem
        brandStack.translatesAutoresizingMaskIntoConstraints = false
        brandStack.axis = .vertical
        brandStack.alignment = .center
        brandStack.spacing = 10
        brandStack.alpha = 0
        brandStack.transform = CGAffineTransform(translationX: 0, y: 14)

        let titleLabel = UILabel()
        titleLabel.attributedText = NSAttributedString(
            string: "C J A",
            attributes: [
                .font: UIFont.systemFont(ofSize: 22, weight: .bold),
                .foregroundColor: UIColor(red: 0xF1 / 255.0, green: 0xF5 / 255.0, blue: 1.0, alpha: 1.0),
                .kern: 6.0
            ]
        )
        brandStack.addArrangedSubview(titleLabel)

        let subRow = UIStackView()
        subRow.axis = .horizontal
        subRow.alignment = .center
        subRow.spacing = 5

        let googleColors: [UIColor] = [
            UIColor(red: 0x42 / 255.0, green: 0x85 / 255.0, blue: 0xF4 / 255.0, alpha: 1.0),
            UIColor(red: 0xEA / 255.0, green: 0x43 / 255.0, blue: 0x35 / 255.0, alpha: 1.0),
            UIColor(red: 0xFB / 255.0, green: 0xBC / 255.0, blue: 0x05 / 255.0, alpha: 1.0),
            UIColor(red: 0x34 / 255.0, green: 0xA8 / 255.0, blue: 0x53 / 255.0, alpha: 1.0)
        ]
        for color in googleColors {
            let dot = UIView()
            dot.translatesAutoresizingMaskIntoConstraints = false
            dot.backgroundColor = color
            dot.layer.cornerRadius = 2.5
            NSLayoutConstraint.activate([
                dot.widthAnchor.constraint(equalToConstant: 5),
                dot.heightAnchor.constraint(equalToConstant: 5)
            ])
            subRow.addArrangedSubview(dot)
        }

        let spacer = UIView()
        spacer.translatesAutoresizingMaskIntoConstraints = false
        spacer.widthAnchor.constraint(equalToConstant: 3).isActive = true
        subRow.addArrangedSubview(spacer)

        let subLabel = UILabel()
        subLabel.attributedText = NSAttributedString(
            string: "AETHER HUB",
            attributes: [
                .font: UIFont.systemFont(ofSize: 11, weight: .medium),
                .foregroundColor: UIColor(red: 0x8C / 255.0, green: 0xA6 / 255.0, blue: 0xCC / 255.0, alpha: 1.0),
                .kern: 2.8
            ]
        )
        subRow.addArrangedSubview(subLabel)
        brandStack.addArrangedSubview(subRow)
        addSubview(brandStack)

        NSLayoutConstraint.activate([
            haloView.centerXAnchor.constraint(equalTo: centerXAnchor),
            haloView.centerYAnchor.constraint(equalTo: centerYAnchor),
            haloView.widthAnchor.constraint(equalToConstant: 320),
            haloView.heightAnchor.constraint(equalToConstant: 320),

            iconView.centerXAnchor.constraint(equalTo: centerXAnchor),
            iconView.centerYAnchor.constraint(equalTo: centerYAnchor),
            iconView.widthAnchor.constraint(equalToConstant: 160),
            iconView.heightAnchor.constraint(equalToConstant: 160),

            brandStack.centerXAnchor.constraint(equalTo: centerXAnchor),
            brandStack.topAnchor.constraint(equalTo: iconView.bottomAnchor, constant: 26)
        ])
    }

    override func didMoveToSuperview() {
        super.didMoveToSuperview()
        guard superview != nil else { return }
        DispatchQueue.main.async { [weak self] in
            self?.startEntranceAnimation()
        }
    }

    private func startEntranceAnimation() {
        guard !exitStarted else { return }
        let angle = CGFloat.pi * 16.0 / 180.0
        let haloAngle = CGFloat.pi * 24.0 / 180.0

        UIView.animate(
            withDuration: 0.68,
            delay: 0.0,
            usingSpringWithDamping: 0.88,
            initialSpringVelocity: 0.2,
            options: [.curveEaseOut, .beginFromCurrentState]
        ) {
            self.iconView.transform = CGAffineTransform(rotationAngle: angle).scaledBy(x: 1.04, y: 1.04)
            self.haloView.alpha = 0.95
            self.haloView.transform = CGAffineTransform(rotationAngle: haloAngle).scaledBy(x: 1.12, y: 1.12)
        }

        UIView.animate(
            withDuration: 0.46,
            delay: 0.12,
            options: [.curveEaseOut, .beginFromCurrentState]
        ) {
            self.brandStack.alpha = 1.0
            self.brandStack.transform = .identity
        }
    }

    private func scheduleFailsafe() {
        let item = DispatchWorkItem { [weak self] in
            self?.markContentReady()
        }
        failsafeWorkItem = item
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.maxFailsafeDuration, execute: item)
    }

    func markContentReady() {
        guard !contentReady else { return }
        contentReady = true
        let elapsed = CACurrentMediaTime() - createdAt
        let remaining = Self.minDisplayDuration - elapsed
        if remaining > 0 {
            DispatchQueue.main.asyncAfter(deadline: .now() + remaining) { [weak self] in
                self?.runPortalExit()
            }
        } else {
            runPortalExit()
        }
    }

    private func runPortalExit() {
        guard !exitStarted else { return }
        exitStarted = true
        failsafeWorkItem?.cancel()
        failsafeWorkItem = nil

        onExitStart()

        let exitSpin = CGFloat.pi * 48.0 / 180.0
        UIView.animate(
            withDuration: 0.44,
            delay: 0.0,
            options: [.curveEaseInOut, .beginFromCurrentState]
        ) {
            self.iconView.transform = CGAffineTransform(rotationAngle: exitSpin).scaledBy(x: 2.55, y: 2.55)
            self.iconView.alpha = 0.0
            self.haloView.transform = CGAffineTransform(rotationAngle: exitSpin).scaledBy(x: 1.85, y: 1.85)
            self.haloView.alpha = 0.0
        }

        UIView.animate(
            withDuration: 0.24,
            delay: 0.0,
            options: [.curveEaseIn, .beginFromCurrentState]
        ) {
            self.brandStack.alpha = 0.0
            self.brandStack.transform = CGAffineTransform(translationX: 0, y: 10)
        }

        UIView.animate(
            withDuration: 0.34,
            delay: 0.12,
            options: [.curveEaseOut]
        ) {
            self.alpha = 0.0
        } completion: { _ in
            self.onExitComplete()
        }
    }

    /// Soft 4-point radial glow rendered in Google's brand palette behind the star-core emblem.
    private final class AuroraHaloView: UIView {
        override init(frame: CGRect) {
            super.init(frame: frame)
            backgroundColor = .clear
            isOpaque = false
        }

        required init?(coder: NSCoder) {
            fatalError("init(coder:) has not been implemented")
        }

        override func draw(_ rect: CGRect) {
            guard let ctx = UIGraphicsGetCurrentContext() else { return }
            let colorSpace = CGColorSpaceCreateDeviceRGB()
            let radius = min(rect.width, rect.height) * 0.36
            let cx = rect.midX
            let cy = rect.midY

            let blobs: [(CGFloat, CGFloat, UIColor)] = [
                (-0.18, -0.14, UIColor(red: 0x42 / 255.0, green: 0x85 / 255.0, blue: 0xF4 / 255.0, alpha: 0.34)),
                ( 0.18, -0.14, UIColor(red: 0xEA / 255.0, green: 0x43 / 255.0, blue: 0x35 / 255.0, alpha: 0.30)),
                (-0.14,  0.18, UIColor(red: 0xFB / 255.0, green: 0xBC / 255.0, blue: 0x05 / 255.0, alpha: 0.28)),
                ( 0.18,  0.16, UIColor(red: 0x34 / 255.0, green: 0xA8 / 255.0, blue: 0x53 / 255.0, alpha: 0.30))
            ]

            for (dx, dy, color) in blobs {
                let center = CGPoint(x: cx + rect.width * dx, y: cy + rect.height * dy)
                let colors = [color.cgColor, color.withAlphaComponent(0.0).cgColor] as CFArray
                if let gradient = CGGradient(colorsSpace: colorSpace, colors: colors, locations: [0.0, 1.0]) {
                    ctx.drawRadialGradient(
                        gradient,
                        startCenter: center,
                        startRadius: 0,
                        endCenter: center,
                        endRadius: radius,
                        options: []
                    )
                }
            }
        }
    }
}
