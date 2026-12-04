const nameEl = document.getElementById("name")
const ownerEl = document.getElementById("owner")
const previewEl = document.getElementById("preview")
const soundEl = document.getElementById("sound")
const autoEl = document.getElementById("autoStart")
const careEl = document.getElementById("care")
const weatherEl = document.getElementById("weatherOn")
const perchEl = document.getElementById("perchOn")
const bedEl = document.getElementById("bedOn")
const catEl = document.getElementById("catOn")
const cityEl = document.getElementById("city")
const sizeButtons = [...document.querySelectorAll("#size button")]

function render(s) {
  if (document.activeElement !== nameEl) nameEl.value = s.rawName
  if (document.activeElement !== ownerEl) ownerEl.value = s.ownerName || ""
  nameEl.placeholder = s.customPhoto ? "예: 초코" : "뽀식이"
  if (s.photo) previewEl.src = s.photo
  document.getElementById("reset").style.display = s.customPhoto ? "" : "none"
  soundEl.checked = s.sound
  autoEl.checked = s.autoStart
  careEl.checked = s.care !== false
  weatherEl.checked = s.weatherOn !== false
  perchEl.checked = s.perchOn !== false
  bedEl.checked = s.bedOn !== false
  catEl.checked = s.catOn !== false
  document.getElementById("perchRow").style.display = s.perchSupported ? "" : "none"
  if (cityEl.options.length !== (s.cities || []).length) {
    cityEl.innerHTML = ""
    for (const c of s.cities || []) cityEl.add(new Option(c, c))
  }
  cityEl.value = s.city || "서울"
  cityEl.disabled = !weatherEl.checked
  sizeButtons.forEach((b) => b.classList.toggle("on", b.dataset.size === s.size))
}

window.pet.getSettings().then(render)
window.pet.onSettings(render)

let nameTimer = null
nameEl.addEventListener("input", () => {
  clearTimeout(nameTimer)
  nameTimer = setTimeout(() => window.pet.updateSettings({ name: nameEl.value }), 300)
})
let ownerTimer = null
ownerEl.addEventListener("input", () => {
  clearTimeout(ownerTimer)
  ownerTimer = setTimeout(() => window.pet.updateSettings({ ownerName: ownerEl.value.trim() }), 300)
})
soundEl.addEventListener("change", () => window.pet.updateSettings({ sound: soundEl.checked }))
catEl.addEventListener("change", () => window.pet.updateSettings({ catOn: catEl.checked }))
bedEl.addEventListener("change", () => window.pet.updateSettings({ bedOn: bedEl.checked }))
perchEl.addEventListener("change", () => window.pet.updateSettings({ perchOn: perchEl.checked }))
weatherEl.addEventListener("change", () => window.pet.updateSettings({ weatherOn: weatherEl.checked }))
cityEl.addEventListener("change", () => window.pet.updateSettings({ city: cityEl.value }))
careEl.addEventListener("change", () => window.pet.updateSettings({ care: careEl.checked }))
autoEl.addEventListener("change", () => window.pet.updateSettings({ autoStart: autoEl.checked }))
sizeButtons.forEach((b) => b.addEventListener("click", () => window.pet.updateSettings({ size: b.dataset.size })))
document.getElementById("choose").addEventListener("click", () => window.pet.choosePhoto())
document.getElementById("reset").addEventListener("click", () => window.pet.resetPhoto())
