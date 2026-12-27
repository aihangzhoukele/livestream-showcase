import Foundation

let desktop = URL(fileURLWithPath: "/example/desk", isDirectory: true)
let suite = HubLayout(launcher: desktop.appendingPathComponent("FinderDemo.app"), desktop: desktop)
let matches = suite.destinations(for: "Demo", id: "sample")
precondition(matches.map { $0.path } == ["/example/desk/直播展示/Demo.app"])
precondition(suite.destinations(for: "../", id: "sample").isEmpty)
precondition(suite.destinations(for: "Demo", id: "").isEmpty)
let custom = HubLayout(launcher: URL(fileURLWithPath: "/example/tools/Demo.app"), desktop: desktop)
precondition(custom.destinations(for: "Demo", id: "sample").count == 2)
print(matches[0].path)
