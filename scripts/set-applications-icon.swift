import AppKit
import Foundation

guard CommandLine.arguments.count >= 2 else {
    fputs("usage: set-applications-icon.swift <alias-path> [source-path]\n", stderr)
    exit(2)
}

let targetPath = CommandLine.arguments[1]
let sourcePath = CommandLine.arguments.count >= 3 ? CommandLine.arguments[2] : "/Applications"
let icon = NSWorkspace.shared.icon(forFile: sourcePath)

guard NSWorkspace.shared.setIcon(icon, forFile: targetPath, options: []) else {
    fputs("failed to set icon on \(targetPath)\n", stderr)
    exit(1)
}

print("icon set: \(targetPath)")
