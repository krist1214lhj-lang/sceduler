// 🎄 크리스마스 (December only): a Santa hat, an advent calendar of daily presents,
// snow that piles up (with paw prints and snowmen) and Santa's sleigh on Christmas Eve.
// A classic script loaded after pet.js: it uses pet.js's state (S) and helpers.

const XMAS = {
  on: true,
  opened: [], // advent days already opened this year
  santaYear: 0, // the year Santa's sleigh already came
  hat: "santa", // "santa" | "antlers" | "none"
  gift: null, // today's present on the floor
  snow: 0, // 0..1, how much snow lies on the floor
  snowmen: [],
  lastPrintX: null,
  forceDate: null, // smoke test: pretend it is this date
}
const today = () => XMAS.forceDate || new Date()
const isDecember = () => today().getMonth() === 11
const xmasActive = () => XMAS.on && isDecember()
function daysToChristmas() {
  const d = today()
  const xmas = new Date(d.getFullYear(), 11, 25)
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.round((xmas - start) / 86400000)
}

// Saved together with the dog's mood (pet.js calls these).
window.xmasLoad = (p) => {
  if (!p) return
  if (p.adventYear === today().getFullYear() && Array.isArray(p.advent)) XMAS.opened = p.advent
  XMAS.santaYear = p.santaYear || 0
  if (typeof p.xmasHat === "string") XMAS.hat = p.xmasHat
}
window.xmasSave = () => ({ advent: XMAS.opened, adventYear: today().getFullYear(), santaYear: XMAS.santaYear, xmasHat: XMAS.hat })
const xmasDirty = () => {
  MOOD.dirty = true
  saveMood()
}

// ---------- 🎅 the hat ----------
const HAT_SVG = {
  santa:
    "data:image/svg+xml," +
    encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 90'><path d='M12 70 Q28 12 68 8 Q94 10 92 42 Q80 24 62 28 Q72 50 84 70 Z' fill='#d62a2a'/><path d='M30 30 Q46 16 64 14' stroke='#ff6b6b' stroke-width='5' fill='none' stroke-linecap='round'/><circle cx='91' cy='44' r='10' fill='#fff'/><rect x='4' y='63' width='88' height='19' rx='9.5' fill='#fff'/></svg>",
    ),
  antlers:
    "data:image/svg+xml," +
    encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 70'><g stroke='#8a5a2b' stroke-width='7' stroke-linecap='round' fill='none'><path d='M32 66 L24 32 L10 14 M24 32 L32 10 M26 46 L12 44'/><path d='M68 66 L76 32 L90 14 M76 32 L68 10 M74 46 L88 44'/></g><circle cx='50' cy='66' r='5' fill='#d62a2a'/></svg>",
    ),
}
// Top of the head in each picture (fractions of the picture), measured from the pictures.
const HEAD = {
  front: [0.546, 0.05], sit: [0.668, 0.054], paw: [0.527, 0.054], shy: [0.478, 0.054], highfive: [0.455, 0.054],
  beg: [0.52, 0.054], yawn: [0.562, 0.054], jump: [0.686, 0.055], bow: [0.671, 0.295], eat: [0.66, 0.33],
  sleep: [0.82, 0.2], walk0: [0.708, 0.059], walk1: [0.708, 0.071], walk2: [0.694, 0.054], walk3: [0.698, 0.054],
  walk4: [0.696, 0.059], walk5: [0.714, 0.071], walk6: [0.706, 0.067], walk7: [0.704, 0.059],
  run0: [0.697, 0.059], run1: [0.713, 0.055], run2: [0.727, 0.055], run3: [0.711, 0.059],
}
const hatEl = document.createElement("img")
hatEl.className = "xmas-hat"
hatEl.alt = ""
spriteEl.appendChild(hatEl)

