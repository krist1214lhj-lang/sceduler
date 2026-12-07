// 뽀식이 데스크톱 펫 - main process.
// One transparent, click-through, always-on-top window covers the work area
// (the screen minus the taskbar) of one monitor; the dog lives inside it.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, dialog, powerMonitor, Notification } = require("electron")
const path = require("path")
const fs = require("fs")
const winwatch = require("./winwatch")
// Auto update: the installed app checks the download page for a newer version by itself,
// so friends never need a new file sent to them again.
let autoUpdater = null
try {
  ;({ autoUpdater } = require("electron-updater"))
} catch {
  autoUpdater = null
}

const smokeArg = process.argv.find((a) => a.startsWith("--smoke-test="))
const SMOKE_DIR = smokeArg ? path.resolve(smokeArg.split("=")[1]) : null

if (!SMOKE_DIR && !app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

app.setAppUserModelId("com.ppo.desktoppet")

const ASSETS = path.join(__dirname, "assets")
const DEFAULTS = { name: "", ownerName: "", photo: null, size: "medium", sound: false, displayId: null, hidden: false, asleep: false, welcomed: false, care: true, reminders: [], weatherOn: true, city: "서울", perchOn: true, bedOn: true, catOn: true, xmasOn: true }

let settings = { ...DEFAULTS }
let petWin = null
let settingsWin = null
let chatWin = null
let tray = null

const settingsFile = () => path.join(app.getPath("userData"), "settings.json")

function loadSettings() {
  try {
    settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), "utf8")) }
  } catch {
    settings = { ...DEFAULTS }
  }
  if (settings.photo && !fs.existsSync(settings.photo)) settings.photo = null
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true })
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2))
  } catch (e) {
    console.error("settings save failed", e)
  }
}

function dogName() {
  return settings.name.trim() || (settings.photo ? "멍멍이" : "뽀식이")
}

function photoDataUrl() {
  const file = settings.photo || path.join(ASSETS, "ppo.png")
  try {
    const ext = path.extname(file).toLowerCase() === ".png" ? "png" : "jpeg"
    return `data:image/${ext};base64,${fs.readFileSync(file).toString("base64")}`
  } catch {
    return null
  }
}

function publicSettings() {
  return {
    name: dogName(),
    rawName: settings.name,
    ownerName: settings.ownerName,
    customPhoto: Boolean(settings.photo),
    photo: photoDataUrl(),
    size: settings.size,
    sound: settings.sound,
    care: settings.care !== false,
    petState: settings.petState || null,
    weatherOn: settings.weatherOn !== false,
    perchOn: settings.perchOn !== false,
    bedOn: settings.bedOn !== false,
    catOn: settings.catOn !== false,
    xmasOn: settings.xmasOn !== false,
    clinicBadges: settings.clinicBadges || 0,
    perchSupported: process.platform === "win32",
    city: settings.city || "서울",
    cities: Object.keys(CITIES),
    autoStart: getAutoStart(),
    displays: screen.getAllDisplays().length,
  }
}

function broadcast() {
  const data = publicSettings()
  for (const w of [petWin, settingsWin, chatWin]) if (w && !w.isDestroyed()) w.webContents.send("settings", data)
  buildTrayMenu()
}

function update(patch) {
  const cityChanged = (patch.city && patch.city !== settings.city) || (patch.weatherOn === true && settings.weatherOn === false)
  settings = { ...settings, ...patch }
  if (cityChanged) setTimeout(fetchWeather, 500)
  if ("perchOn" in patch) syncWindowWatch()
  saveSettings()
  broadcast()
}

// ---------- auto start ----------
function getAutoStart() {
  if (process.platform !== "win32" && process.platform !== "darwin") return false
  try {
    return app.getLoginItemSettings().openAtLogin
  } catch {
    return false
  }
}

function setAutoStart(on) {
  if (process.platform !== "win32" && process.platform !== "darwin") return
  app.setLoginItemSettings({ openAtLogin: on, path: process.execPath })
  broadcast()
}

// ---------- pet window ----------
function targetDisplay() {
  const all = screen.getAllDisplays()
  return all.find((d) => d.id === settings.displayId) || screen.getPrimaryDisplay()
}

function fitToDisplay() {
  if (!petWin || petWin.isDestroyed()) return
  const area = targetDisplay().workArea
  petWin.setBounds(area)
}

function createPetWindow() {
  const area = targetDisplay().workArea
  petWin = new BrowserWindow({
    ...area,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    // Clicking the dog shouldn't steal keyboard focus from whatever the user is typing in.
    focusable: process.platform !== "win32",
    show: false,
    backgroundColor: "#00000000",
    title: "뽀식이",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      backgroundThrottling: false,
    },
  })
  petWin.setAlwaysOnTop(true, "screen-saver")
  petWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false })
  petWin.setIgnoreMouseEvents(true, { forward: true })
  petWin.loadFile(path.join(__dirname, "pet.html"))
  petWin.once("ready-to-show", () => {
    if (!settings.hidden || SMOKE_DIR) petWin.showInactive()
  })
  petWin.on("closed", () => (petWin = null))

  // Tell the dog how long the owner has been away from the keyboard and mouse.
  setInterval(() => {
    if (petWin && !petWin.isDestroyed() && petWin.isVisible()) petWin.webContents.send("idle", powerMonitor.getSystemIdleTime())
  }, 5000)

  // Other topmost windows (the taskbar, video players) can push us down; climb back up now and then.
  setInterval(() => {
    if (petWin && !petWin.isDestroyed() && petWin.isVisible()) petWin.setAlwaysOnTop(true, "screen-saver")
  }, 4000)
}

function showPet() {
  if (!petWin || petWin.isDestroyed()) return
  const wasAsleep = settings.asleep
  if (!petWin.isVisible()) petWin.showInactive()
  if (settings.hidden || settings.asleep) update({ hidden: false, asleep: false })
  if (wasAsleep) petWin.webContents.send("command", { type: "wake" })
}

