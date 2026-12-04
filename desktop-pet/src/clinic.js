// 뽀식이 동물병원 놀이: the dog tells what hurts, the owner (the vet) picks the right tools in order.
const TOOLS = {
  stetho: ["🩺", "청진기"],
  thermo: ["🌡️", "체온계"],
  light: ["🔦", "손전등"],
  pill: ["💊", "약"],
  shot: ["💉", "주사"],
  disinfect: ["🧴", "소독약"],
  bandage: ["🩹", "반창고"],
  brush: ["🪥", "칫솔"],
  earclean: ["👂", "귀 청소"],
  water: ["💧", "물"],
  treat: ["🦴", "간식"],
  hug: ["🤗", "안아 주기"],
}

// Each case: what the dog says, then the tools that help, in order, with the dog's answer and pose.
const CASES = [
  {
    say: "선생님… 배가 아파요… 낑낑 🥺",
    temp: 37.8,
    steps: [
      ["stetho", "꾸르륵꾸르륵… 배에서 소리가 나요! 배탈인가 봐요", "sit"],
      ["pill", "꿀꺽! 쓴 약도 잘 먹었어요!", "paw"],
      ["water", "할짝할짝~ 물 마시니까 배가 편해요", "front"],
    ],
  },
  {
    say: "에취! 에취! 콧물이 나고 으슬으슬해요… 🤧",
    temp: 38.9,
    steps: [
      ["thermo", "삐빅! 38.9도… 열이 있대요!", "sit"],
      ["pill", "감기약 꿀꺽! 금방 나을 거예요", "paw"],
      ["hug", "꼬옥 안아 주니까 따뜻해요~ 💕", "front"],
    ],
  },
  {
    say: "산책하다가 앞발을 다쳤어요… 절뚝절뚝 🐾",
    steps: [
      ["disinfect", "따끔! …그래도 꾹 참았어요!", "shy"],
      ["bandage", "반창고 붙였다! 이제 안 아파요", "paw"],
      ["treat", "용감했던 상으로 간식! 냠냠", "front"],
    ],
  },
  {
    say: "이빨이 아파서 간식을 못 먹겠어요… 😢",
    steps: [
      ["light", "아~ 해 볼게요… 이빨에 까만 점이 보여요!", "front"],
      ["brush", "치카치카~ 깨끗해졌어요! ✨", "sit"],
      ["water", "가글가글~ 입이 상쾌해요!", "front"],
    ],
  },
  {
    say: "오늘은 예방 주사 맞는 날이래요… 무서워요… 😨",
    steps: [
      ["stetho", "콩닥콩닥… 심장은 튼튼하대요!", "sit"],
      ["treat", "간식 먹고 용기 충전! 할 수 있어요!", "beg"],
      ["shot", "따끔…! 어? 하나도 안 아팠어요! 💪", "front"],
    ],
  },
  {
    say: "귀가 간질간질해요… 계속 긁게 돼요 긁긁",
    focus: "ear",
    steps: [
      ["light", "귀 속을 비춰 보니… 귀지가 가득해요!", "front"],
      ["earclean", "살살~ 아 시원하다! 귀가 뻥 뚫렸어요", "sit"],
    ],
  },
  {
    say: "요즘 기운이 하나도 없어요… 축 처져요… 😔",
    temp: 37.6,
    steps: [
      ["thermo", "열은 없대요! 다행이다", "sit"],
      ["stetho", "심장 소리도 튼튼해요!", "sit"],
      ["treat", "간식 먹으니까 조금 기운이 나요!", "beg"],
      ["hug", "선생님이 안아 주니까 기운이 펄펄! 💕", "jump"],
    ],
  },
]

// Funny answers when the tool is not what is needed now.
const WRONG = {
  shot: ["주사는 싫어요!! (얼굴 가림) 🙈", "히익! 그건 아직 아니에요!"],
  treat: ["간식은 좋지만… 그걸로 나을 것 같진 않아요! (그래도 주세요)"],
  hug: ["헤헤 좋아요~ 그런데 아픈 데는 그대로예요"],
  water: ["할짝… 시원하긴 한데 그게 아닌 것 같아요"],
}
const WRONG_ANY = ["음… 그건 지금 아닌 것 같아요, 선생님!", "고개 갸웃~? 다른 걸 써 볼까요?", "그건 간지러워요~ 헤헤"]

const TITLES = [
  [20, "전설의 명의 👑"],
  [10, "명의 🏅"],
  [3, "동네 수의사 🩺"],
  [1, "견습 수의사 🌱"],
  [0, "수의사 지망생"],
]

const pick = (list) => list[Math.floor(Math.random() * list.length)]
const $ = (id) => document.getElementById(id)
let state = null
let lastCase = -1
let badges = 0
let customPhoto = null

function pose(name) {
  $("dog").src = customPhoto || `assets/ppo/${name}.png`
}

