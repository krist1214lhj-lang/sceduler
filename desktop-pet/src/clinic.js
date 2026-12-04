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
    steps: [
      ["stetho", "꾸르륵꾸르륵… 배에서 소리가 나요! 배탈인가 봐요", "sit"],
      ["pill", "꿀꺽! 쓴 약도 잘 먹었어요!", "paw"],
      ["water", "할짝할짝~ 물 마시니까 배가 편해요", "front"],
    ],
  },
  {
    say: "에취! 에취! 콧물이 나고 으슬으슬해요… 🤧",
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
    steps: [
      ["light", "귀 속을 비춰 보니… 귀지가 가득해요!", "front"],
      ["earclean", "살살~ 아 시원하다! 귀가 뻥 뚫렸어요", "sit"],
    ],
  },
  {
    say: "요즘 기운이 하나도 없어요… 축 처져요… 😔",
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
  pose("sit")
  anim("shake")
  progress()
  for (const b of document.querySelectorAll("#tools button")) b.disabled = false
}

function use(tool) {
  if (!state || state.done) return
  const [want, ok, p] = state.c.steps[state.step]
  const [icon] = TOOLS[tool]
  if (tool === want) {
    state.step++
    state.wrong = 0
    $("say").textContent = `${icon} ${ok}`
    $("hint").textContent = ""
    pose(p)
    anim("bounce")
    fx(["💚", "✨", icon])
    progress()
    if (state.step >= state.c.steps.length) finish()
    return
  }
  state.wrong++
  $("say").textContent = `${icon} ${(WRONG[tool] ? pick(WRONG[tool]) : pick(WRONG_ANY))}`
  pose(tool === "shot" ? "shy" : "front")
  anim("shake")
  if (state.wrong >= 2) $("hint").textContent = `💡 힌트: ${TOOLS[want][0]} ${TOOLS[want][1]}을(를) 써 보세요!`
}

async function finish() {
  state.done = true
  for (const b of document.querySelectorAll("#tools button")) b.disabled = true
  setTimeout(async () => {
    $("say").textContent = "선생님 최고!! 다 나았어요! 왈왈! 🎉\n고맙습니다~ 💕"
    pose("jump")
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
window.__clinic = { use, newCase, get state() { return state } } // smoke test