function sendCommand(type, extra = {}) {
  if (!petWin || petWin.isDestroyed()) return
  if (type === "sleep" && !petWin.isVisible()) return
  if (type !== "sleep") showPet()
  if (type === "wake") return
  petWin.webContents.send("command", { type, ...extra })
}

// ---------- settings window ----------
function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show()
    settingsWin.focus()
    return
  }
  settingsWin = new BrowserWindow({
    width: 420,
    height: 720,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: `${dogName()} 설정`,
    icon: path.join(ASSETS, "tray@2x.png"),
    autoHideMenuBar: true,
    backgroundColor: "#fff8ef",
    webPreferences: { preload: path.join(__dirname, "preload.js") },
  })
  settingsWin.setMenu(null)
  settingsWin.loadFile(path.join(__dirname, "settings.html"))
  settingsWin.on("closed", () => (settingsWin = null))
}

// ---------- chat window ----------
// ---------- 동물병원 놀이 (clinic) ----------
let clinicWin = null
function openClinic() {
  if (clinicWin && !clinicWin.isDestroyed()) {
    clinicWin.show()
    clinicWin.focus()
    return
  }
  const area = targetDisplay().workArea
  const width = 400
  const height = 660
  clinicWin = new BrowserWindow({
    width,
    height,
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.max(0, Math.round((area.height - height) / 2)),
    resizable: false,
    maximizable: false,
    useContentSize: true, // the height is the inside of the window, so nothing gets cut off
    alwaysOnTop: true,
    title: `${dogName()} 동물병원`,
    icon: path.join(ASSETS, "tray@2x.png"),
    autoHideMenuBar: true,
    backgroundColor: "#eef7f5",
    webPreferences: { preload: path.join(__dirname, "preload.js"), backgroundThrottling: false },
  })
  clinicWin.setMenu(null)
  clinicWin.loadFile(path.join(__dirname, "clinic.html"))
  clinicWin.on("closed", () => (clinicWin = null))
  sendCommand("announce", { text: pick2(["병원이요…? 조금 무섭지만 선생님만 믿을게요!", "선생님~ 진료 잘 부탁드려요! 🩺"]) })
}
const pick2 = (list) => list[Math.floor(Math.random() * list.length)]
ipcMain.handle("clinic-done", () => {
  update({ clinicBadges: (settings.clinicBadges || 0) + 1 })
  sendCommand("clinic-done")
  return settings.clinicBadges
})

function openChat() {
  if (chatWin && !chatWin.isDestroyed()) {
    chatWin.show()
    chatWin.focus()
    return
  }
  const area = targetDisplay().workArea
  const width = 340
  const height = 520
  chatWin = new BrowserWindow({
    width,
    height,
    x: area.x + area.width - width - 24,
    y: area.y + area.height - height - 24,
    resizable: true,
    minimizable: true,
    maximizable: false,
    alwaysOnTop: true,
    title: `${dogName()}랑 대화하기`,
    icon: path.join(ASSETS, "tray@2x.png"),
    autoHideMenuBar: true,
    backgroundColor: "#fff8ef",
    webPreferences: { preload: path.join(__dirname, "preload.js") },
  })
  chatWin.setMenu(null)
  chatWin.loadFile(path.join(__dirname, "chat.html"))
  chatWin.on("closed", () => (chatWin = null))
}

async function choosePhoto() {
  const parent = settingsWin && !settingsWin.isDestroyed() ? settingsWin : undefined
  const result = await dialog.showOpenDialog(parent, {
    title: "강아지 사진 고르기",
    properties: ["openFile"],
    filters: [{ name: "사진", extensions: ["png", "jpg", "jpeg"] }],
  })
  if (result.canceled || !result.filePaths[0]) return false
  const img = nativeImage.createFromPath(result.filePaths[0])
  if (img.isEmpty()) {
    dialog.showMessageBox(parent, { type: "warning", message: "이 사진은 열 수 없어요. JPG나 PNG 사진을 골라 주세요." })
    return false
  }
  const { width, height } = img.getSize()
  const scaled = Math.max(width, height) > 600 ? img.resize(width >= height ? { width: 600 } : { height: 600 }) : img
  const dest = path.join(app.getPath("userData"), `photo-${Date.now()}.png`)
  fs.writeFileSync(dest, scaled.toPNG())
  const old = settings.photo
  update({ photo: dest })
  if (old && old !== dest) fs.rm(old, () => {})
  return true
}

function resetPhoto() {
  const old = settings.photo
  update({ photo: null })
  if (old) fs.rm(old, () => {})
}