function fx(chars) {
  for (let i = 0; i < 5; i++) {
    const s = document.createElement("span")
    s.textContent = pick(chars)
    s.style.left = `${40 + Math.random() * 60}%`
    s.style.top = `${30 + Math.random() * 40}%`
    s.style.animationDelay = `${i * 80}ms`
    $("fx").appendChild(s)
    setTimeout(() => s.remove(), 1700)
  }
}

function anim(cls) {
  const d = $("dog")
  d.classList.remove("bounce", "shake")
  void d.offsetWidth
  d.classList.add(cls)
}

function title() {
  return TITLES.find(([n]) => badges >= n)[1]
}

function showBadge() {
  $("badge").textContent = `${title()} · 치료 ${badges}번`
}

function progress() {
  const pct = Math.round((state.step / state.c.steps.length) * 100)
  $("fill").style.width = `${pct}%`
  $("pct").textContent = `${pct}%`
}

function newCase() {
  let i
  do i = Math.floor(Math.random() * CASES.length)
  while (CASES.length > 1 && i === lastCase)
  lastCase = i
  state = { c: CASES[i], step: 0, wrong: 0, done: false }
  $("say").textContent = state.c.say
  $("hint").textContent = "아래 진료 도구 중에서 알맞은 걸 골라 주세요!"
  document.querySelectorAll(".sticker, .reading, .beam").forEach((e) => e.remove())
  setPose("sit")
  anim("shake")
  progress()
  for (const b of document.querySelectorAll("#tools button")) b.disabled = false
}

// ---------- treatments that look like the real thing ----------
// Where body parts are in each picture (fractions of the picture box).
const SPOTS = {
  sit: { mouth: [0.72, 0.42], chest: [0.62, 0.66], ear: [0.2, 0.3], back: [0.42, 0.58], paw: [0.62, 0.93], nose: [0.8, 0.3] },
  yawn: { mouth: [0.66, 0.4], chest: [0.6, 0.7], ear: [0.18, 0.32] },
  paw: { paw: [0.84, 0.55], chest: [0.55, 0.66], mouth: [0.7, 0.44] },
  front: { mouth: [0.58, 0.56], chest: [0.55, 0.85], ear: [0.12, 0.28] },
  eat: { bowl: [0.86, 0.86], mouth: [0.83, 0.78] },
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let busy = false
let poseName = "sit"

function setPose(name) {
  poseName = name
  pose(name)
}

// The point of a body part inside #room, in pixels.
function spot(part) {
  const d = $("dog")
  const table = SPOTS[poseName] || SPOTS.sit
  const [fx, fy] = table[part] || table.chest || [0.5, 0.5]
  return { x: d.offsetLeft + d.offsetWidth * fx, y: d.offsetTop + d.offsetHeight * fy }
}

function popText(text, at, color) {
  const s = document.createElement("span")
  s.className = "pop"
  s.textContent = text
  s.style.left = `${at.x}px`
  s.style.top = `${at.y - 20}px`
  if (color) s.style.color = color
  $("fx").appendChild(s)
  setTimeout(() => s.remove(), 1000)
}

function particles(chars, at, n = 6, spread = 30) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span")
    s.textContent = pick(chars)
    s.style.fontSize = "16px"
    s.style.left = `${at.x + (Math.random() - 0.5) * spread}px`
    s.style.top = `${at.y + (Math.random() - 0.5) * spread}px`
    s.style.animationDelay = `${i * 70}ms`
    $("fx").appendChild(s)
    setTimeout(() => s.remove(), 1600)
  }
}

// Moves the tool emoji (centered on a point) through keyframes.
function moveTool(icon, frames, ms, extra = {}) {
  const t = $("tool")
  t.textContent = icon
  const kf = frames.map(([x, y, rot = 0, scale = 1, op = 1]) => ({ transform: `translate(${x - 22}px, ${y - 22}px) rotate(${rot}deg) scale(${scale})`, opacity: op }))
  t.animate(kf, { duration: ms, easing: "ease-in-out", fill: "forwards", ...extra })
  return wait(ms) // timers, not animation promises: they behave the same even when the window is covered
}
function hideTool() {
  $("tool").getAnimations().forEach((a) => a.cancel())
  $("tool").style.opacity = 0
}
const offRight = () => ({ x: $("room").clientWidth + 40, y: 60 })