// pet.js calls this every frame after placing the picture.
window.xmasHat = (name, width, size, shift, flip) => {
  const head = HEAD[name]
  const show = xmasActive() && XMAS.hat !== "none" && S.sprite && head && size
  hatEl.style.display = show ? "block" : "none"
  if (!show) return
  const h = (width * size[1]) / size[0]
  const left = S.w / 2 - width / 2 + shift
  const top = S.h - h
  const fx = flip === 1 ? head[0] : 1 - head[0]
  const x = left + fx * width
  const y = top + head[1] * h
  const santa = XMAS.hat === "santa"
  const hw = S.w * (santa ? 0.4 : 0.5)
  const src = HAT_SVG[XMAS.hat]
  if (hatEl.dataset.kind !== XMAS.hat) {
    hatEl.src = src
    hatEl.dataset.kind = XMAS.hat
  }
  hatEl.style.width = `${hw}px`
  const lift = santa ? hw * 0.62 : hw * 0.62
  hatEl.style.transform = `translate(${x - hw / 2}px, ${y - lift}px) rotate(${santa ? -12 * flip : 0}deg) scaleX(${flip})`
}

function switchHat(asked) {
  XMAS.hat = XMAS.hat === "santa" ? "antlers" : XMAS.hat === "antlers" ? "none" : "santa"
  xmasDirty()
  const line = XMAS.hat === "santa" ? "산타 모자 쓱! 호호호~ 🎅" : XMAS.hat === "antlers" ? "루돌프 변신! 🦌 코가 빨개지는 것 같아요~" : "모자 벗었어요~ 시원하다!"
  doAction("jump", { line })
  return line
}

// ---------- 🎁 advent calendar ----------
const ADVENT = [
  ["첫 번째 선물! 🎄 크리스마스까지 매일 선물 상자를 가져올게요!", "jump"],
  ["산타 할아버지가 좋아하는 강아지는? …시베리안 허스키! 썰매 끌어야죠 🛷", "yay"],
  ["특별 간식 선물! 크리스마스 쿠키 맛 뼈다귀! 냠냠 🦴", "eat"],
  ["오늘의 행운: 따뜻한 말 한마디를 듣게 될 거예요 🍀", "think"],
  ["선물: 하얀 눈! ❄️ 눈 쌓이면 눈사람 만들어요!", "snow"],
  ["산타 할아버지께 편지 썼어요 ✉️ '간식 많이 주세요… 그리고 {o} 행복하게 해 주세요!'", "sit"],
  ["오늘은 크리스마스 댄스 선물! ♪ 징글징글~", "dance"],
  ["루돌프 코는 왜 빨갈까요? …추워서! 목도리 꼭 해요 🧣", "yay"],
  ["선물: 비눗방울! 🫧 반짝반짝 크리스마스 비눗방울!", "bubbles"],
  ["칭찬 선물: {o}, 오늘도 정말 잘하고 있어요! 👏", "highfive"],
  ["선물: 별똥별! ✨ 크리스마스 소원 빌어요!", "star"],
  ["따뜻한 코코아 한 잔 어때요? ☕ 저는 물 마실게요!", "drink"],
  ["눈사람이 제일 싫어하는 계절은? …여름! 녹아요~ ⛄", "yay"],
  ["선물: 하트 폭탄! 💕💕💕", "hearts"],
  ["오늘은 루돌프 변신! 🦌 (메뉴에서 모자를 바꿀 수 있어요)", "antlers"],
  ["선물: 눈사람 만들기! ⛄ 영차영차~", "snowman"],
  ["오늘의 운세: 크리스마스에 좋은 소식이 와요! 🎁", "think"],
  ["선물: 캐롤 부르기! 징글벨~ 징글벨~ 아우우~ 🎶", "howl"],
  ["오늘은 꼬옥 안아 주는 날! 🤗", "hug"],
  ["산타가 굴뚝으로 들어오는 이유는? …초인종이 없어서! 헤헤 🏠", "yay"],
  ["선물: 냥이 친구 초대! 🐈 같이 크리스마스 파티해요!", "cat"],
  ["오늘은 동지! 밤이 제일 긴 날이에요. 팥죽 대신 간식 먹어요~ 🥣", "eat"],
  ["내일이 크리스마스 이브! 산타 할아버지 오실 거예요! 🛷", "jump"],
  ["크리스마스 이브! 오늘 밤엔 하늘을 잘 봐요… 🌙✨", "sit"],
  ["메리 크리스마스!! 🎄🎅 제일 큰 선물은… 바로 저예요! 사랑해요 {o} 💕", "christmas"],
]