// ---------- tray ----------
function buildTrayMenu() {
  if (!tray) return
  const name = dogName()
  const visible = petWin && !petWin.isDestroyed() && petWin.isVisible()
  const displays = screen.getAllDisplays()
  const sizes = [
    ["small", "작게"],
    ["medium", "보통"],
    ["large", "크게"],
  ]
  const template = [
    ...(settings.asleep ? [{ label: `☀️ ${name} 깨우기`, click: () => sendCommand("wake") }] : []),
    moodMenuItem(),
    ...(weatherMenuItem() ? [weatherMenuItem()] : []),
    { type: "separator" },
    { label: `💬 ${name}랑 대화하기`, click: openChat },
    reminderMenu(),
    { label: `🐶 ${name} 부르기`, click: () => sendCommand("come") },
    { label: "🦴 간식 주기", click: () => sendCommand("treat") },
    ...(new Date().getMonth() === 11 && settings.xmasOn !== false
      ? [
          {
            label: "🎄 크리스마스",
            submenu: [
              ["xgift", "🎁 오늘의 선물 상자"],
              ["xsanta", "🛷 산타 썰매 부르기"],
              ["xsnowman", "⛄ 눈사람 만들기"],
              ["xhat", "🎅 모자 바꾸기 (산타 → 루돌프 → 벗기)"],
            ].map(([t, label]) => ({ label, click: () => sendCommand(`trick:${t}`) })),
          },
        ]
      : []),
    {
      label: "🎪 재주 부리기",
      submenu: [
        ["bang", "🔫 빵!"],
        ["shy", "🙈 얼굴 가리기"],
        ["highfive", "🖐️ 하이파이브"],
        ["beg", "🙏 애교 (주세요~)"],
        ["belly", "🐾 배 보이고 뒹굴"],
        ["yawn", "🥱 하품"],
        ["zoomies", "💨 우다다 달리기"],
        ["chase", "🌀 꼬리 잡기"],
        ["peek", "👀 숨바꼭질 (빼꼼)"],
        ["shake", "💦 몸 털기"],
        ["sniff", "👃 킁킁 냄새 맡기"],
        ["hop", "🐰 깡충깡충"],
        ["roll", "🔄 데굴데굴"],
        ["dance", "🎵 춤추기"],
        ["wave", "👋 인사하기"],
        ["doze", "😪 꾸벅꾸벅"],
        ["squat", "💪 운동하기"],
      ].map(([t, label]) => ({ label, click: () => sendCommand(`trick:${t}`) })),
    },
    {
      label: "🎈 더 많은 놀이",
      submenu: [
        ["yay", "🎉 야호"],
        ["think", "💭 생각 중"],
        ["kiss", "💋 뽀뽀"],
        ["surprise", "❗ 깜짝"],
        ["stay", "✋ 기다려"],
        ["howl", "🎤 노래하기"],
        ["gift", "🎁 선물 주기"],
        ["bubbles", "🫧 비눗방울"],
        ["photo", "📸 사진 찍기"],
        ["bath", "🛁 목욕하기"],
        ["birthday", "🎂 생일 축하"],
        ["butterfly", "🦋 나비 잡기"],
        ["snow", "❄️ 눈 내리기"],
        ["rain", "🌧 비 내리기"],
        ["star", "🌠 별똥별"],
        ["followme", "🐾 따라와 (10초)"],
        ["tag", "🏃 잡기 놀이"],
        ["drink", "💧 물 마시기"],
        ["doorbell", "📦 딩동! 택배"],
        ["cat", "🐈 냥이 친구 부르기"],
        ["clinic", "🏥 병원 놀이"],
        ["yarn", "🧶 털실 공 놀이 (켜기/끄기)"],
        ["focus", "🍅 집중 타이머 25분 (시작/멈춤)"],
        ["bed", "🛏️ 방석으로 가기"],
        ["perch", "🪟 창 위로 올라가기"],
        ["down", "⬇️ 창에서 내려오기"],
      ].map(([t, label]) => ({ label, click: () => sendCommand(`trick:${t}`) })),
    },
    { label: "🎾 공 던져 주기", click: () => sendCommand("ball") },
    ...(settings.asleep ? [] : [{ label: "💤 재우기 (자고 나면 사라져요)", click: () => sendCommand("sleep") }]),
    { type: "separator" },
    {
      label: "🔊 소리 (말하기)",
      type: "checkbox",
      checked: settings.sound,
      click: (item) => update({ sound: item.checked }),
    },
    {
      label: "📏 크기",
      submenu: sizes.map(([value, label]) => ({
        label,
        type: "radio",
        checked: settings.size === value,
        click: () => update({ size: value }),
      })),
    },
  ]
  if (displays.length > 1) {
    template.push({
      label: "🖥️ 다른 모니터로 보내기",
      click: () => {
        const idx = displays.findIndex((d) => d.id === targetDisplay().id)
        update({ displayId: displays[(idx + 1) % displays.length].id })
        fitToDisplay()
      },
    })
  }
  if (process.platform === "win32" || process.platform === "darwin") {
    template.push({
      label: "🚀 컴퓨터 켜면 자동으로 나오기",
      type: "checkbox",
      checked: getAutoStart(),
      click: (item) => setAutoStart(item.checked),
    })
  }
  template.push(
    { label: "⚙️ 설정 (이름·사진 바꾸기)", click: openSettings },
    {
      label: visible ? `🙈 ${name} 잠깐 숨기기` : `👀 ${name} 다시 보이기`,
      click: () => {
        if (!petWin || petWin.isDestroyed()) return
        if (petWin.isVisible()) {
          petWin.hide()
          update({ hidden: true })
        } else showPet()
      },
    },
    { type: "separator" },
    ...(updateReady
      ? [{ label: `🎁 새 버전으로 업데이트 (${updateReady})`, click: installUpdate }]
      : [{ label: `🔄 업데이트 확인 (지금 ${app.getVersion()})`, click: () => checkForUpdates(true) }]),
    { label: "종료", click: () => app.quit() },
  )
  tray.setContextMenu(Menu.buildFromTemplate(template))
  tray.setToolTip(`${name} (클릭하면 메뉴)`)
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(ASSETS, "tray.png"))
  const icon2x = nativeImage.createFromPath(path.join(ASSETS, "tray@2x.png"))
  if (!icon2x.isEmpty()) icon.addRepresentation({ scaleFactor: 2, buffer: icon2x.toPNG() })
  tray = new Tray(icon)
  tray.on("click", () => tray.popUpContextMenu())
  buildTrayMenu()
}