const PROCEDURE = {
  async stetho() {
    setPose("sit")
    const c = spot("chest")
    await moveTool("🩺", [[offRight().x, 40], [c.x + 10, c.y]], 700)
    for (let i = 0; i < 3; i++) {
      popText("💓 콩닥", { x: c.x - 30, y: c.y - 10 })
      await moveTool("🩺", [[c.x + 10, c.y], [c.x + 10, c.y, 0, 1.12], [c.x + 10, c.y]], 450)
    }
  },
  async thermo(c) {
    setPose("sit")
    const m = spot("mouth")
    await moveTool("🌡️", [[offRight().x, 30], [m.x + 16, m.y + 4, -60]], 700)
    const r = document.createElement("div")
    r.className = "reading"
    r.style.left = `${m.x + 40}px`
    r.style.top = `${m.y - 20}px`
    $("room").appendChild(r)
    const target = c.temp || 37.5
    for (let v = 36; v <= target + 0.001; v += 0.3) {
      r.textContent = `${Math.min(v, target).toFixed(1)}℃`
      await wait(90)
    }
    r.textContent = `${target.toFixed(1)}℃ 삐빅!`
    await wait(700)
    r.remove()
  },
  async light(c) {
    const ear = c.focus === "ear"
    setPose(ear ? "sit" : "yawn")
    const p = spot(ear ? "ear" : "mouth")
    const from = { x: p.x + (ear ? -10 : 80), y: p.y - 70 }
    if (ear) from.x = p.x + 95
    await moveTool("🔦", [[offRight().x, 20], [from.x, from.y, ear ? 160 : 200]], 600)
    const beam = document.createElement("div")
    beam.className = "beam"
    const ang = Math.atan2(p.y - from.y, p.x - from.x)
    const len = Math.hypot(p.x - from.x, p.y - from.y)
    beam.style.left = `${from.x}px`
    beam.style.top = `${from.y - 35}px`
    beam.style.width = `${len + 20}px`
    beam.style.transform = `rotate(${ang}rad)`
    $("room").appendChild(beam)
    beam.animate([{ opacity: 0.6 }, { opacity: 1 }, { opacity: 0.7 }, { opacity: 1 }], { duration: 1200 })
    popText(ear ? "반짝!" : "아~", p, "#c98a00")
    await wait(1300)
    beam.remove()
  },
  async pill() {
    setPose("yawn")
    const m = spot("mouth")
    await moveTool("💊", [[offRight().x, 30], [m.x + 60, m.y - 70, 90], [m.x, m.y, 200, 0.5], [m.x, m.y, 220, 0.2, 0]], 1000)
    setPose("sit")
    popText("꿀꺽!", spot("mouth"))
    await wait(500)
  },
  async shot(c, right) {
    setPose("sit")
    const b = spot("back")
    await moveTool("💉", [[-40, 40], [b.x - 60, b.y - 30, -35]], 800)
    if (!right) {
      setPose("shy")
      await moveTool("💉", [[b.x - 60, b.y - 30, -35], [-50, 30, -35]], 500)
      return
    }
    await moveTool("💉", [[b.x - 60, b.y - 30, -35], [b.x - 18, b.y - 8, -35], [b.x - 18, b.y - 8, -35], [b.x - 60, b.y - 30, -35]], 1100)
    particles(["✨"], b, 4, 20)
    popText("따끔!", b, "#d0556f")
    await wait(400)
  },
  async disinfect() {
    setPose("paw")
    const p = spot("paw")
    await moveTool("🧴", [[offRight().x, 40], [p.x + 30, p.y - 50, -30]], 600)
    for (let i = 0; i < 3; i++) {
      particles(["💦", "·", "💧"], { x: p.x, y: p.y }, 5, 26)
      popText("칙!", { x: p.x + 20, y: p.y - 30 }, "#3a8fd0")
      await moveTool("🧴", [[p.x + 30, p.y - 50, -30], [p.x + 26, p.y - 46, -40], [p.x + 30, p.y - 50, -30]], 380)
    }
  },
  async bandage() {
    setPose("paw")
    const p = spot("paw")
    await moveTool("🩹", [[offRight().x, 40], [p.x, p.y - 40, 60, 1.2], [p.x, p.y, -20, 0.7]], 900)
    hideTool()
    const s = document.createElement("span")
    s.className = "sticker"
    s.textContent = "🩹"
    s.style.left = `${p.x}px`
    s.style.top = `${p.y}px`
    $("room").appendChild(s)
    popText("착!", p)
    await wait(500)
  },
  async brush() {
    setPose("yawn")
    const m = spot("mouth")
    await moveTool("🪥", [[offRight().x, 30], [m.x + 14, m.y, -10]], 600)
    for (let i = 0; i < 5; i++) {
      await moveTool("🪥", [[m.x + 14, m.y, -10], [m.x - 6, m.y + 2, -10], [m.x + 14, m.y, -10]], 260)
      if (i % 2 === 0) particles(["🫧", "○"], m, 3, 30)
    }
    popText("치카치카~", m, "#3a8fd0")
  },
  async earclean(c, right) {
    setPose("sit")
    const e = spot("ear")
    const sw = $("swab")
    sw.style.opacity = 1
    const kf = (x, y, r) => ({ transform: `translate(${x}px, ${y}px) rotate(${r}deg)` })
    sw.animate([kf(-60, 20, -30), kf(e.x - 10, e.y - 6, 30)], { duration: 600, easing: "ease-out", fill: "forwards" })
    await wait(600)
    sw.animate([kf(e.x - 10, e.y - 6, 30), kf(e.x - 4, e.y - 2, 20), kf(e.x - 10, e.y - 6, 34), kf(e.x - 4, e.y - 2, 22), kf(e.x - 10, e.y - 6, 30)], { duration: 1100, fill: "forwards" })
    await wait(1100)
    popText(right ? "살살~" : "간질간질", { x: e.x + 20, y: e.y })
    sw.animate([kf(e.x - 10, e.y - 6, 30), kf(-70, 10, -30)], { duration: 400, fill: "forwards" })
    await wait(400)
    sw.getAnimations().forEach((a) => a.cancel())
    sw.style.opacity = 0
  },
  async water() {
    setPose("eat")
    const b = spot("bowl")
    await moveTool("💧", [[b.x, -20, 0, 0.8], [b.x, b.y - 10, 0, 0.8, 0.2]], 700)
    particles(["💧"], b, 6, 34)
    popText("할짝할짝", { x: b.x - 30, y: b.y - 40 }, "#3a8fd0")
    await wait(900)
  },
  async treat() {
    setPose("yawn")
    const m = spot("mouth")
    await moveTool("🦴", [[offRight().x, 30], [m.x + 50, m.y - 80, 180], [m.x, m.y, 360, 0.6], [m.x, m.y, 380, 0.3, 0]], 1000)
    setPose("sit")
    particles(["✨", "·"], spot("mouth"), 4, 24)
    popText("냠냠!", spot("mouth"))
    await wait(500)
  },
  async hug() {
    setPose("front")
    $("dog").classList.remove("bounce", "shake", "squeeze")
    void $("dog").offsetWidth
    $("dog").classList.add("squeeze")
    const c = spot("chest")
    particles(["💗", "💕", "🤗"], c, 8, 120)
    popText("꼬옥~", { x: c.x, y: c.y - 60 })
    await wait(1300)
  },
}

