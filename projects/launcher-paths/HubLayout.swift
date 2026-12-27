import Foundation

/// AI杭州可乐。只拼接路径，不枚举文件、不打开程序。
struct HubLayout {
    let directory: URL
    private let fallback: URL

    init(launcher: URL, desktop: URL) {
        let folder = launcher.deletingLastPathComponent().standardizedFileURL
        let base = desktop.standardizedFileURL
        let suite = base.appendingPathComponent("直播展示", isDirectory: true)
        fallback = suite
        directory = [base.path, "/Applications"].contains(folder.path) ? suite : folder
    }

    func destinations(for name: String, id: String) -> [URL] {
        let title = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty, !id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              ![".", ".."].contains(title), !title.contains("/"), !title.contains("\\"),
              title.rangeOfCharacter(from: .controlCharacters) == nil else { return [] }
        let locations = directory.path == fallback.path ? [directory] : [directory, fallback]
        return locations.map { $0.appendingPathComponent(title).appendingPathExtension("app") }
    }
}