// ---------- IPC ----------
ipcMain.handle("get-settings", () => publicSettings())
ipcMain.on("set-ignore", (e, ignore) => {
  const w = BrowserWindow.fromWebContents(e.sender)
  if (w && !w.isDestroyed()) w.setIgnoreMouseEvents(ignore, { forward: true })
})
// The dog is being carried past the edge of its monitor: if the cursor is now over another
// monitor, move the dog's window there and tell the dog where the cursor is in the new window.
ipcMain.handle("carry-to-cursor", () => {
  if (!petWin || petWin.isDestroyed()) return null
  const p = screen.getCursorScreenPoint()
  const d = screen.getDisplayNearestPoint(p)
  if (d.id === targetDisplay().id) return null
  update({ displayId: d.id })
  fitToDisplay()
  petWin.setAlwaysOnTop(true, "screen-saver")
  return { x: p.x - d.workArea.x, y: p.y - d.workArea.y }
})
ipcMain.handle("get-cursor", () => {
  const p = screen.getCursorScreenPoint()
  const b = petWin && !petWin.isDestroyed() ? petWin.getBounds() : { x: 0, y: 0 }
  return { x: p.x - b.x, y: p.y - b.y }
})
ipcMain.handle("update-settings", (_e, patch) => {
  const allowed = {}
  if (typeof patch.name === "string") allowed.name = patch.name.slice(0, 20)
  if (["small", "medium", "large"].includes(patch.size)) allowed.size = patch.size
  if (typeof patch.sound === "boolean") allowed.sound = patch.sound
  if (typeof patch.ownerName === "string") allowed.ownerName = patch.ownerName.slice(0, 10)
  if (typeof patch.care === "boolean") allowed.care = patch.care
  if (typeof patch.weatherOn === "boolean") allowed.weatherOn = patch.weatherOn
  if (typeof patch.perchOn === "boolean") allowed.perchOn = patch.perchOn
  if (typeof patch.bedOn === "boolean") allowed.bedOn = patch.bedOn
  if (typeof patch.catOn === "boolean") allowed.catOn = patch.catOn
  if (typeof patch.xmasOn === "boolean") allowed.xmasOn = patch.xmasOn
  if (typeof patch.city === "string" && CITIES[patch.city]) allowed.city = patch.city
  update(allowed)
  if (typeof patch.autoStart === "boolean") setAutoStart(patch.autoStart)
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.setTitle(`${dogName()} 설정`)
  return publicSettings()
})
ipcMain.handle("choose-photo", () => choosePhoto())
ipcMain.handle("reset-photo", () => resetPhoto())
ipcMain.on("pet-command", (_e, type) => {
  if (type === "chat") openChat()
  else if (type === "clinic") openClinic()
  else if (type === "hide-sleep") {
    if (petWin && !petWin.isDestroyed()) petWin.hide()
    update({ hidden: true, asleep: true })
  } else sendCommand(type)
})
ipcMain.on("chat-send", (_e, text) => {
  if (!petWin || petWin.isDestroyed()) return
  showPet()
  petWin.webContents.send("chat", String(text).slice(0, 200))
})
ipcMain.on("chat-reply", (_e, text) => {
  if (chatWin && !chatWin.isDestroyed()) chatWin.webContents.send("chat-reply", text)
})

// ---------- other apps' windows, so 뽀식이 can climb on top of them ----------
let lastEdges = ""
let lastRaw = 0
ipcMain.handle("perch-status", () => ({
  platform: process.platform,
  on: settings.perchOn !== false,
  running: winwatch.status.running,
  lists: winwatch.status.lists,
  error: winwatch.status.error,
  raw: lastRaw,
  edges: lastEdges ? JSON.parse(lastEdges).length : 0,
}))
function syncWindowWatch() {
  if (settings.perchOn === false || SMOKE_DIR) {
    winwatch.stop()
    if (petWin && !petWin.isDestroyed()) petWin.webContents.send("windows", [])
    lastEdges = ""
    return
  }
  winwatch.start((raw) => {
    if (!petWin || petWin.isDestroyed() || !petWin.isVisible()) return
    lastRaw = raw.length
    let edges = []
    try {
      edges = winwatch.topEdges(raw, (r) => screen.screenToDipRect(null, r), petWin.getBounds())
    } catch (e) {
      winwatch.status.error = String(e && e.message)
    }
    const key = JSON.stringify(edges)
    if (key === lastEdges) return
    lastEdges = key
    petWin.webContents.send("windows", edges)
  }, path.join(app.getPath("userData"), "windows-watch.log"))
}
app.on("will-quit", () => winwatch.stop())

// ---------- weather (Open-Meteo: free, no key; only the chosen city's position is sent) ----------
const CITIES = {
  서울: [37.57, 126.98], 인천: [37.46, 126.71], 수원: [37.26, 127.03], 성남: [37.42, 127.13], 고양: [37.66, 126.83],
  용인: [37.24, 127.18], 춘천: [37.88, 127.73], 강릉: [37.75, 128.88], 원주: [37.34, 127.92], 청주: [36.64, 127.49],
  천안: [36.81, 127.11], 대전: [36.35, 127.38], 세종: [36.48, 127.29], 전주: [35.82, 127.15], 광주: [35.16, 126.85],
  목포: [34.81, 126.39], 여수: [34.76, 127.66], 대구: [35.87, 128.6], 포항: [36.02, 129.34], 안동: [36.57, 128.73],
  부산: [35.18, 129.08], 울산: [35.54, 129.31], 창원: [35.23, 128.68], 진주: [35.18, 128.11], 제주: [33.5, 126.53],
}
let lastWeather = null

function weatherWord(code) {
  if (code === 0) return ["맑음", "☀️"]
  if (code <= 2) return ["구름 조금", "🌤️"]
  if (code === 3) return ["흐림", "☁️"]
  if (code === 45 || code === 48) return ["안개", "🌫️"]
  if (code >= 51 && code <= 67) return ["비", "🌧️"]
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ["눈", "🌨️"]
  if (code >= 80 && code <= 82) return ["소나기", "🌦️"]
  if (code >= 95) return ["천둥번개", "⛈️"]
  return ["흐림", "☁️"]
}

