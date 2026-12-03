// Windows only: lists the other apps' windows (position and stacking order) so 뽀식이 can
// stand on top of them. A small PowerShell loop asks Windows every 0.4 s; no native modules.
const { spawn } = require("child_process")
const fs = require("fs")

const SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class PpoWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int s);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  public static string List(uint skipPid) {
    var sb = new StringBuilder("[");
    bool first = true;
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || IsIconic(h) || GetWindowTextLength(h) == 0) return true;
      if ((GetWindowLong(h, -20) & 0x80) != 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid == skipPid) return true;
      int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      RECT r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) return true;
      if (r.R - r.L < 120 || r.B - r.T < 60) return true;
      if (!first) sb.Append(",");
      first = false;
      sb.Append("[" + h.ToInt64() + "," + r.L + "," + r.T + "," + r.R + "," + r.B + "]");
      return true;
    }, IntPtr.Zero);
    return sb.Append("]").ToString();
  }
}
"@
[PpoWin]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
while ($true) {
  [Console]::Out.WriteLine([PpoWin]::List(__PID__))
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 400
}
`

let child = null
let buffer = ""
let logFile = null
const status = { running: false, lists: 0, error: "" }

function log(text) {
  if (!logFile) return
  try {
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${text}\n`)
  } catch {
    // ignore
  }
}

function start(onList, logPath) {
  if (process.platform !== "win32" || child) return
  logFile = logPath || null
  try {
    if (logFile && fs.existsSync(logFile) && fs.statSync(logFile).size > 200000) fs.unlinkSync(logFile)
  } catch {
    // ignore
  }
  // The script goes in as -EncodedCommand (UTF-16LE base64): piping a multi-line script
  // through stdin makes PowerShell read it line by line and the C# block never compiles.
  const encoded = Buffer.from(SCRIPT.replace("__PID__", String(process.pid)), "utf16le").toString("base64")
  child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded], {
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  })
  status.running = true
  status.error = ""
  log("started")
  child.stderr.setEncoding("utf8")
  child.stderr.on("data", (t) => {
    status.error = String(t).slice(0, 300)
    log(`stderr: ${String(t).slice(0, 2000)}`)
  })
  child.stdout.setEncoding("utf8")
  child.stdout.on("data", (chunk) => {
    buffer += chunk
    let i
    while ((i = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, i).trim()
      buffer = buffer.slice(i + 1)
      if (!line.startsWith("[")) continue
      try {
        const list = JSON.parse(line)
        status.lists++
        if (status.lists === 1 || status.lists % 500 === 0) log(`list #${status.lists}: ${list.length} windows`)
        onList(list)
      } catch {
        // half a line: wait for the next one
      }
    }
  })
  child.on("exit", (code) => {
    log(`exit ${code}`)
    status.running = false
    child = null
    buffer = ""
  })
  child.on("error", (e) => {
    log(`error ${e && e.message}`)
    status.running = false
    status.error = String(e && e.message)
    child = null
  })
}

function stop() {
  if (child) child.kill()
  child = null
}

// Turns raw windows (top of the stack first, physical pixels) into the parts of their top
// edges that are not covered by a window above: [{ id, left, right, top }] in the pet window's coordinates.
function topEdges(raw, toDip, bounds) {
  const rects = raw.map(([id, L, T, R, B]) => {
    const d = toDip({ x: L, y: T, width: R - L, height: B - T })
    return { id: String(id), left: d.x - bounds.x, top: d.y - bounds.y, right: d.x + d.width - bounds.x, bottom: d.y + d.height - bounds.y }
  })
  const out = []
  rects.forEach((w, i) => {
    if (w.top < 60 || w.top > bounds.height - 120 || w.right < 0 || w.left > bounds.width) return
    let segs = [[Math.max(0, w.left), Math.min(bounds.width, w.right)]]
    for (let j = 0; j < i; j++) {
      const a = rects[j]
      // A window above hides this edge where it covers the edge or the space just above it.
      if (a.top > w.top + 2 || a.bottom < w.top - 30) continue
      segs = segs.flatMap(([l, r]) => (a.right <= l || a.left >= r ? [[l, r]] : [[l, Math.min(r, a.left)], [Math.max(l, a.right), r]].filter(([x, y]) => y - x > 0)))
    }
    const best = segs.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0]
    if (best && best[1] - best[0] >= 150) out.push({ id: w.id, left: Math.round(best[0]), right: Math.round(best[1]), top: Math.round(w.top) })
  })
  return out.slice(0, 12)
}

module.exports = { start, stop, topEdges, status }