function adventDay() {
  const d = today()
  return d.getMonth() === 11 && d.getDate() <= 25 ? d.getDate() : 0
}

function bringGift(asked) {
  const day = adventDay()
  if (!XMAS.on || !day) {
    if (asked) say(isDecember() ? "선물 상자는 크리스마스까지만 와요~ 🎄" : "선물 상자는 12월에 와요! 🎄")
    return false
  }
  if (XMAS.opened.includes(day)) {
    if (asked) say(`오늘 선물은 벌써 열었어요! 내일 또 가져올게요 🎁 (크리스마스까지 ${daysToChristmas()}일)`)
    return false
  }
  if (XMAS.gift) {
    if (asked) say("선물 상자가 벌써 와 있어요! 눌러서 열어 봐요 🎁")
    return true
  }
  if (S.perch) hopDown()
  const el = document.createElement("div")
  el.className = "fx advent-gift"
  el.innerHTML = `<span class="box">🎁</span><span class="tag">12/${day}</span>`
  fxEl.appendChild(el)
  const x = clamp(S.x + S.w / 2 + (S.facing > 0 ? 1 : -1) * S.w * 0.75 - 24, 10, S.W - 60)
  el.style.left = `${x}px`
  el.style.top = `${S.H - 56}px`
  XMAS.gift = { el, x, day }
  const left = daysToChristmas()
  doAction("wag", { line: left > 0 ? `오늘의 선물 상자가 왔어요! 🎁 눌러서 열어 봐요! (크리스마스까지 ${left}일)` : "크리스마스 선물이 왔어요!! 🎁 얼른 열어 봐요!", duration: 4000 })
  return true
}

function isOverGift(cx, cy) {
  const g = XMAS.gift
  return Boolean(g && cx >= g.x - 4 && cx <= g.x + 56 && cy >= S.H - 64 && cy <= S.H)
}

function openGift() {
  const g = XMAS.gift
  if (!g) return
  XMAS.gift = null
  g.el.classList.add("open")
  setTimeout(() => g.el.remove(), 700)
  XMAS.opened.push(g.day)
  xmasDirty()
  gain("treat")
  const [text, act] = ADVENT[g.day - 1]
  const line = text.replaceAll("{o}", ownerLabel())
  spawnFx(["🎉", "✨", "🎄", "⭐"], 8)
  window.pet.chatReply(`🎁 12월 ${g.day}일의 선물\n${line}`)
  const show = () => setTimeout(() => say(line, 8000), 60)
  switch (act) {
    case "snow":
    case "dance":
    case "bubbles":
    case "star":
    case "drink":
    case "howl":
      SPECIAL[act]()
      return show()
    case "hearts":
      burstHearts()
      setTimeout(burstHearts, 400)
      doAction("happy", { duration: 2500 })
      return show()
    case "antlers":
      XMAS.hat = "antlers"
      xmasDirty()
      doAction("jump")
      return show()
    case "snowman":
      addSnow(0.6)
      setTimeout(() => buildSnowman(true), 600)
      return show()
    case "hug":
      burstHearts()
      doAction("come")
      return show()
    case "cat":
      show()
      return setTimeout(() => startCatVisit(true), 2500)
    case "christmas":
      SPECIAL.snow()
      burstHearts()
      setTimeout(() => SPECIAL.dance(), 3000)
      return show()
    default:
      doAction(act, { duration: 3000 })
      return show()
  }
}

// ---------- ❄️ snow that piles up ----------
const snowFloor = document.createElement("div")
snowFloor.className = "snow-floor"
document.body.insertBefore(snowFloor, document.getElementById("pet"))
let capEls = []

function addSnow(amount) {
  if (!XMAS.on) return
  XMAS.snow = clamp(XMAS.snow + amount, 0, 1)
  renderSnow()
}