async function fetchWeather() {
  if (settings.weatherOn === false || SMOKE_DIR) return
  const city = CITIES[settings.city] ? settings.city : "서울"
  const [lat, lon] = CITIES[city]
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    "&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
    "&timezone=Asia%2FSeoul&forecast_days=1"
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    const res = await fetch(url, { signal: ctrl.signal })
    clearTimeout(timer)
    if (!res.ok) return
    const j = await res.json()
    const code = Number(j.current?.weather_code)
    const [word, icon] = weatherWord(code)
    const [dayWord] = weatherWord(Number(j.daily?.weather_code?.[0]))
    lastWeather = {
      city,
      code,
      word,
      icon,
      temp: Math.round(Number(j.current?.temperature_2m)),
      max: Math.round(Number(j.daily?.temperature_2m_max?.[0])),
      min: Math.round(Number(j.daily?.temperature_2m_min?.[0])),
      rain: Math.round(Number(j.daily?.precipitation_probability_max?.[0]) || 0),
      dayWord,
      at: Date.now(),
    }
    if (petWin && !petWin.isDestroyed()) petWin.webContents.send("weather", lastWeather)
    buildTrayMenu()
  } catch {
    // offline: try again next time
  }
}

function weatherMenuItem() {
  if (settings.weatherOn === false) return null
  if (!lastWeather) return { label: `🌤️ ${settings.city || "서울"} 날씨 불러오는 중…`, enabled: false }
  const w = lastWeather
  return { label: `${w.icon} ${w.city} ${w.temp}°C ${w.word} (최고 ${w.max}° / 최저 ${w.min}°, 비 ${w.rain}%)`, enabled: false }
}

// ---------- 기분·친밀도 (kept by the pet window, stored here) ----------
ipcMain.on("save-pet-state", (_e, st) => {
  if (!st || typeof st !== "object") return
  const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0))
  settings.petState = {
    mood: num(st.mood, 0, 100),
    bond: num(st.bond, 0, 1e7),
    day: String(st.day || "").slice(0, 40),
    daily: st.daily && typeof st.daily === "object" ? Object.fromEntries(Object.entries(st.daily).slice(0, 20).map(([k, v]) => [String(k).slice(0, 20), num(v, 0, 1000)])) : {},
    at: num(st.at, 0, 1e15),
    level: num(st.level, 1, 10),
    title: String(st.title || "").slice(0, 20),
    face: String(st.face || "").slice(0, 4),
    word: String(st.word || "").slice(0, 10),
    bedX: Math.min(1, Math.max(0, Number(st.bedX) || 0.86)),
    advent: Array.isArray(st.advent) ? [...new Set(st.advent.map((n) => Math.round(Number(n))).filter((n) => n >= 1 && n <= 25))] : [],
    adventYear: num(st.adventYear, 0, 3000),
    santaYear: num(st.santaYear, 0, 3000),
    xmasHat: ["santa", "antlers", "none"].includes(st.xmasHat) ? st.xmasHat : "santa",
  }
  saveSettings()
  buildTrayMenu()
})

function moodMenuItem() {
  const p = settings.petState
  if (!p) return { label: "😊 기분·친밀도: 쓰다듬고 놀아 주면 올라가요", enabled: false }
  return { label: `${p.face} 기분 ${p.word} (${p.mood}) · ❤️ 친밀도 Lv.${p.level} ${p.title}`, enabled: false }
}

