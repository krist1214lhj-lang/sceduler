const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("pet", {
  getSettings: () => ipcRenderer.invoke("get-settings"),
  updateSettings: (patch) => ipcRenderer.invoke("update-settings", patch),
  choosePhoto: () => ipcRenderer.invoke("choose-photo"),
  resetPhoto: () => ipcRenderer.invoke("reset-photo"),
  getCursor: () => ipcRenderer.invoke("get-cursor"),
  carryToCursor: () => ipcRenderer.invoke("carry-to-cursor"),
  setIgnore: (ignore) => ipcRenderer.send("set-ignore", ignore),
  command: (type) => ipcRenderer.send("pet-command", type),
  onSettings: (fn) => ipcRenderer.on("settings", (_e, data) => fn(data)),
  onCommand: (fn) => ipcRenderer.on("command", (_e, data) => fn(data)),
  onIdle: (fn) => ipcRenderer.on("idle", (_e, seconds) => fn(seconds)),
  // conversation: chat window -> main -> pet window, and the dog's reply back
  sendChat: (text) => ipcRenderer.send("chat-send", text),
  onChat: (fn) => ipcRenderer.on("chat", (_e, text) => fn(text)),
  chatReply: (text) => ipcRenderer.send("chat-reply", text),
  onChatReply: (fn) => ipcRenderer.on("chat-reply", (_e, text) => fn(text)),
  // reminders ("3시에 회의 알려줘"): kept by the main process so they survive a restart
  // 기분·친밀도: saved quietly (no settings broadcast)
  perchStatus: () => ipcRenderer.invoke("perch-status"),
  onWindows: (fn) => ipcRenderer.on("windows", (_e, list) => fn(list)),
  onWeather: (fn) => ipcRenderer.on("weather", (_e, data) => fn(data)),
  clinicDone: () => ipcRenderer.invoke("clinic-done"),
  savePetState: (state) => ipcRenderer.send("save-pet-state", state),
  addReminder: (at, text) => ipcRenderer.invoke("add-reminder", { at, text }),
  listReminders: () => ipcRenderer.invoke("list-reminders"),
  clearReminders: () => ipcRenderer.invoke("clear-reminders"),
})