function renderSnow() {
  const s = XMAS.snow
  snowFloor.style.height = `${s > 0.02 ? Math.round(4 + 14 * s) : 0}px`
  snowFloor.style.opacity = s > 0.02 ? 1 : 0
  // Snow caps on top of other windows.
  const edges = s > 0.15 && typeof PERCH !== "undefined" ? PERCH.edges : []
  while (capEls.length > edges.length) capEls.pop().remove()
  edges.forEach((e, i) => {
    if (!capEls[i]) {
      capEls[i] = document.createElement("div")
      capEls[i].className = "snow-cap"
      document.body.insertBefore(capEls[i], document.getElementById("pet"))
    }
    const h = Math.round(3 + 8 * s)
    capEls[i].style.cssText = `left:${e.left}px;top:${e.top - h + 2}px;width:${e.right - e.left}px;height:${h}px`
  })
  // Snowmen melt when the snow is gone.
  if (s <= 0.02 && XMAS.snowmen.length) {
    XMAS.snowmen.forEach((m) => m.classList.add("melt"))
    const gone = XMAS.snowmen
    XMAS.snowmen = []
    setTimeout(() => gone.forEach((m) => m.remove()), 1500)
    if (!careBusy()) say("눈사람이 녹았어요… 😢 또 만들어요!")
  }
}

// Snow falling (a trick, the winter weather or the real weather) adds to the pile.
const fallingSnow = weather
weather = (char, n, cls, ms) => {
  fallingSnow(char, n, cls, ms)
  if (char === "❄️") setTimeout(() => addSnow(0.35), ms * 0.6)
}

// Paw prints in the snow, and the snow slowly melting.
setInterval(() => {
  if (XMAS.snow < 0.2 || S.perch || !MOVING.has(S.action) || S.action === "fall") {
    XMAS.lastPrintX = null
    return
  }
  const fx = S.x + S.w / 2
  if (XMAS.lastPrintX !== null && Math.abs(fx - XMAS.lastPrintX) < 34) return
  XMAS.lastPrintX = fx
  const p = document.createElement("span")
  p.className = "fx paw-print"
  p.textContent = "🐾"
  p.style.left = `${fx - 9 - S.facing * S.w * 0.18}px`
  p.style.top = `${S.H - 14}px`
  p.style.transform = `rotate(${S.facing > 0 ? 90 : -90}deg)`
  fxEl.appendChild(p)
  setTimeout(() => p.remove(), 10000)
}, 120)
setInterval(() => {
  if (XMAS.snow > 0) {
    XMAS.snow = Math.max(0, XMAS.snow - 0.03)
    renderSnow()
  }
}, 60000)
setInterval(renderSnow, 1500) // windows move: keep the caps on them

function buildSnowman(asked) {
  if (XMAS.snow < 0.15) {
    if (!asked) return false
    // No snow yet: make it snow first, then build.
    SPECIAL.snow("눈이 와야 눈사람을 만들죠! 눈아 내려라~ ❄️")
    setTimeout(() => buildSnowman(true), 5200)
    return true
  }
  if (XMAS.snowmen.length >= 3) {
    if (asked) say("눈사람이 벌써 3개예요! 눈사람 가족이다~ ⛄⛄⛄")
    return false
  }
  if (S.perch) hopDown()
  const spotX = clamp(S.x + (S.facing > 0 ? S.w * 1.1 : -S.w * 0.6), 20, S.W - 80)
  const m = document.createElement("span")
  m.className = "fx snowman stage1"
  m.textContent = "⚪"
  m.style.left = `${spotX}px`
  m.style.top = `${S.H - 70}px`
  fxEl.appendChild(m)
  XMAS.snowmen.push(m)
  doAction("sit", { line: "눈사람 만들자! 영차~ 영차~ ⛄", duration: 3600 })
  setTimeout(() => m.classList.replace("stage1", "stage2"), 1200)
  setTimeout(() => {
    m.classList.replace("stage2", "stage3")
    m.textContent = "⛄"
    burstHearts()
    doAction("jump", { line: pick(["짜잔! 눈사람 완성! ⛄", "눈사람 친구 생겼다! 왈왈!"]) })
    gain("play")
  }, 2600)
  return true
}