async function use(tool) {
  if (!state || state.done || busy) return
  busy = true
  for (const b of document.querySelectorAll("#tools button")) b.disabled = true
  const [want, ok, p] = state.c.steps[state.step]
  const [icon, name] = TOOLS[tool]
  const right = tool === want
  $("say").textContent = `${icon} ${name}${right ? "을(를) 써 볼게요…" : "…?"}`
  try {
    await PROCEDURE[tool](state.c, right)
  } catch {
    // an animation was interrupted: carry on
  }
  hideTool()
  busy = false
  for (const b of document.querySelectorAll("#tools button")) b.disabled = state.done
  if (right) {
    state.step++
    state.wrong = 0
    $("say").textContent = `${icon} ${ok}`
    $("hint").textContent = ""
    setPose(p)
    anim("bounce")
    fx(["💚", "✨"])
    progress()
    if (state.step >= state.c.steps.length) finish()
    return
  }
  state.wrong++
  $("say").textContent = `${icon} ${WRONG[tool] ? pick(WRONG[tool]) : pick(WRONG_ANY)}`
  setPose(tool === "shot" ? "shy" : "front")
  anim("shake")
  if (state.wrong >= 2) $("hint").textContent = `💡 힌트: ${TOOLS[want][0]} ${TOOLS[want][1]}을(를) 써 보세요!`
}

async function finish() {
  state.done = true
  for (const b of document.querySelectorAll("#tools button")) b.disabled = true
  setTimeout(async () => {
    $("say").textContent = "선생님 최고!! 다 나았어요! 왈왈! 🎉\n고맙습니다~ 💕"
    setPose("jump")
    anim("bounce")
    fx(["🎉", "💗", "🏅", "✨"])
    try {
      badges = await window.pet.clinicDone()
    } catch {
      badges++
    }
    showBadge()
    $("hint").textContent = `명의 배지를 받았어요! 지금 칭호: ${title()}`
  }, 900)
}

for (const [key, [icon, name]] of Object.entries(TOOLS)) {
  const b = document.createElement("button")
  b.innerHTML = `<span>${icon}</span>${name}`
  b.addEventListener("click", () => use(key))
  $("tools").appendChild(b)
}
$("next").addEventListener("click", newCase)
$("close").addEventListener("click", () => window.close())

window.pet.getSettings().then((s) => {
  customPhoto = s.customPhoto ? s.photo : null
  badges = s.clinicBadges || 0
  document.title = `${s.name} 동물병원`
  showBadge()
  newCase()
})
window.__clinic = { use, newCase, PROCEDURE, setPose, hideTool, get state() { return state }, get busy() { return busy } } // smoke test
