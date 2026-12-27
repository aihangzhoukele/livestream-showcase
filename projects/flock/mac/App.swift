import AppKit
import Darwin
import WebKit

@main
@MainActor
final class PastureApp: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    private let title = "咩咩牧场"
    private let selfTest = CommandLine.arguments.contains("--self-test")
    private let entry = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web")
    private var window: NSWindow?
    private var browser: WKWebView?

    static func main() {
        let application = NSApplication.shared
        let delegate = PastureApp()
        application.setActivationPolicy(delegate.selfTest ? .prohibited : .regular)
        if delegate.selfTest {
            DispatchQueue.global().asyncAfter(deadline: .now() + 45) {
                PastureApp.failTest("WKWebView 超过 45 秒未完成验证")
            }
        }
        application.delegate = delegate
        withExtendedLifetime(delegate) { application.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let entry else {
            if selfTest { Self.failTest("缺少 web/index.html") }
            let alert = NSAlert()
            alert.messageText = "找不到牧场的游戏文件"
            alert.informativeText = "请重新打开完整的咩咩牧场应用。"
            alert.runModal()
            NSApp.terminate(nil)
            return
        }
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = selfTest ? .nonPersistent() : .default()
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        configuration.allowsAirPlayForMediaPlayback = false
        let web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = false
        web.autoresizingMask = [.width, .height]
        browser = web
        if selfTest {
            web.frame = NSRect(x: 0, y: 0, width: 1200, height: 750)
            web.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent())
            return
        }

        let screen = NSScreen.main
        let available = screen?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 750)
        let size = NSSize(width: min(1200, available.width), height: min(750, available.height))
        let frame = NSRect(x: available.midX - size.width / 2, y: available.midY - size.height / 2,
                           width: size.width, height: size.height).integral.intersection(available)
        let style: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable]
        let game = NSWindow(contentRect: NSWindow.contentRect(forFrameRect: frame, styleMask: style),
                            styleMask: style, backing: .buffered, defer: false, screen: screen)
        game.title = title
        game.isReleasedWhenClosed = false
        game.tabbingMode = .disallowed
        game.collectionBehavior = [.fullScreenPrimary]
        game.minSize = NSSize(width: min(410, size.width), height: min(460, size.height))
        game.contentView = web
        game.setFrame(frame, display: false)
        game.setFrameAutosaveName("PastureGameWindow")
        window = game
        makeMenus()
        web.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent())
        showGame(nil)
    }

    // Closing the single window keeps the current round alive for Dock reopen.
    @objc private func showGame(_ sender: Any?) {
        guard let window else { return }
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(browser)
        if #available(macOS 14.0, *) {
            NSApp.activate()
        } else {
            NSApp.activate(ignoringOtherApps: true)
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showGame(nil)
        return true
    }

    // Only the bundled main document can navigate, including on reload.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let entry, let url = action.request.url, action.targetFrame?.isMainFrame == true,
              url.isFileURL, (url.host ?? "").isEmpty,
              url.resolvingSymlinksInPath().path == entry.resolvingSymlinksInPath().path
        else { return .cancel }
        return .allow
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if selfTest { Self.failTest("页面进程意外退出") }
        if let entry { webView.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent()) }
    }

    private nonisolated static func failTest(_ reason: String) -> Never {
        FileHandle.standardError.write(Data("SELF-TEST FAILED: \(reason)\n".utf8))
        exit(EXIT_FAILURE)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if selfTest { Self.failTest(error.localizedDescription) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if selfTest { Self.failTest(error.localizedDescription) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard selfTest else { return }
        let checks = """
        const check = (value, message) => { if (!value) throw new Error(message); };
        const one = selector => document.querySelector(selector);
        const count = selector => document.querySelectorAll(selector).length;
        const tiles = () => count('#board > .tile');
        const held = () => count('#slots > .slot > .stone');
        check(document.title.startsWith('咩咩牧场'), '标题错误');
        check(window.FlockEngine && window.FlockArt, '引擎或图标未加载');
        check(tiles() === 42 && count('#board > .tile svg') === 42, '首关牌面渲染失败');
        check(count('#slots > .slot') === 7 && held() === 0, '初始槽位错误');
        const image = new Image();
        image.src = 'assets/meadow.png';
        await image.decode();
        check(image.naturalWidth && image.naturalHeight, '草地背景解码失败');
        const card = one('#board > .tile.free:enabled');
        check(card && card.offsetWidth > 0 && one('#slots > .slot').offsetWidth > 0, '布局或可选牌异常');
        if (one('#volume').getAttribute('aria-pressed') === 'true') one('#volume').click();
        card.click();
        check(tiles() === 41 && held() === 1 && !card.isConnected, '取牌失败');
        one('#undo').click();
        const restored = one('#board > [data-id="' + card.dataset.id + '"]');
        check(tiles() === 42 && held() === 0 && restored?.dataset.kind === card.dataset.kind, '撤回失败');
        return document.title + ' | FlockEngine + FlockArt | 42 tiles / 7 slots | meadow.png ' +
            image.naturalWidth + 'x' + image.naturalHeight + ' | pick 1 / undo';
        """
        webView.callAsyncJavaScript(checks, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                guard let report = value as? String else { Self.failTest("未收到页面验证结果") }
                print("SELF-TEST PASSED: \(report)")
                exit(EXIT_SUCCESS)
            case .failure(let error):
                Self.failTest(String(describing: error))
            }
        }
    }

    private func makeMenus() {
        let bar = NSMenu()
        func menu(_ name: String) -> NSMenu {
            let submenu = NSMenu(title: name)
            let root = NSMenuItem(title: name, action: nil, keyEquivalent: "")
            root.submenu = submenu
            bar.addItem(root)
            return submenu
        }
        let app = menu(title)
        app.addItem(withTitle: "关于" + title, action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "隐藏" + title, action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let others = app.addItem(withTitle: "隐藏其他", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        others.keyEquivalentModifierMask = [.command, .option]
        app.addItem(withTitle: "全部显示", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "退出" + title, action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        let windows = menu("窗口")
        windows.addItem(withTitle: "显示牧场", action: #selector(showGame(_:)), keyEquivalent: "n").target = self
        windows.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windows.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: "缩放", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        let full = windows.addItem(withTitle: "进入全屏幕", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.control, .command]
        NSApp.mainMenu = bar
        NSApp.windowsMenu = windows
    }
}