// ---------- reminders ("3시에 회의 알려줘") ----------
function shortWhen(ms) {
  const d = new Date(ms)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.floor((d - today) / 86400000)
  const day = diff === 0 ? "오늘" : diff === 1 ? "내일" : `${d.getMonth() + 1}/${d.getDate()}`
  return `${day} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

function reminderMenu() {
  const list = sortedReminders()
  return {
    label: list.length ? `⏰ 알림 (${list.length}개)` : "⏰ 알림",
    submenu: [
      ...(list.length
        ? list.slice(0, 15).map((r) => ({
            label: `${shortWhen(r.at)}  ${r.text || "약속"}   ✕ 지우기`,
            click: () => removeReminder(r.id),
          }))
        : [{ label: "예약된 알림이 없어요", enabled: false }]),
      { type: "separator" },
      { label: "➕ 알림 만들기 (대화 창에서 \"3시에 회의 알려줘\")", click: openChat },
      ...(list.length ? [{ label: "🗑 모두 지우기", click: () => update({ reminders: [] }) }] : []),
      { type: "separator" },
      {
        label: "💧 일상 챙기기 (기지개·물·밥 시간)",
        type: "checkbox",
        checked: settings.care !== false,
        click: (item) => update({ care: item.checked }),
      },
    ],
  }
}

const ownerLabel = () => (settings.ownerName ? `${settings.ownerName}님` : "주인님")
const sortedReminders = () => [...(settings.reminders || [])].sort((a, b) => a.at - b.at)

ipcMain.handle("add-reminder", (_e, { at, text }) => {
  const when = Number(at)
  if (!Number.isFinite(when) || when < Date.now() - 60000) return false
  const list = sortedReminders()
  if (list.length >= 50) return false
  list.push({ id: `${when}-${Math.random().toString(36).slice(2, 7)}`, at: when, text: String(text || "").slice(0, 40) })
  update({ reminders: list.sort((a, b) => a.at - b.at) })
  return true
})
ipcMain.handle("list-reminders", () => sortedReminders())
ipcMain.handle("clear-reminders", () => {
  const n = (settings.reminders || []).length
  update({ reminders: [] })
  return n
})

function removeReminder(id) {
  update({ reminders: (settings.reminders || []).filter((r) => r.id !== id) })
}

function fireReminder(r, late) {
  const what = r.text || "약속"
  const text = late
    ? `${ownerLabel()}! 아까 "${what}" 알려 드리기로 했는데… 컴퓨터가 꺼져 있었어요! ⏰`
    : `⏰ ${ownerLabel()}! "${what}" 시간이에요! 왈왈!`
  sendCommand("remind", { text })
  if (Notification.isSupported()) {
    new Notification({ title: `🐶 ${dogName()}의 알림`, body: late ? `아까: ${what}` : `${what} 시간이에요!`, silent: false }).show()
  }
}

function checkReminders() {
  const now = Date.now()
  const due = (settings.reminders || []).filter((r) => r.at <= now)
  if (!due.length) return
  update({ reminders: settings.reminders.filter((r) => r.at > now) })
  // Missed by more than 6 hours (PC was off): drop quietly. A few minutes late: just ring.
  for (const r of due) if (now - r.at < 6 * 60 * 60 * 1000) fireReminder(r, now - r.at > 5 * 60 * 1000)
}

// ---------- smoke test (Linux CI / dev only) ----------
async function runSmokeTest() {
  fs.mkdirSync(SMOKE_DIR, { recursive: true })
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const js = (code) => petWin.webContents.executeJavaScript(code)
  // [label, setup code (run in the pet window), ms to wait before the shot]
  const steps = [
    ["01-landed", "", 2500],
    ["02-walk", "doAction('walk', { targetX: 100 }); S.facing = -1", 400],
    ["03-run", "doAction('run', { targetX: 1100 })", 250],
    ["04-sit", "doAction('sit', { duration: 99999 })", 700],
    ["05-sleep", "doAction('sleep', { duration: 99999 })", 700],
    ["06-bow", "doAction('bow', { duration: 99999 })", 700],
    ["07-chat-paw", "window.dispatchChat('손')", 700],
    ["08-chat-love", "window.dispatchChat('사랑해')", 500],
    ["09-chat-name", "window.dispatchChat('내 이름은 민지야')", 500],
    ["10-chat-treat", "window.dispatchChat('간식 줄까?')", 2500],
    ["11-drag", "doAction('drag'); S.y = 200", 400],
    ["12-bang", "window.dispatchChat('빵!')", 900],
    ["13-shy", "window.dispatchChat('얼굴!')", 700],
    ["14-highfive", "window.dispatchChat('하이파이브')", 700],
    ["15-beg", "doAction('beg', { duration: 99999 })", 700],
    ["16-belly", "window.dispatchChat('배 쓰담쓰담')", 700],
    ["17-yawn", "window.dispatchChat('하품')", 700],
    ["18-zoomies", "startZoomies()", 900],
    ["19-chase", "startChase()", 700],
    ["20-peek", "S.x = 300; startPeek()", 9000],
    ["21-dblclick-bang", "window.dispatchEvent(new MouseEvent('dblclick', { clientX: S.x + S.w / 2, clientY: S.y + S.h / 2 }))", 600],
    ["22-rub", "for (let i = 0; i < 14; i++) trackRub(S.x + S.w / 2 + (i % 2 ? 20 : -20), performance.now())", 600],
    ["23-nap", "window.__idle(400)", 800],
    ["24-welcome", "window.__idle(1)", 600],
    ["25-chat-zoomies", "window.dispatchChat('우다다')", 600],
    ["26-shake", "window.dispatchChat('몸 털어')", 500],
    ["27-sniff", "window.dispatchChat('킁킁')", 900],
    ["28-hop", "window.dispatchChat('깡충깡충')", 500],
    ["29-roll", "window.dispatchChat('데굴데굴')", 450],
    ["30-dance", "window.dispatchChat('춤춰')", 400],
    ["31-wave", "window.dispatchChat('인사해')", 300],
    ["32-doze", "window.dispatchChat('꾸벅꾸벅 졸아')", 800],
    ["33-squat", "window.dispatchChat('운동하자')", 950],
    ["34-yay", "window.dispatchChat('야호!')", 500],
    ["35-think", "window.dispatchChat('생각 중?')", 500],
    ["36-kiss", "window.dispatchChat('뽀뽀')", 400],
    ["37-surprise", "window.dispatchChat('깜짝!')", 400],
    ["38-stay", "window.dispatchChat('기다려')", 600],
    ["39-howl", "window.dispatchChat('노래해')", 600],
    ["40-gift", "window.dispatchChat('선물')", 3500],
    ["41-bubbles", "window.dispatchChat('비눗방울')", 900],
    ["42-photo", "window.dispatchChat('사진 찍자')", 250],
    ["43-bath", "window.dispatchChat('목욕하자')", 1200],
    ["44-birthday", "window.dispatchChat('생일 축하해')", 700],
    ["45-name", "window.dispatchChat('내 이름은 민지야')", 400],
    ["46-call", "window.__callOwner()", 400],
    ["47-butterfly", "window.dispatchChat('나비다!')", 2500],
    ["48-snow", "window.dispatchChat('눈 와')", 2200],
    ["49-rain", "window.dispatchChat('비 와')", 900],
    ["50-star", "window.dispatchChat('별똥별')", 600],
    ["51-followme", "S.mouseX = 1100; S.mouseY = 700; window.dispatchChat('따라와')", 1500],
    ["52-tag", "S.mouseX = S.x + 60; S.mouseY = 700; window.dispatchChat('잡아봐')", 1200],
    ["53-drink", "window.dispatchChat('물 마셔')", 500],
    ["54-doorbell", "window.dispatchChat('딩동!')", 2600],
    ["55-remind-add", "window.dispatchChat('3시에 회의 알려줘')", 900],
    ["56-remind-list", "window.dispatchChat('10분 뒤에 라면 알려줘'); setTimeout(() => window.dispatchChat('알림 보여줘'), 400)", 1200],
    ["57-remind-ring", "window.pet.addReminder(Date.now() + 300, '산책')", 13000],
    ["58-care-stretch", "S.idleSeconds = 0; S.script = null; S.game = null; Object.assign(__care.CARE, { activeSince: Date.now() - 7200e3, lastStretch: Date.now() - 3700e3 }); __care.careTick()", 900],
    ["59-care-lunch", "S.script = null; __care.CARE.lastStretch = Date.now(); __care.careTick(Date.now(), new Date(2026, 11, 3, 12, 45))", 1500],
    ["60-remind-clear", "window.dispatchChat('알림 다 지워줘')", 600],
    ["61-mood-status", "window.dispatchChat('기분 어때?')", 600],
    ["62-sulky", "__mood.MOOD.mood = 10; S.script = null; pickNext(); S.idleSeconds = 0; window.dispatchChat('친밀도 알려줘')", 700],
    ["63-unsulk", "__mood.MOOD.mood = 10; window.pet.command('treat')", 4500],
    ["65-weather-brief", "__weather.WX.briefed = ''; S.script = null; S.game = null; S.idleSeconds = 0; __weather.onWeather({ city: '서울', code: 61, word: '비', icon: '🌧️', temp: 4, max: 7, min: 1, rain: 80, dayWord: '비', at: Date.now() })", 1200],
    ["66-weather-rain", "__weather.WX.lastRainShow = 0; S.script = null; __weather.weatherTick()", 2200],
    ["67-weather-chat", "window.dispatchChat('오늘 날씨 어때?')", 800],
    ["68-season", "__weather.placeDecoration(); S.script = null; doAction('wag', { line: __weather.seasonInfo(new Date(2026, 11, 25)).line, duration: 3000 })", 700],
    ["69-perch-climb", "S.script = null; S.game = null; S.x = 400; __perch.onWindows([{ id: 'w1', left: 300, right: 900, top: 560 }]); __perch.climbWindow(true)", 1600],
    ["70-perch-ride", "__perch.onWindows([{ id: 'w1', left: 420, right: 1020, top: 470 }])", 500],
    ["71-perch-fall", "__perch.onWindows([])", 1800],
    ["72-perch-drop", "__perch.onWindows([{ id: 'w2', left: 200, right: 1100, top: 640 }]); S.perch = null; S.x = 500; S.y = 100; S.vx = 0; S.vy = 0; doAction('fall')", 1500],
    ["73-perch-down", "window.dispatchChat('내려와')", 1500],
    ["74-perch-none", "__perch.onWindows([]); window.dispatchChat('창 위로 올라가')", 900],
    ["75-bed-rest", "S.perch = null; S.script = null; S.x = 100; __bed.restOnBed(true)", 5000],
    ["76-bed-nap", "S.x = 200; S.napping = false; doAction('idle'); handleIdle(400)", 4500],
    ["77-bed-wake", "handleIdle(0)", 800],
    ["78-yarn", "S.perch = null; S.mouseX = 640; S.mouseY = 520; toggleYarn()", 3500],
    ["79-yarn-off", "toggleYarn()", 900],
    ["80-focus", "window.dispatchChat('1분 집중')", 4000],
    ["81-focus-end", "__focus.FOCUS.until = Date.now() - 1; __focus.focusTick()", 2600],
    ["82-focus-stop", "window.dispatchChat('집중 그만')", 700],
    ["83-cat-enter", "S.perch = null; S.script = null; S.x = 700; doAction('idle'); __cat.startCatVisit(true, 'greet')", 4200],
    ["84-cat-sit", "", 3500],
    ["85-cat-chase", "endGame(); doAction('idle'); S.x = 300; __perch.onWindows([{ id: 'w9', left: 40, right: 1240, top: 600 }]); __cat.startCatVisit(true, 'chase')", 9000],
    ["95-xmas-hat", "endGame(); S.perch = null; __xmas.XMAS.forceDate = new Date(2026, 11, 7, 10); __xmas.XMAS.on = true; __xmas.XMAS.hat = 'santa'; S.x = 500; doAction('sit', { duration: 3000 })", 800],
    ["96-xmas-walk", "doAction('walk', { targetX: 900 })", 1200],
    ["97-xmas-gift", "__xmas.XMAS.opened = []; S.x = 400; doAction('idle'); __xmas.bringGift(true)", 1500],
    ["98-xmas-open", "__xmas.openGift()", 1500],
    ["99-xmas-snowman", "S.script = null; doAction('idle'); __xmas.addSnow(0.8); __xmas.buildSnowman(true)", 3500],
    ["100-xmas-prints", "doAction('walk', { targetX: 150 })", 2500],
    ["101-xmas-antlers", "__xmas.switchHat(true)", 900],
    ["102-xmas-santa", "__xmas.XMAS.hat = 'santa'; endGame(); doAction('idle'); __xmas.santaRun(true)", 4200],
    ["86-cat-nap", "endGame(); doAction('idle'); S.x = 200; __perch.onWindows([]); __cat.startCatVisit(true, 'nap')", 16000],
    ["64-levelup", "__mood.MOOD.bond = 28; __mood.MOOD.daily = { first: 1 }; __mood.gain('treat')", 2200],
  ]
  for (const [label, code, ms] of steps) {
    if (process.env.SMOKE_ONLY && !new RegExp(process.env.SMOKE_ONLY).test(label)) continue // dev: run a few steps
    if (code) await js(code)
    await wait(ms)
    const img = await petWin.webContents.capturePage()
    fs.writeFileSync(path.join(SMOKE_DIR, `${label}.png`), img.toPNG())
    const state = await js("window.__petState && window.__petState()")
    fs.appendFileSync(path.join(SMOKE_DIR, "log.txt"), `${label}: ${JSON.stringify(state)}\n`)
    if (state && !state.pic) fs.appendFileSync(path.join(SMOKE_DIR, "log.txt"), `!!! ${label}: the dog is not visible\n`)
  }
  const note = (t) => fs.appendFileSync(path.join(SMOKE_DIR, "log.txt"), t + "\n")
  // Clinic: open the window, treat one patient with the right tools, take a picture.
  if (!process.env.SMOKE_ONLY || /clinic/.test(process.env.SMOKE_ONLY)) {
    openClinic()
    await wait(2500)
    const cj = (code) => clinicWin.webContents.executeJavaScript(code)
    await cj("__clinic.use('shot')")
    await wait(300)
    await wait(3500)
    // Treat the patient, waiting for each treatment animation to finish.
    await cj("(async () => { for (const s of __clinic.state.c.steps) { await __clinic.use(s[0]) } })()")
    await wait(1500)
    fs.writeFileSync(path.join(SMOKE_DIR, "90-clinic.png"), (await clinicWin.capturePage()).toPNG())
    // A picture of each treatment in the middle of its animation.
    const shots = { stetho: 1000, thermo: 1500, light: 1100, pill: 700, shot: 1500, disinfect: 1100, bandage: 1300, brush: 1100, earclean: 1100, water: 900, treat: 800, hug: 500 }
    if (process.env.SMOKE_TOOLS) for (const k of Object.keys(shots)) if (!process.env.SMOKE_TOOLS.split(",").includes(k)) delete shots[k]
    for (const [tool, ms] of Object.entries(shots)) {
      await cj(`window.__done = false; __clinic.PROCEDURE.${tool}({ focus: ${tool === "earclean" ? "'ear'" : "null"}, temp: 38.9 }, true).then(() => (window.__done = true)).catch((e) => { window.__done = true; window.__err = String(e && e.stack) }); 0`)
      await wait(ms)
      fs.writeFileSync(path.join(SMOKE_DIR, `91-${tool}.png`), (await clinicWin.capturePage()).toPNG())
      note(`91-${tool}: ${await cj("JSON.stringify({ err: window.__err || null, done: window.__done, pose: document.getElementById('dog').src.split('/').pop(), tool: getComputedStyle(document.getElementById('tool')).opacity, fx: document.getElementById('fx').children.length })")}`)
      for (let i = 0; i < 40 && !(await cj("window.__done")); i++) await wait(100)
      await cj("document.querySelectorAll('.sticker').forEach((e) => e.remove()); __clinic.hideTool(); __clinic.setPose('sit')")
    }
    note(`90-clinic: badges=${settings.clinicBadges} say=${JSON.stringify(await cj("document.getElementById('say').textContent"))} pet=${JSON.stringify(await js("window.__petState()"))}`)
    clinicWin.close()
    await wait(500)
  }
  // Sleep mode: the dog dozes, fades and the window hides; waking brings it back.
  await js("doAction('idle')")
  sendCommand("sleep")
  await wait(1500)
  note(`sleep+1.5s: visible=${petWin.isVisible()} ${JSON.stringify(await js("window.__petState()"))}`)
  await wait(4500)
  note(`sleep+6s: visible=${petWin.isVisible()} asleep=${settings.asleep}`)
  sendCommand("wake")
  await wait(800)
  note(`wake: visible=${petWin.isVisible()} asleep=${settings.asleep} ${JSON.stringify(await js("window.__petState()"))}`)
  app.quit()
}

// ---------- auto update ----------
let updateReady = null // the downloaded version, waiting to be installed
let manualCheck = false

function setupUpdater() {
  if (!autoUpdater || !app.isPackaged || SMOKE_DIR) return
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on("update-available", (info) => {
    if (manualCheck) sendCommand("announce", { text: `새 버전(${info.version})을 받는 중이에요! 조금만 기다려 주세요~` })
  })
  autoUpdater.on("update-not-available", () => {
    if (manualCheck) sendCommand("announce", { text: `지금이 최신 버전이에요! (${app.getVersion()}) 왈!` })
    manualCheck = false
  })
  autoUpdater.on("update-downloaded", (info) => {
    manualCheck = false
    updateReady = info.version
    buildTrayMenu()
    sendCommand("announce", { text: "새 버전이 왔어요! 🎁 메뉴에서 업데이트를 누르거나, 다음에 켤 때 저절로 바뀌어요!" })
  })
  autoUpdater.on("error", () => {
    if (manualCheck) sendCommand("announce", { text: "인터넷이 안 되나 봐요… 나중에 다시 확인해 볼게요!" })
    manualCheck = false
  })
  setTimeout(() => checkForUpdates(false), 30 * 1000)
  setInterval(() => checkForUpdates(false), 6 * 60 * 60 * 1000)
}

function checkForUpdates(manual) {
  if (!autoUpdater || !app.isPackaged) {
    if (manual) sendCommand("announce", { text: "개발용으로 켠 뽀식이는 업데이트를 확인할 수 없어요." })
    return
  }
  if (updateReady) return
  manualCheck = manual
  autoUpdater.checkForUpdates().catch(() => {})
}

function installUpdate() {
  if (!autoUpdater) return
  // Silent install, then start the new 뽀식이 right away.
  autoUpdater.quitAndInstall(true, true)
}

// ---------- lifecycle ----------
app.on("second-instance", () => sendCommand("come"))

app.whenReady().then(() => {
  loadSettings()
  createPetWindow()
  createTray()
  screen.on("display-metrics-changed", fitToDisplay)
  screen.on("display-added", () => {
    fitToDisplay()
    buildTrayMenu()
  })
  screen.on("display-removed", () => {
    fitToDisplay()
    buildTrayMenu()
  })
  if (!settings.welcomed && !SMOKE_DIR) {
    if (process.platform === "win32") {
      tray.displayBalloon({
        title: "뽀식이가 나왔어요!",
        content: "여기 작은 강아지 아이콘을 누르면 간식 주기, 재우기, 설정, 종료 메뉴가 있어요.",
        iconType: "info",
      })
    }
    update({ welcomed: true })
  }
  // First time: once 뽀식이 has landed, open the chat so it can ask the owner's name.
  if (!settings.ownerName && !settings.askedName && !SMOKE_DIR) {
    setTimeout(() => {
      update({ askedName: true })
      openChat()
    }, 6000)
  }
  if (SMOKE_DIR) petWin.webContents.once("did-finish-load", runSmokeTest)
  setupUpdater()
  petWin.webContents.once("did-finish-load", () => setTimeout(checkReminders, 8000))
  setInterval(checkReminders, 10 * 1000)
  setTimeout(fetchWeather, 10 * 1000)
  syncWindowWatch()
  setInterval(fetchWeather, 30 * 60 * 1000)
})

app.on("window-all-closed", (e) => e.preventDefault())