// ---------- 🛷 Santa's sleigh ----------
function santaRun(asked) {
  if (!isDecember() && !XMAS.forceDate) {
    if (asked) say("산타 할아버지는 12월에 와요! 🎅")
    return false
  }
  if (document.querySelector(".sleigh")) return false
  if (S.perch) hopDown()
  const el = document.createElement("div")
  el.className = "fx sleigh"
  el.innerHTML = '<span class="ride">🦌🦌🛷🎅</span><span class="ho">호호호~ 메리 크리스마스!</span>'
  fxEl.appendChild(el)
  const t0 = performance.now()
  const dur = 9000
  let dropped = false
  const startX = S.W + 40
  const endX = -360
  doAction("jump", { line: "산타 할아버지다!!! 왈왈왈! 🎅" })
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur)
    const x = startX + (endX - startX) * t
    const y = 70 + Math.sin(t * Math.PI * 3) * 22
    el.style.transform = `translate(${x}px, ${y}px)`
    if (Math.random() < 0.35) {
      const s = document.createElement("span")
      s.className = "fx sparkle"
      s.textContent = pick(["✨", "⭐", "·"])
      s.style.left = `${x + 300}px`
      s.style.top = `${y + 20 + Math.random() * 20}px`
      fxEl.appendChild(s)
      setTimeout(() => s.remove(), 1500)
    }
    if (!dropped && x < S.W * 0.55) {
      // A present falls from the sleigh; the dog runs to catch it.
      dropped = true
      dropItem("gift")
      if (S.item) {
        S.item.x = clamp(x + 150, 40, S.W - 40)
        S.item.y = y + 40
      }
    }
    if (t < 1) requestAnimationFrame(step)
    else el.remove()
  }
  requestAnimationFrame(step)
  XMAS.santaYear = today().getFullYear()
  xmasDirty()
  return true
}

// ---------- when things happen on their own ----------
setInterval(() => {
  if (!xmasActive() || careBusy() || (S.idleSeconds || 0) >= 60 || S.drag || S.game) return
  const d = today()
  // Christmas Eve evening (or Christmas morning if the PC was off): Santa comes once.
  const eve = d.getDate() === 24 && d.getHours() >= 18
  const morning = d.getDate() === 25 && d.getHours() < 12
  if ((eve || morning) && XMAS.santaYear !== d.getFullYear()) return santaRun(false)
  if (d.getHours() >= 7 && adventDay() && !XMAS.opened.includes(adventDay()) && !XMAS.gift) return bringGift(false)
  if (XMAS.snow > 0.5 && XMAS.snowmen.length < 2 && Math.random() < 0.15) buildSnowman(false)
}, 90 * 1000)

// ---------- talking about it ----------
function xmasChat(text) {
  let line = null
  if (/(크리스마스까지|며칠\s*남|디데이|d-day)/i.test(text)) {
    const n = daysToChristmas()
    line = n > 0 ? `크리스마스까지 ${n}일 남았어요! 두근두근 🎄` : n === 0 ? "오늘이 크리스마스예요!! 메리 크리스마스! 🎅" : "크리스마스는 지났지만… 내년에도 같이 보내요! 🎄"
    doAction("wag")
    say(line, 5000)
  } else if (/(산타|썰매)/.test(text)) {
    santaRun(true)
    line = isDecember() ? "산타 할아버지 불러 볼게요! 하늘을 봐요~ 🛷" : "산타 할아버지는 12월에 와요! 🎅"
  } else if (/(눈사람)/.test(text)) {
    buildSnowman(true)
    line = "눈사람 만들자! ⛄"
  } else if (/(루돌프|산타\s*모자|모자\s*(바꿔|벗어|써))/.test(text)) {
    line = switchHat(true)
  } else if (/(오늘\s*선물|선물\s*상자|어드벤트|캘린더)/.test(text)) {
    bringGift(true)
    line = XMAS.gift ? "오늘의 선물 상자! 바닥에 있는 🎁를 눌러 봐요!" : "선물 상자는 12월 1일부터 25일까지 매일 와요! 🎁"
  } else return false
  window.pet.chatReply(line)
  return true
}

SPECIAL.xsanta = () => santaRun(true)
SPECIAL.xsnowman = () => buildSnowman(true)
SPECIAL.xhat = () => switchHat(true)
SPECIAL.xgift = () => bringGift(true)

window.__xmas = { XMAS, bringGift, openGift, santaRun, buildSnowman, addSnow, switchHat, renderSnow, xmasChat } // smoke test
