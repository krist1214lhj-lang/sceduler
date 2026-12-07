// 뽀식이 데스크톱 펫 - the dog's brain. Ported from the web playground (app/dog-chat/play/page.tsx).
const petEl = document.getElementById("pet")
const bodyEl = document.getElementById("body")
const tiltEl = document.getElementById("tilt")
const imgEl = document.getElementById("img")
const bubbleEl = document.getElementById("bubble")
const fxEl = document.getElementById("fx")
const spriteEl = document.getElementById("sprite")

// Frames of the real 뽀식이, made from the user's photo (assets/ppo/*.png). All share one scale.
const SPRITES = {
  front: ["front"],
  // 8 frames of a real walk cycle (reach, land, pass, lift ×2) drawn by AI from 뽀식이 and aligned on the head
  walk: ["walk0", "walk1", "walk2", "walk3", "walk4", "walk5", "walk6", "walk7"],
  run: ["run0", "run1", "run2", "run3"],
  sit: ["sit"],
  sleep: ["sleep"],
  jump: ["jump"],
  bow: ["bow"],
  paw: ["paw"],
  eat: ["eat"],
  bang: ["bang"],
  shy: ["shy"],
  highfive: ["highfive"],
  beg: ["beg"],
  belly: ["belly"],
  yawn: ["yawn"],
  stand: ["walk2"],
}
const TRICKS = ["bang", "shy", "highfive", "beg", "belly", "yawn"]
const POSE = {
  walk: "walk", run: "run", fetch: "run", spin: "run", chase: "run", nap: "sleep", sit: "sit", sleep: "sleep", jump: "jump",
  bow: "bow", paw: "paw", eat: "eat",
  // tricks made from existing pictures
  shake: "front", sniff: "walk", hop: "jump", roll: "belly", doze: "sit", stand: "stand", howl: "front", think: "sit", drink: "eat",
}
// Actions that move the dog across the floor, and how fast (px per second).
const SPEED = { walk: 75, sniff: 40, hop: 170, roll: 150 }
const MOVING = new Set(["walk", "run", "fetch", "sniff", "hop", "roll"])
for (const t of TRICKS) POSE[t] = t
const FRAME_MS = { walk: 130, run: 85 }
const WALK_STEP = 0.1 // fraction of the dog's width walked per frame (4 frames = one step: reach, land, pass, lift)
const BASE_W = 222 // natural width of a walking frame = the dog's box width
const BASE_H = 244
const spriteSize = {}
const spriteImgs = {}
for (const name of new Set(Object.values(SPRITES).flat())) {
  const im = document.createElement("img")
  im.alt = ""
  im.draggable = false
  im.onload = () => (spriteSize[name] = [im.naturalWidth, im.naturalHeight])
  im.src = `assets/ppo/${name}.png`
  spriteEl.appendChild(im)
  spriteImgs[name] = im
}
let shownSprite = null

function drawSprite(now) {
  const pose = POSE[S.action] || "front"
  const frames = SPRITES[pose]
  // Walking frames follow the distance walked, so the paws stay planted instead of sliding.
  // (Single-picture poses have no frame timing: always their only picture.)
  const index =
    frames.length === 1 ? 0 : pose === "walk" ? Math.floor(S.walkDist / (S.w * WALK_STEP)) : Math.floor(now / FRAME_MS[pose])
  const name = frames[index % frames.length]
  const el = spriteImgs[name]
  if (!el) return
  if (shownSprite !== el) {
    // Keep showing the previous picture until the next one has loaded, so the dog never blinks out.
    if (!el.complete || !el.naturalWidth) return
    if (shownSprite) shownSprite.classList.remove("on")
    el.classList.add("on")
    shownSprite = el
  }
  const size = spriteSize[name]
  const width = size ? (size[0] * S.w) / BASE_W : S.w
  if (size) el.style.width = `${width}px`
  // Wide poses (bang, belly) stick out of the box; keep them on screen at the edges.
  const extra = Math.max(0, (width - S.w) / 2)
  let shift = 0
  if (S.free) shift = 0
  else if (S.x - extra < 0) shift = extra - S.x
  else if (S.x + S.w + extra > S.W) shift = S.W - (S.x + S.w + extra)
  // The side-view frames face right; the front photo has the name tag text, so it never mirrors.
  const flip = pose === "front" ? 1 : S.facing
  // Rolling turns the way the dog is going.
  bodyEl.style.animationDirection = S.action === "roll" && S.facing < 0 ? "reverse" : ""
  // The walking pictures already bounce the body with each step, so no extra bob.
  const bob = 0
  el.style.transform = `translate(calc(-50% + ${shift}px), ${bob}px) scaleX(${flip})`
  if (window.xmasHat) window.xmasHat(name, width, size, shift, flip)
}

const SIZES = { small: 110, medium: 150, large: 200 }
const GRAVITY = 2600

const LINES = {
  idle: (n, o) => ["왈!", "놀아줘~", `${o} 뭐 해?`, `${n} 심심해~`, "나 여기 있어요!"],
  walk: (n, o) => ["킁킁… 무슨 냄새지?", "산책 좋아~", "어디 가볼까?", "총총총~"],
  run: (n, o) => ["우다다다!", "달려라~!"],
  jump: (n, o) => ["왈왈!", "신난다!", "점프!"],
  spin: (n, o) => ["빙글빙글~", "꼬리 잡기!"],
  wag: (n, o) => ["꼬리 살랑살랑~", "헤헤", "기분 좋아!"],
  sit: (n, o) => ["얌전히 앉았어요!", "착하지?", `${o} 구경 중~`],
  sleep: (n, o) => ["졸려… zzz", "잠깐 낮잠…", "새근새근…"],
  pet: (n, o) => ["헤헤 좋아!", `${o} 손 좋아요~`, "쓰담쓰담 더 해줘!", `${n} 기분 최고!`, `${o} 최고!`],
  hover: (n, o) => ["헤헤 간지러워~", `킁킁, ${o} 손이다!`, "쓰담쓰담 해줄 거야?"],
  drag: (n, o) => ["으앗! 높다~", "날 어디로 데려가?", "내려줘~ 멍!"],
  land: (n, o) => ["휴~ 무사 착지!", `${o}, 다시 해줘요!`, "멍! 착지 성공!"],
  wake: (n, o) => ["으응… 깼다!", "더 자고 싶은데…", `${o}이다!`],
  come: (n, o) => ["왔어요! 불렀어요?", `${o}~ 나 왔어!`, "부르셨나요? 멍!"],
  bow: (n, o) => ["놀자 놀자!", "기지개~ 쭈욱!", "같이 놀아요!"],
  paw: (n, o) => ["손! 여기요~", "악수해요!"],
  bang: (n, o) => ["으악! 당했다… 꼴깍", "빵! …(죽은 척 중)", "윽… 나 죽었어요… (실눈)"],
  shy: (n, o) => ["부끄부끄~", "아잉 몰라요~ (얼굴 가림)", "보지 마세요… 부끄러워!"],
  highfive: (n, o) => ["하이파이브! 짝!", "손바닥 짝! 왈!", "우리 최고!"],
  beg: (n, o) => ["주세요~ 주세요~", "간식 하나만요… 네?", "두 발로 섰어요! 칭찬해 주세요!"],
  belly: (n, o) => ["배 쓰담쓰담 해주세요~", "뒹굴뒹굴~ 기분 좋다!", "배 만져도 돼요! 헤헤"],
  yawn: (n, o) => ["하아암~ 졸려…", "하품 나와요~", "아함… 조금 졸리다"],
  zoomies: (n, o) => ["우다다다다!!", "갑자기 신난다!!", "달려라 뽀식이!!"],
  chase: (n, o) => ["꼬리 잡을 거야!", "내 꼬리 어디 갔지?", "거기 서! 꼬리야!"],
  peek: (n, o) => ["빼꼼!", "나 찾아봐라~", "여기 있지롱!"],
  follow: (n, o) => [`${o} 어디 가요~`, "같이 가요!", `어? ${o} 손이다!`],
  shake: (n, o) => ["부르르르~!", "몸 털기! 털털털~", "시원하다~!"],
  sniff: (n, o) => ["킁킁… 무슨 냄새지?", "킁킁킁… 간식 냄새?", "여기 뭐가 있나?"],
  hop: (n, o) => ["깡충깡충~", "토끼처럼 깡충!", "신난다 깡충!"],
  roll: (n, o) => ["데굴데굴~", "굴러간다~!", "데굴데굴 데굴~"],
  dance: (n, o) => ["♪ 뽀식이 댄스 타임! ♪", "♪ 둠칫둠칫 ♪", "♪ 신나는 춤! ♪"],
  wave: (n, o) => ["안녕~! 안녕~!", `${o} 안녕~!`, "반가워요~!"],
  doze: (n, o) => ["꾸벅… 꾸벅…", "졸려… 꾸벅…", "음냐음냐…"],
  squat: (n, o) => ["운동 시작! 하나!", "튼튼해질 거예요! 하나!", "체조 시간! 하나!"],
  yay: (n, o) => ["야호!! 신난다!!", "최고다~!!", "기분 최고!!"],
  think: (n, o) => ["음… 간식 생각 중…", "음… 뭐 하고 놀까?", `흠… ${o} 생각 중…`],
  kiss: (n, o) => ["쪽! 뽀뽀~ 💕", "쪽쪽! 사랑해요~", "뽀뽀 발사! 쪽!"],
  surprise: (n, o) => ["왈?! 깜짝이야!", "헉! 뭐야 뭐야?!", "깜짝 놀랐잖아요!"],
  stay: (n, o) => ["기다려… 꾹 참는 중…", "참을 수 있어… 기다려…"],
  howl: (n, o) => ["아우우우~~ 🎶", "아우~ 뽀식이 노래 들어볼래요?", "랄라~ 아우우~"],
  gift: (n, o) => ["선물이다?! 두근두근!", "뭐가 들었을까?!"],
  bubbles: (n, o) => ["비눗방울이다! 잡을 거야!", "몽글몽글~ 잡아라!"],
  photo: (n, o) => ["찰칵! 예쁘게 나왔어요?", "브이~! 찰칵!"],
  bath: (n, o) => ["목욕…? 거품 보글보글~", "보글보글~ 목욕 시간!"],
  birthday: (n, o) => ["생일 축하해요! 🎉", "축하 축하~! 🎂"],
  rub: (n, o) => ["헤헤 간지러워~ 더 해줘!", "아~ 거기 거기!", "쓰담쓰담 최고예요!"],
  sulky: (n, o) => [`흥… ${o} 나랑 안 놀아 줘서 삐졌어요…`, "흥! 안 볼 거예요… (힐끔)", `${o}… 심심해요… 쓰담쓰담 해 줘요…`, "칫… 나만 두고…"],
  sulkyPet: (n, o) => ["흥!… 그래도 조금 좋긴 해요…", "(힐끔) …한 번 더 쓰담쓰담 해 줘요", "칫… 간식 주면 풀릴지도…?"],
  unsulk: (n, o) => [`헤헤… 이제 안 삐졌어요! ${o} 최고! 💕`, "기분 풀렸어요! 놀아요 놀아요!"],
  joyful: (n, o) => [`${o}이랑 있으면 너무 행복해요! 💕`, "오늘 기분 최고다아~!", "신난다 신난다~!"],
  hungry: (n, o) => [`${o}… 배고파요… 간식 주세요~`, "꼬르륵… 간식 시간 아니에요?", "간식… 간식…!"],
  welcome: (n, o) => [`${o} 왔다!!`, `${o}! 기다렸어요! 왈왈!`, `어디 갔다 왔어요, ${o}~ 보고 싶었어요!`],
  nap: (n, o) => [`${o} 어디 갔지… 기다리다 잘래요 zzz`, "아무도 없네… 낮잠 자야지… zzz"],
  // 뽀식이 calls out to the owner now and then, by name.
  // daily care: 뽀식이 looks after the owner's day
  stretch: (n, o) => [
    `${o}, 1시간째 컴퓨터만 봤어요! 기지개 쭈욱~ 저처럼요!`,
    `${o}, 잠깐 일어나서 쭉 펴요! 허리 아파요~`,
    `오래 앉아 있었어요! ${o}, 같이 스트레칭해요 🐾`,
  ],
  water: (n, o) => [`${o}, 물 마실 시간이에요! 💧 저도 마실래요~`, `할짝할짝~ ${o}도 물 한 잔 마셔요! 💧`, `${o}, 목 마르지 않아요? 물 한 잔! 💧`],
  lunch: (n, o) => [`${o}, 점심 먹었어요? 🍚 굶으면 안 돼요!`, `${o}, 점심 맛있게 먹었어요? 뭐 먹었어요?`],
  dinner: (n, o) => [`${o}, 저녁 먹을 시간이에요! 🍽️`, `${o}, 저녁은 먹었어요? 저도 배고파요~`],
  late: (n, o) => [`${o}, 벌써 이렇게 늦었어요… 이제 자야죠! 🌙`, `하아암~ ${o}, 너무 늦었어요. 내일 또 놀아요! 🌙`],
  eyes: (n, o) => [`${o}, 눈 좀 쉬어요! 먼 곳 20초 보기~ 👀`, `${o}, 눈 깜빡깜빡! 창밖 한 번 봐요~ 👀`],
  call: (n, o) => [
    `${o}~ 뭐 해요?`,
    `${o}, 물 마셨어요? 💧`,
    `${o}! 잠깐 기지개 켜요~`,
    `${o} 최고! 💕`,
    `${o}, 저랑 놀아요!`,
    `${o}, 오늘 기분 어때요?`,
    `${o}~ 눈 좀 쉬어요!`,
    `${o}! 사랑해요~`,
    `${o}, 힘내요! 제가 응원할게요!`,
  ],
  butterfly: (n, o) => ["나비다!! 잡을 거야!", "팔랑팔랑~ 거기 서!"],
  snow: (n, o) => [`눈이다!! ${o}, 눈 와요!`, "하얀 눈이다~ 신난다!"],
  rain: (n, o) => ["비 온다~ 우산 어디 있지?", "주룩주룩… 비 맞았어요!"],
  star: (n, o) => ["별똥별이다! 소원 빌자!", "반짝! 별똥별이에요!"],
  followme: (n, o) => [`${o} 따라갈게요~!`, "졸졸졸~ 따라간다!"],
  tag: (n, o) => [`${o}, 나 잡아봐라~!`, "못 잡지롱~!"],
  drink: (n, o) => ["할짝할짝… 시원하다!", "물 맛있다~ 💧"],
  doorbell: (n, o) => ["왈왈! 누구세요?!", "딩동? 누가 왔다!"],
}

const RANDOM_ACTIONS = [
  ["walk", 30],
  ["idle", 16],
  ["wag", 11],
  ["sit", 11],
  ["jump", 8],
  ["run", 8],
  ["spin", 6],
  ["bow", 5],
  ["yawn", 3],
  ["belly", 3],
  ["shy", 2],
  ["beg", 2],
  ["highfive", 2],
  ["bang", 1],
  ["zoomies", 3],
  ["chase", 3],
  ["peek", 2],
  ["shake", 2],
  ["sniff", 3],
  ["hop", 2],
  ["roll", 2],
  ["dance", 2],
  ["wave", 2],
  ["doze", 2],
  ["squat", 1],
  ["yay", 2],
  ["think", 2],
  ["kiss", 1],
  ["surprise", 1],
  ["howl", 1],
  ["bubbles", 2],
  ["photo", 1],
  ["butterfly", 2],
  ["star", 1],
  ["drink", 2],
  ["doorbell", 1],
  ["follow", 3],
  ["sleep", 3],
]

const DURATIONS = {
  idle: [3000, 6000],
  wag: [2000, 2600],
  sit: [4000, 7000],
  jump: [1400, 1400],
  spin: [1600, 1600],
  sleep: [15000, 25000],
  happy: [1600, 1600],
  eat: [2600, 2600],
  land: [450, 450],
  bow: [1800, 2600],
  bang: [3500, 4500],
  shy: [2600, 3200],
  highfive: [1800, 2200],
  beg: [2600, 3400],
  belly: [3500, 5000],
  yawn: [2200, 2600],
  shake: [1600, 1600],
  howl: [2600, 2600],
  drink: [2600, 2600],
  think: [3200, 3200],
  chase: [2400, 2400],
  nap: [1e9, 1e9],
  paw: [2200, 2800],
}

const pick = (list) => list[Math.floor(Math.random() * list.length)]
const between = ([a, b]) => a + Math.random() * (b - a)
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

function pickAction() {
  const total = RANDOM_ACTIONS.reduce((s, [, w]) => s + w, 0)
  let r = Math.random() * total
  for (const [a, w] of RANDOM_ACTIONS) {
    r -= w
    if (r < 0) return a
  }
  return "idle"
}

// ---------- state ----------
const S = {
  name: "뽀식이",
  sound: false,
  w: 150,
  h: 180,
  W: window.innerWidth,
  H: window.innerHeight,
  x: -1,
  y: -1,
  vx: 0,
  vy: 0,
  action: "fall",
  until: 0,
  targetX: null,
  facing: 1,
  item: null,
  ignoring: true,
  hovering: false,
  drag: null,
  mouseX: -1,
  mouseY: -1,
  lastStretch: performance.now(),
  greeted: false,
  entered: false,
  walkDist: 0,
  sprite: true,
  ownerName: "",
  lastFed: Date.now(),
  game: null,
  idleSeconds: 0,
  nextCall: performance.now() + (3 + Math.random() * 3) * 60 * 1000,
  script: null, // a short sequence of steps (zoomies, peek…), see runScript()
  speed: 0,
  free: false, // may leave the screen (peeking from the edge)
  nextLook: 0,
  rub: { dir: 0, flips: 0, t: 0, lastX: -1 },
  napping: false,
  lastChime: -1,
}

window.__petState = () => ({
  action: S.action,
  x: Math.round(S.x),
  y: Math.round(S.y),
  w: S.w,
  h: Math.round(S.h),
  W: S.W,
  H: S.H,
  item: S.item && { kind: S.item.kind, x: Math.round(S.item.x), y: Math.round(S.item.y) },
  bubble: bubbleEl.classList.contains("show") ? bubbleEl.textContent : null,
  // The picture actually on screen (null = the dog is invisible: a bug the smoke test must catch).
  pic: S.sprite ? (shownSprite ? shownSprite.src.split("/").pop() : null) : "photo",
  perch: S.perch ? S.perch.id : null,
  cat: S.game && S.game.kind === "cat" ? `${S.game.scene}/${S.game.phase}` : null,
})

const ground = () => (S.perch ? S.perch.top - S.h : S.H - S.h)

// What the dog calls the owner: their name with 님, or 주인님 until it knows it.
const ownerLabel = () => (S.ownerName ? `${S.ownerName}님` : "주인님")

function lineFor(key) {
  return pick(LINES[key](S.name, ownerLabel()))
}

// ---------- speech ----------
const EMOJI = /[\p{Extended_Pictographic}‍️]/gu
function speak(text) {
  if (!("speechSynthesis" in window)) return
  const clean = text.replace(EMOJI, "").replace(/~/g, "").replace(/z{2,}/gi, "").trim()
  if (!clean) return
  const synth = window.speechSynthesis
  const u = new SpeechSynthesisUtterance(clean)
  u.lang = "ko-KR"
  u.pitch = 1.5
  u.rate = 1.05
  const korean = synth.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith("ko"))
  if (korean) u.voice = korean
  synth.cancel()
  synth.speak(u)
}

let bubbleTimer = null
function say(text, ms = 3200) {
  bubbleEl.textContent = text
  bubbleEl.classList.add("show")
  clearTimeout(bubbleTimer)
  bubbleTimer = setTimeout(() => bubbleEl.classList.remove("show"), ms)
  if (S.sound) speak(text)
}

// ---------- actions ----------
function setAnim(name) {
  bodyEl.className = `dog-${name}`
  petEl.classList.toggle("sleeping", name === "sleep" || name === "nap")
}

let bedTimer = null
function cancelBed() {
  clearTimeout(bedTimer)
  bedTimer = null
  petEl.classList.remove("vanish")
}

// Sleep mode: doze off for a moment, fade away, then the window hides until the dog is woken.
function goToBed(line) {
  // Sleep mode (disappearing) happens right away; only short trips to a nearby cushion first.
  if (BED.on && !S.perch && Math.abs(S.x - bedSpotX()) < 260 && walkToBed(() => goToBed(line))) return
  removeItem()
  doAction("sleep", { line, duration: 1e9 })
  bedTimer = setTimeout(() => {
    petEl.classList.add("vanish")
    bedTimer = setTimeout(() => window.pet.command("hide-sleep"), 1600)
  }, 3500)
}

function wakeUp() {
  cancelBed()
  if (S.action === "fall" || S.drag) return
  doAction("bow", { line: pick(["잘 잤다~ 기지개 쭈욱!", `으응… ${ownerLabel()} 안녕!`, "푹 잤어요! 놀아요!"]) })
}

function doAction(a, opts = {}) {
  if (a !== "sleep") cancelBed()
  if (!opts.keepScript) S.script = null
  if (!opts.keepGame) endGame()
  if (a !== "nap") S.napping = false
  S.speed = (opts.speed || SPEED[a] || 330) * (MOOD.mood < 25 ? 0.7 : 1)
  S.free = Boolean(opts.free)
  if (opts.face) S.facing = opts.face
  S.action = a
  setAnim(a)
  S.targetX = opts.targetX ?? null
  if (!opts.keepArrive) S.onArrive = null
  if (S.perch && S.targetX !== null) S.targetX = clamp(S.targetX, perchMin(), perchMax())
  const range = DURATIONS[a]
  S.until = performance.now() + (opts.duration ?? (range ? between(range) : 20000))
  if (opts.line) say(opts.line)
}

function randomWalkX() {
  const span = Math.max(0, S.W - S.w)
  const step = (Math.random() < 0.5 ? -1 : 1) * (150 + Math.random() * 450)
  let x = S.x + step
  if (x < 0 || x > span) x = S.x - step
  return clamp(x, 0, span)
}

function timeLine() {
  const now = new Date()
  const h = now.getHours() + now.getMinutes() / 60
  if (performance.now() - S.lastStretch > 50 * 60 * 1000) {
    S.lastStretch = performance.now()
    return `${ownerLabel()}, 잠깐 쉬었다 해요~ 기지개 쭉!`
  }
  if (Math.random() > 0.25) return null
  if (h >= 6 && h < 10) return pick([`좋은 아침이에요, ${ownerLabel()}!`, "아침 먹었어요?"])
  if (h >= 11.5 && h < 13.5) return pick(["점심시간이다! 밥 먹어요~", "나도 배고파…"])
  if (h >= 23 || h < 5) return pick([`${ownerLabel()}, 이제 자야지~`, "늦었어요… 졸려…"])
  return null
}

// ---------- little routines made of several steps ----------
function runScript(steps) {
  S.script = steps.slice()
  nextStep()
}

function nextStep() {
  const st = S.script && S.script.shift()
  if (!st) {
    S.script = null
    return false
  }
  doAction(st.a, { targetX: st.x, line: st.line, duration: st.d, speed: st.speed, free: st.free, face: st.face, keepScript: true })
  return true
}

const span = () => Math.max(0, S.W - S.w)

function startZoomies(line) {
  removeItem()
  const fast = 600
  const far = S.x < span() / 2 ? span() : 0
  runScript([
    { a: "run", x: far, speed: fast, line: line || lineFor("zoomies") },
    { a: "run", x: span() - far, speed: fast },
    { a: "run", x: far, speed: fast },
    { a: "run", x: span() / 2, speed: fast, line: "우다다다다!!" },
    { a: "bow", d: 2200, line: pick(["헥헥… 신났다!", "헥헥 재밌다!"]) },
  ])
}

function startChase(line) {
  runScript([
    { a: "chase", d: 2400, line: line || lineFor("chase") },
    { a: "sit", d: 2200, line: pick(["어질어질~", "놓쳤다… 다음엔 잡을 거야!"]) },
  ])
}

function startPeek(line) {
  removeItem()
  const left = S.x + S.w / 2 < S.W / 2
  const edge = left ? 0 : span()
  const hidden = left ? -S.w * 1.1 : span() + S.w * 1.1
  const peekX = left ? -S.w * 0.5 : span() + S.w * 0.5
  const inward = left ? 1 : -1
  runScript([
    { a: "walk", x: edge, line: "쉿… 숨바꼭질!" },
    { a: "run", x: hidden, free: true },
    { a: "idle", d: 2500, free: true },
    { a: "walk", x: peekX, free: true },
    { a: "sit", d: 2600, free: true, face: inward, line: line || lineFor("peek") },
    { a: "run", x: left ? S.w : span() - S.w, free: true, line: "찾았다~ 히히!" },
  ])
}

function followCursor(line) {
  if (S.mouseX < 0) return false
  doAction("run", { targetX: clamp(S.mouseX - S.w / 2, 0, span()), line: line || lineFor("follow") })
  return true
}

// Little effects floating up from the dog (notes, water drops…).
function spawnFx(chars, n = 5) {
  for (let i = 0; i < n; i++) {
    const el = document.createElement("span")
    el.className = "fx heart"
    el.textContent = pick(chars)
    el.style.left = `${S.x + S.w / 2 + (Math.random() - 0.5) * S.w}px`
    el.style.top = `${S.y + Math.random() * S.h * 0.4}px`
    el.style.animationDelay = `${i * 90}ms`
    fxEl.appendChild(el)
    setTimeout(() => el.remove(), 1700)
  }
}

function startShake(line) {
  doAction("shake", { line: line || lineFor("shake") })
  spawnFx(["💦", "💧"], 7)
}

function startMover(action, after) {
  return (line) => {
    removeItem()
    const steps = [{ a: action, x: randomWalkX(), line: line || lineFor(action) }]
    if (after) steps.push(after)
    runScript(steps)
  }
}

function startDance(line) {
  spawnFx(["🎵", "🎶", "♪"], 6)
  setTimeout(() => S.action !== "fall" && spawnFx(["🎵", "🎶", "♪"], 5), 1200)
  runScript([
    { a: "highfive", d: 500, line: line || lineFor("dance") },
    { a: "beg", d: 500 },
    { a: "highfive", d: 500 },
    { a: "beg", d: 500 },
    { a: "jump", d: 1400 },
    { a: "bow", d: 1600, line: pick(["짜잔~!", "어때요? 멋있죠?"]) },
  ])
}

function startWave(line) {
  runScript([
    { a: "paw", d: 600, line: line || lineFor("wave") },
    { a: "highfive", d: 600 },
    { a: "paw", d: 600 },
    { a: "highfive", d: 600 },
  ])
}

function startDoze(line) {
  runScript([
    { a: "doze", d: 2600, line: line || lineFor("doze") },
    { a: "yawn", d: 1800, line: "하아암~" },
    { a: "doze", d: 2000 },
    { a: "jump", d: 1400, line: pick(["앗! 안 졸았어요!", "깜짝이야! 안 잤어요!"]) },
  ])
}

function startSquat(line) {
  runScript([
    { a: "sit", d: 700, line: line || lineFor("squat") },
    { a: "stand", d: 700 },
    { a: "sit", d: 700, line: "둘!" },
    { a: "stand", d: 700 },
    { a: "sit", d: 700, line: "셋!" },
    { a: "stand", d: 500 },
    { a: "jump", d: 1400, line: "운동 끝! 튼튼해졌어요!" },
  ])
}

// ---------- games: butterfly chase, follow the cursor, tag ----------
function startGame(kind, ms, line) {
  hopDown()
  gain("play")
  removeItem()
  endGame()
  const g = { kind, until: performance.now() + ms, t0: performance.now() }
  if (kind === "butterfly") {
    g.el = document.createElement("span")
    g.el.className = "fx butterfly"
    g.el.textContent = "🦋"
    fxEl.appendChild(g.el)
    g.dir = S.x < span() / 2 ? 1 : -1
    g.bx = S.x + S.w / 2 + g.dir * 120
  }
  if (kind === "cat") setupCat(g)
  if (kind === "yarn") {
    // A ball of yarn hangs from the mouse pointer on a string; the dog chases and swats it.
    g.el = document.createElement("span")
    g.el.className = "fx yarn"
    g.el.textContent = "🧶"
    g.str = document.createElement("div")
    g.str.className = "fx yarn-string"
    fxEl.appendChild(g.str)
    fxEl.appendChild(g.el)
    g.mx = S.mouseX >= 0 ? S.mouseX : S.x + S.w / 2
    g.my = S.mouseY >= 0 ? S.mouseY : S.H - 300
    Object.assign(g, { yx: g.mx, yy: g.my + 70, vx: 0, vy: 0, catches: 0, lastMove: performance.now(), nextSwat: 0, nextBeg: 0 })
    g.poll = setInterval(async () => {
      try {
        const c = await window.pet.getCursor()
        if (Math.hypot(c.x - g.mx, c.y - g.my) > 2) g.lastMove = performance.now()
        g.mx = c.x
        g.my = c.y
      } catch {
        // ignore
      }
    }, 50)
  }
  doAction("wag", { line, duration: 1e9 })
  S.game = g
}

function endGame() {
  const g = S.game
  if (!g) return
  S.game = null
  if (g.el) g.el.remove()
  if (g.str) g.str.remove()
  if (g.poll) clearInterval(g.poll)
}

// The yarn swings under the pointer like a pendulum and drops to the floor when the pointer is low.
function yarnTarget(g, now, dt) {
  if (now - g.lastMove > 25000) g.until = 0 // the owner stopped playing
  const L = 70
  g.vx += ((g.mx - g.yx) * 28 - g.vx * 4) * dt
  g.vy += ((g.my + L - g.yy) * 28 - g.vy * 4 + 600) * dt
  g.yx += g.vx * dt
  g.yy += g.vy * dt
  const floor = S.H - 16
  if (g.yy > floor) {
    g.yy = floor
    g.vy = -Math.abs(g.vy) * 0.3
  }
  g.yx = clamp(g.yx, 10, S.W - 10)
  g.el.style.transform = `translate(${g.yx - 14}px, ${g.yy - 14}px) rotate(${g.vx * 0.05}deg)`
  const dx = g.yx - g.mx
  const dy = g.yy - g.my
  g.str.style.cssText = `width:${Math.hypot(dx, dy)}px;transform:translate(${g.mx}px,${g.my}px) rotate(${Math.atan2(dy, dx)}rad)`
  const cx = S.x + S.w / 2
  const reach = Math.abs(g.yx - cx) < S.w * 0.4
  if (reach && g.yy > S.y - 20 && now > g.nextSwat) {
    // Swat! The yarn flies off and the dog bounces after it.
    g.nextSwat = now + 900
    g.catches++
    g.vx += (g.yx < cx ? -1 : 1) * (500 + Math.random() * 300)
    g.vy -= 450
    if (g.catches % 3 === 1) gain("play")
    doAction("jump", { keepGame: true, duration: 650, line: Math.random() < 0.5 ? pick(["탁!", "잡았다!", "멍멍 펀치!", "에잇!", "내 거야!"]) : undefined })
    return null
  }
  if (reach && g.yy < S.y - 80 && now > g.nextBeg) {
    g.nextBeg = now + 4000
    doAction("beg", { keepGame: true, duration: 1200, line: pick(["높아요~ 내려 줘요!", "조금만 더 아래로!"]) })
    return null
  }
  return g.yx - S.w / 2
}

function toggleYarn() {
  if (S.game && S.game.kind === "yarn") {
    S.game.until = 0
    return
  }
  startGame("yarn", 180000, pick(["털실이다!! 잡을 거야!", "🧶 마우스를 흔들어 봐요! 잡는다~!"]))
}

// Where the game wants the dog to go this frame (or null to stay put).
function gameTarget(now, dt) {
  const g = S.game
  const t = (now - g.t0) / 1000
  if (g.kind === "butterfly") {
    g.bx += g.dir * 110 * dt
    if (g.bx < 40 || g.bx > S.W - 40) g.dir = -g.dir
    g.bx = clamp(g.bx, 40, S.W - 40)
    const x = g.bx + Math.sin(t * 2.3) * 50
    const y = S.H - S.h * 1.7 + Math.sin(t * 3.1) * 40
    g.el.style.transform = `translate(${x}px, ${y}px) scaleX(${-g.dir})`
    return x - S.w / 2
  }
  if (g.kind === "yarn") return yarnTarget(g, now, dt)
  if (g.kind === "cat") return catTarget(g, now, dt)
  if (S.mouseX < 0) return null
  if (g.kind === "followme") return S.mouseX - S.w / 2
  // tag: run to the far side when the cursor comes close
  return Math.abs(S.mouseX - (S.x + S.w / 2)) < 260 ? (S.mouseX < S.x + S.w / 2 ? span() : 0) : null
}

function tickGame(now, dt) {
  const g = S.game
  if (!g || S.drag || S.action === "fall") return
  if (now > g.until) {
    const kind = g.kind
    endGame()
    if (kind === "butterfly") doAction("jump", { line: pick(["놓쳤다~ 나비야 또 와!", "팔랑팔랑… 날아갔다~"]) })
    else if (kind === "followme") doAction("sit", { line: `헤헤 잘 따라갔죠, ${ownerLabel()}?` })
    else if (kind === "cat") {
      gain("play")
      doAction("wag", { line: pick(["냥이 친구 재밌었다~ 또 놀러 와!", "고양이 친구 최고! 다음엔 내가 놀러 갈래요!"]) })
    } else if (kind === "yarn") doAction("belly", { line: g.catches ? `털실 ${g.catches}번 잡았어요! 재밌었다~ 🧶` : "털실 놀이 끝! 다음엔 꼭 잡을 거예요!" })
    else doAction("belly", { line: "헥헥… 잡혔다! 항복~" })
    return
  }
  const tx = gameTarget(now, dt)
  if (tx === null) return
  const target = clamp(tx, 0, span())
  if (S.action !== "run") {
    if (Math.abs(target - S.x) > 40) doAction("run", { keepGame: true, targetX: target, speed: g.kind === "followme" ? 260 : 340 })
  } else S.targetX = target
}

// Snow or rain falling over the whole screen.
function weather(char, n, cls, ms) {
  for (let i = 0; i < n; i++) {
    const el = document.createElement("span")
    el.className = `fx ${cls}`
    el.textContent = char
    el.style.left = `${Math.random() * S.W}px`
    el.style.top = "-30px"
    el.style.animationDelay = `${Math.random() * (ms - 1500)}ms`
    el.style.setProperty("--fall", `${S.H + 40}px`)
    fxEl.appendChild(el)
    setTimeout(() => el.remove(), ms + 1500)
  }
}

function shootingStar() {
  const el = document.createElement("span")
  el.className = "fx shooting-star"
  el.textContent = "🌠"
  el.style.setProperty("--dx", `${S.W * 0.6}px`)
  el.style.left = `${S.W * 0.15}px`
  el.style.top = `${S.H * 0.08}px`
  fxEl.appendChild(el)
  setTimeout(() => el.remove(), 2200)
}

// Soap bubbles drifting up around the dog.
function spawnBubbles(n) {
  for (let i = 0; i < n; i++) {
    const el = document.createElement("span")
    el.className = "fx bubble"
    el.textContent = "🫧"
    el.style.left = `${S.x + S.w / 2 + (Math.random() - 0.5) * S.w * 2.5}px`
    el.style.top = `${S.y + S.h * (0.3 + Math.random() * 0.6)}px`
    el.style.animationDelay = `${i * 180}ms`
    fxEl.appendChild(el)
    setTimeout(() => el.remove(), 4200)
  }
}

// Camera flash for "사진 찍자".
function flash() {
  const el = document.createElement("div")
  el.className = "fx flash"
  fxEl.appendChild(el)
  setTimeout(() => el.remove(), 700)
}

const SPECIAL = {
  zoomies: startZoomies,
  chase: startChase,
  peek: startPeek,
  shake: startShake,
  sniff: startMover("sniff"),
  hop: startMover("hop"),
  roll: startMover("roll", { a: "sit", d: 1600, line: "헤헤 어지러워~" }),
  dance: startDance,
  wave: startWave,
  doze: startDoze,
  squat: startSquat,
  yay: (line) => {
    spawnFx(["✨", "⭐", "🌟"], 7)
    runScript([{ a: "jump", d: 1400, line: line || lineFor("yay") }, { a: "happy", d: 1600 }])
  },
  think: (line) => {
    spawnFx(["💭"], 1)
    doAction("think", { line: line || lineFor("think") })
  },
  kiss: (line) => {
    burstHearts()
    spawnFx(["💋", "💕"], 5)
    doAction("happy", { line: line || lineFor("kiss") })
  },
  surprise: (line) => {
    spawnFx(["❗", "❓", "‼️"], 4)
    doAction("jump", { line: line || lineFor("surprise") })
  },
  stay: (line) =>
    runScript([
      { a: "sit", d: 3500, line: line || lineFor("stay") },
      { a: "sit", d: 2200, line: "이제… 먹어도 돼요?" },
      { a: "jump", d: 1400, line: "앗싸! 참았다!" },
    ]),
  howl: (line) => {
    spawnFx(["🎵", "🎶"], 6)
    doAction("howl", { line: line || lineFor("howl") })
  },
  gift: () => dropItem("gift"),
  butterfly: (line) => startGame("butterfly", 7000, line || lineFor("butterfly")),
  followme: (line) => startGame("followme", 10000, line || lineFor("followme")),
  tag: (line) => startGame("tag", 8000, line || lineFor("tag")),
  snow: (line) => {
    weather("❄️", 45, "snowfall", 7000)
    runScript([
      { a: "jump", d: 1400, line: line || lineFor("snow") },
      { a: "hop", x: randomWalkX() },
      { a: "jump", d: 1400, line: "눈사람 만들고 싶다~ ☃️" },
    ])
  },
  rain: (line) => {
    weather("💧", 60, "rainfall", 5000)
    runScript([
      { a: "sit", d: 2400, line: line || lineFor("rain") },
      { a: "shake", d: 1600, line: "부르르르~! 다 젖었다!" },
      { a: "bow", d: 1600, line: "그래도 비 오는 날 좋아요~" },
    ])
  },
  star: (line) => {
    shootingStar()
    runScript([
      { a: "sit", d: 2400, face: 1, line: line || lineFor("star") },
      { a: "shy", d: 2000, line: `소원은… ${ownerLabel()}이랑 계속 노는 거! ✨` },
    ])
  },
  drink: (line) => {
    spawnFx(["💧"], 4)
    doAction("drink", { line: line || lineFor("drink") })
  },
  doorbell: (line) => {
    spawnFx(["❗", "🔔"], 3)
    runScript([
      { a: "run", x: span(), speed: 450, line: line || lineFor("doorbell") },
      { a: "jump", d: 1400, line: "왈왈왈! 누구세요?!" },
      { a: "sit", d: 2000, line: `택배인가 봐요, ${ownerLabel()}! 📦` },
    ])
  },
  bubbles: (line) => {
    spawnBubbles(10)
    runScript([
      { a: "jump", d: 1400, line: line || lineFor("bubbles") },
      { a: "hop", x: randomWalkX() },
      { a: "jump", d: 1400, line: "톡! 터뜨렸다!" },
    ])
  },
  photo: (line) => {
    flash()
    runScript([
      { a: "highfive", d: 1800, line: line || lineFor("photo") },
      { a: "shy", d: 1800, line: "부끄부끄~ 잘 나왔죠?" },
    ])
  },
  bath: (line) => {
    spawnBubbles(8)
    runScript([
      { a: "sit", d: 2200, line: line || lineFor("bath") },
      { a: "shake", d: 1600, line: "부르르르~!" },
      { a: "jump", d: 1400, line: "깨끗해졌다! 뽀송뽀송!" },
    ])
    setTimeout(() => S.action === "shake" && spawnFx(["💦", "💧"], 7), 2300)
  },
  birthday: (line) => {
    spawnFx(["🎂", "🎉", "🎈", "🎊"], 8)
    setTimeout(() => S.action !== "fall" && spawnFx(["🎉", "🎈"], 6), 1500)
    runScript([
      { a: "highfive", d: 600, line: line || lineFor("birthday") },
      { a: "beg", d: 600 },
      { a: "highfive", d: 600 },
      { a: "jump", d: 1400 },
      { a: "bow", d: 1600, line: "오늘 최고로 행복하세요! 💕" },
    ])
  },
}

function pickNext() {
  if (FOCUS.phase === "focus") {
    // Stay quietly on the cushion while the owner focuses.
    if (BED.on && !onBed()) return walkToBed(() => doAction("sit", { duration: 8000 }))
    return doAction(pick(["sit", "sit", "doze", "yawn"]), { duration: 8000 + Math.random() * 6000 })
  }
  if (CAT.on && performance.now() > CAT.nextVisit && (S.idleSeconds || 0) < 60 && !S.perch && startCatVisit(false)) return
  if (perchTick()) return
  if (BED.on && !S.perch && Math.random() < 0.05 && MOOD.mood >= 25) return restOnBed()
  if (MOOD.mood < 25 && Math.random() < 0.35) {
    S.facing = -S.facing
    return doAction(pick(["sit", "shy", "idle"]), Math.random() < 0.3 ? { line: lineFor("sulky") } : {})
  }
  if (MOOD.mood >= 80 && Math.random() < 0.12) {
    return doAction(pick(["jump", "spin", "wag"]), Math.random() < 0.4 ? { line: lineFor("joyful") } : {})
  }
  // Hungry dogs beg now and then.
  if (Date.now() - S.lastFed > 3 * 60 * 60 * 1000 && Math.random() < 0.12) {
    doAction("beg", { line: lineFor("hungry") })
    return
  }
  const a = pickAction()
  if (S.perch && ["peek", "zoomies", "chase", "follow", "tag", "followme"].includes(a)) return doAction("sit")
  if (SPECIAL[a]) return SPECIAL[a]()
  if (a === "follow") {
    if (!followCursor()) doAction("idle")
    return
  }
  const special = a === "idle" || a === "sit" ? timeLine() : null
  const line = special || (a === "sleep" || Math.random() < 0.15 ? lineFor(a) : undefined)
  if (a === "walk" || a === "run") doAction(a, { targetX: randomWalkX(), line })
  else {
    if (Math.random() < 0.3) S.facing = -S.facing // look the other way now and then
    doAction(a, { line })
  }
}

function arrive() {
  if (S.onArrive) {
    const next = S.onArrive
    S.onArrive = null
    return next()
  }
  const item = S.item
  if (S.action === "fetch" && item) {
    if (item.kind === "ball" && item.kicks < 2 && Math.random() < 0.7) {
      // Nudge the ball away and chase it again.
      item.kicks++
      const dir = item.x < S.W / 2 ? 1 : -1
      item.vx = dir * (350 + Math.random() * 350)
      item.vy = -350
      say(pick(["톡!", "에잇!", "또 굴러간다~"]))
      return
    }
    removeItem()
    if (item.kind === "bone") {
      S.lastFed = Date.now()
      doAction("eat", { line: "냠냠! 맛있다!" })
      gain("treat")
    }
    else if (item.kind === "gift") {
      gain("play")
      burstHearts()
      spawnFx(["✨", "🎉"], 6)
      doAction("happy", { line: pick(["선물이다! 고마워요!", "우와~ 최고의 선물!"]) })
    } else {
      doAction("happy", { line: "잡았다! 또 던져줘!" })
      gain("play")
    }
    return
  }
  if (S.script && nextStep()) return
  if (S.game) return doAction("wag", { keepGame: true, duration: 1e9 })
  doAction("idle", { duration: 1500 })
}

// ---------- effects ----------
function burstHearts() {
  for (let i = 0; i < 5; i++) {
    const el = document.createElement("span")
    el.className = "fx heart"
    el.textContent = "💗"
    el.style.left = `${S.x + S.w / 2 + (i - 2) * 18}px`
    el.style.top = `${S.y - Math.random() * 20}px`
    el.style.animationDelay = `${i * 60}ms`
    fxEl.appendChild(el)
    setTimeout(() => el.remove(), 1500)
  }
}

function dropItem(kind) {
  hopDown()
  removeItem()
  const el = document.createElement("div")
  el.className = `fx item-${kind}`
  if (kind === "bone") el.textContent = "🦴"
  if (kind === "gift") el.textContent = "🎁"
  fxEl.appendChild(el)
  const size = kind === "ball" ? 30 : 34
  const margin = 40
  let x = clamp(S.x + S.w / 2 + (Math.random() < 0.5 ? -1 : 1) * (250 + Math.random() * 400), margin, S.W - margin)
  S.item = { kind, el, size, x, y: -size, vx: 0, vy: 0, kicks: 0 }
  if (S.action === "sleep") say(lineFor("wake"))
  doAction("fetch", { line: kind === "ball" ? "공이다! 잡으러 간다!" : kind === "gift" ? lineFor("gift") : "간식이다!!" })
}

function removeItem() {
  if (S.item) S.item.el.remove()
  S.item = null
}

function updateItem(dt) {
  const it = S.item
  if (!it) return
  const floor = S.H - it.size
  it.vy += GRAVITY * dt
  it.x += it.vx * dt
  it.y += it.vy * dt
  if (it.y >= floor) {
    it.y = floor
    it.vy = Math.abs(it.vy) > 300 ? -it.vy * 0.4 : 0
    it.vx *= 0.985
    if (Math.abs(it.vx) < 8) it.vx = 0
  }
  if (it.x < it.size / 2 || it.x > S.W - it.size / 2) {
    it.vx = -it.vx * 0.6
    it.x = clamp(it.x, it.size / 2, S.W - it.size / 2)
  }
  it.el.style.transform = `translate(${it.x - it.size / 2}px, ${it.y}px) rotate(${it.x * 2}deg)`
}

// ---------- interaction ----------
function petRect() {
  // The cut-out image has empty corners; shrink the hit box a little.
  const insetX = S.w * 0.12
  return { left: S.x + insetX, right: S.x + S.w - insetX, top: S.y + S.h * 0.05, bottom: S.y + S.h }
}

function isOverPet(cx, cy) {
  const r = petRect()
  return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom
}

function setIgnore(ignore) {
  if (S.ignoring === ignore) return
  S.ignoring = ignore
  window.pet.setIgnore(ignore)
}

// While carrying the dog past the window's edge, check whether the cursor reached another monitor.
let carrying = false
async function carryAcross(d) {
  if (carrying) return
  carrying = true
  try {
    const at = await window.pet.carryToCursor()
    if (at && S.drag === d) {
      // The window now covers the other monitor; keep the dog under the cursor there.
      S.W = window.innerWidth
      S.H = window.innerHeight
      d.lastX = at.x
      d.lastY = at.y
      S.x = at.x - d.offX
      S.y = at.y - d.offY
      say(pick(["여기는 어디지? 킁킁", "옆 모니터 도착!", "새 놀이터다!"]))
    }
  } finally {
    carrying = false
  }
}

window.addEventListener("mousemove", (e) => {
  if (S.drag && e.buttons === 0) {
    // The button was released where we could not hear it (e.g. on another monitor): drop the dog.
    endDrag()
    return
  }
  if (S.drag) {
    const d = S.drag
    if (d.moved && (e.clientX < 0 || e.clientY < 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight)) {
      carryAcross(d)
    }
    const now = performance.now()
    const dt = Math.max(1, now - d.lastT) / 1000
    d.vx = d.vx * 0.5 + ((e.clientX - d.lastX) / dt) * 0.5
    d.vy = d.vy * 0.5 + ((e.clientY - d.lastY) / dt) * 0.5
    d.lastX = e.clientX
    d.lastY = e.clientY
    d.lastT = now
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) {
      d.moved = true
      S.perch = null
      petEl.classList.add("dragging")
      doAction("drag", { line: lineFor("drag") })
    }
    if (d.moved) {
      S.x = e.clientX - d.offX
      S.y = e.clientY - d.offY
    }
    return
  }
  S.mouseX = e.clientX
  S.mouseY = e.clientY
  if (BED.drag) return moveBed(e)
  const over = isOverPet(e.clientX, e.clientY)
  setIgnore(!(over || isOverBed(e.clientX, e.clientY) || isOverCat(e.clientX, e.clientY) || isOverGift(e.clientX, e.clientY)))
  const now = performance.now()
  if (over) trackRub(e.clientX, now)
  else if (["idle", "sit", "wag"].includes(S.action) && !S.script && !S.game && now > S.nextLook) {
    // Notice the cursor nearby: look at it, and sometimes trot over.
    const dx = e.clientX - (S.x + S.w / 2)
    if (Math.abs(dx) < 260 && Math.abs(e.clientY - (S.y + S.h / 2)) < 260) {
      S.nextLook = now + 5000
      S.facing = dx < 0 ? -1 : 1
      if (Math.random() < 0.3) followCursor()
    }
  }
  if (over && !S.hovering && ["idle", "sit", "walk"].includes(S.action)) {
    doAction("wag", { line: Math.random() < 0.4 ? lineFor("hover") : undefined })
  }
  S.hovering = over
})

// Rubbing the dog (moving the mouse back and forth over it) gets a belly roll.
function trackRub(x, now) {
  const r = S.rub
  if (now - r.t > 1500) r.flips = 0
  if (r.lastX >= 0) {
    const dir = Math.sign(x - r.lastX)
    if (dir && r.dir && dir !== r.dir && Math.abs(x - r.lastX) > 2) {
      r.flips++
      r.t = now
    }
    if (dir) r.dir = dir
  }
  r.lastX = x
  if (r.flips >= 5 && S.action !== "belly" && !S.drag) {
    r.flips = 0
    burstHearts()
    doAction("belly", { line: lineFor("rub") })
  }
}

window.addEventListener("dblclick", (e) => {
  if (isOverPet(e.clientX, e.clientY)) doAction("bang", { line: lineFor("bang") })
})

window.addEventListener("contextmenu", (e) => {
  if (isOverPet(e.clientX, e.clientY)) window.pet.command("chat")
})

window.addEventListener("mousedown", (e) => {
  if (e.button === 0 && !isOverPet(e.clientX, e.clientY) && isOverGift(e.clientX, e.clientY)) return openGift()
  if (e.button === 0 && !isOverPet(e.clientX, e.clientY) && isOverCat(e.clientX, e.clientY)) return petCat()
  if (e.button === 0 && !isOverPet(e.clientX, e.clientY) && isOverBed(e.clientX, e.clientY)) return startBedDrag(e)
  if (e.button !== 0 || !isOverPet(e.clientX, e.clientY)) return
  const now = performance.now()
  S.drag = {
    startX: e.clientX,
    startY: e.clientY,
    offX: e.clientX - S.x,
    offY: e.clientY - S.y,
    lastX: e.clientX,
    lastY: e.clientY,
    lastT: now,
    vx: 0,
    vy: 0,
    moved: false,
  }
})

window.addEventListener("mouseup", () => {
  if (BED.drag) return endBedDrag()
  endDrag()
})

function endDrag() {
  const d = S.drag
  if (!d) return
  S.drag = null
  petEl.classList.remove("dragging")
  if (d.moved) {
    S.vx = clamp(d.vx, -1500, 1500)
    S.vy = clamp(d.vy, -1500, 1500)
    doAction("fall")
    return
  }
  // A click, not a drag.
  if (S.action === "sleep") {
    burstHearts()
    doAction("happy", { line: lineFor("wake") })
    return
  }
  burstHearts()
  const sulky = MOOD.mood < 25
  doAction(sulky ? "shy" : "happy", { line: lineFor(sulky ? "sulkyPet" : "pet") })
  gain("pet")
}

window.addEventListener("resize", () => {
  S.W = window.innerWidth
  S.H = window.innerHeight
})

// ---------- commands from the tray ----------
window.pet.onCommand(async ({ type, text }) => {
  if (S.drag) return
  if (type === "remind") return ringReminder(text)
  if (type === "clinic-done") {
    burstHearts()
    gain("play")
    return doAction("jump", { line: pick(["다 나았다!! 선생님 최고! 🎉", `${ownerLabel()}은 명의예요! 고마워요 💕`]) })
  }
  if (type === "announce") doAction("jump", { line: text })
  else if (type === "treat") dropItem("bone")
  else if (type === "ball") dropItem("ball")
  else if (type === "sleep") goToBed(lineFor("sleep"))
  else if (type === "wake") wakeUp()
  else if (type.startsWith("trick:")) {
    const t = type.slice(6)
    if (S.action === "fall") return
    gain("trick")
    if (t === "perch") return climbWindow(true)
    if (t === "bed") return restOnBed(true)
    if (t === "yarn") return toggleYarn()
    if (t === "cat") return startCatVisit(true)
    if (t === "clinic") return SPECIAL.clinic()
    if (t === "focus") return SPECIAL.focus()
    if (t === "down") return hopDown(true)
    if (SPECIAL[t]) SPECIAL[t]()
    else if (TRICKS.includes(t)) doAction(t, { line: lineFor(t) })
  }
  else if (type === "come") {
    await comeToCursor(lineFor("come"))
  }
})

async function comeToCursor(line) {
  hopDown()
  const c = await window.pet.getCursor()
  const tx = clamp(c.x - S.w / 2, 0, Math.max(0, S.W - S.w))
  if (S.action === "fall" || S.drag) return
  removeItem()
  doAction("run", { targetX: tx, line })
}

// ---------- conversation ----------
window.pet.onChat((text) => handleChat(text))
window.dispatchChat = (text) => handleChat(text) // used by the smoke test
async function handleChat(text) {
  gain("chat")
  if (moodChat(text)) return
  if (window.__xmas && window.__xmas.xmasChat(text)) return
  if (weatherChat(text)) return
  if (focusChat(text)) return
  if (await handleReminderChat(text)) return
  const ctx = { desktop: true, name: S.name, ownerName: S.ownerName, hungry: Date.now() - S.lastFed > 2 * 60 * 60 * 1000 }
  const r = window.dogBrain.reply(text, ctx)
  if (r.remember && r.remember.ownerName) {
    S.ownerName = r.remember.ownerName
    window.pet.updateSettings({ ownerName: S.ownerName })
  }
  window.pet.chatReply(r.text)
  if (S.drag || S.action === "fall") return say(r.text)
  if (r.hearts) burstHearts()
  switch (r.action) {
    case "treat":
      dropItem("bone")
      return say(r.text)
    case "ball":
      dropItem("ball")
      return say(r.text)
    case "come":
      return comeToCursor(r.text)
    case "walk":
      return doAction("walk", { targetX: randomWalkX(), line: r.text })
    case "sleep":
      return goToBed(r.text)
    case "perch":
      return climbWindow(true)
    case "bed":
      return restOnBed(true)
    case "catvisit":
      return startCatVisit(true)
    case "down":
      return hopDown(true)
    default:
      if (SPECIAL[r.action]) return SPECIAL[r.action](r.text)
      if (S.action === "sleep" && r.action !== "sleep") burstHearts()
      return doAction(r.action || "wag", { line: r.text })
  }
}

// ---------- settings ----------
function hasTransparentCorners(img) {
  try {
    const c = document.createElement("canvas")
    c.width = c.height = 24
    const ctx = c.getContext("2d")
    ctx.drawImage(img, 0, 0, 24, 24)
    const corners = [
      [0, 0],
      [23, 0],
      [0, 23],
      [23, 23],
    ]
    return corners.filter(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] < 20).length >= 2
  } catch {
    return false
  }
}

function applySize() {
  const round = imgEl.classList.contains("round")
  const ratio = S.sprite ? BASE_H / BASE_W : round || !imgEl.naturalWidth ? 1 : imgEl.naturalHeight / imgEl.naturalWidth
  const oldBottom = S.y + S.h
  S.h = S.w * ratio
  petEl.style.setProperty("--w", `${S.w}px`)
  petEl.style.setProperty("--h", `${S.h}px`)
  if (S.y >= 0) S.y = oldBottom - S.h
}

function applySettings(s) {
  S.name = s.name
  S.sound = s.sound
  S.ownerName = s.ownerName || ""
  S.care = s.care !== false
  BED.on = s.bedOn !== false
  CAT.on = s.catOn !== false
  if (window.__xmas) window.__xmas.XMAS.on = s.xmasOn !== false
  placeBed()
  S.weatherOn = s.weatherOn !== false
  if (!S.weatherOn) S.weather = null
  placeDecoration()
  loadMood(s.petState)
  S.sprite = !s.customPhoto
  petEl.classList.toggle("sprite", S.sprite)
  if (!s.sound && "speechSynthesis" in window) window.speechSynthesis.cancel()
  // 0.7: the user asked for the dog at 70% of its earlier size.
  S.w = Math.round((SIZES[s.size] || SIZES.medium) * (S.sprite ? 1.2 : 1) * 0.7)
  if (s.photo && imgEl.dataset.src !== s.photo) {
    imgEl.dataset.src = s.photo
    imgEl.onload = () => {
      imgEl.classList.toggle("round", !hasTransparentCorners(imgEl))
      applySize()
    }
    imgEl.src = s.photo
  }
  imgEl.alt = s.name
  applySize()
}

window.pet.onSettings(applySettings)

// ---------- the owner's presence (keyboard + mouse idle time from Windows) ----------
window.pet.onIdle((seconds) => handleIdle(seconds))
window.__idle = (seconds) => handleIdle(seconds) // used by the smoke test
function handleIdle(seconds) {
  S.idleSeconds = seconds
  if (S.drag || S.action === "fall") return
  if (seconds >= 300 && !S.napping && !["sleep", "nap"].includes(S.action)) {
    removeItem()
    S.napping = true
    if (!walkToBed(() => {
      doAction("nap", { line: lineFor("nap") })
      S.napping = true
    })) doAction("nap", { line: lineFor("nap") })
    S.napping = true
  } else if (seconds < 5 && S.napping) {
    S.napping = false
    burstHearts()
    doAction("jump", { line: lineFor("welcome") })
  }
}

// ---------- 뽀식이 calls the owner by name now and then ----------
function callOwner() {
  if (FOCUS.phase === "focus" || S.drag || S.game || S.script || S.napping || ["sleep", "nap", "fall"].includes(S.action)) return false
  const line = lineFor("call")
  if (line.includes("💕") || line.includes("사랑")) burstHearts()
  doAction(pick(["wag", "jump", "sit", "paw"]), { line })
  return true
}
window.__callOwner = callOwner // used by the smoke test
setInterval(() => {
  const now = performance.now()
  // Only while the owner is at the computer (keyboard or mouse used in the last minute).
  if (now < S.nextCall || S.idleSeconds > 60) return
  if (callOwner()) S.nextCall = now + (15 + Math.random() * 10) * 60 * 1000
}, 20000)

// ---------- mood (기분) and bond (친밀도) ----------
// Mood 0-100 goes up with petting, treats, play and chat, and slowly down while the owner
// works without paying attention (below 25 the dog sulks). Bond points only grow and give levels.
const BOND_LEVELS = [0, 30, 80, 150, 250, 400, 600, 850, 1150, 1500]
const BOND_TITLES = ["처음 만난 사이", "아는 사이", "친구", "단짝", "베프", "가족", "껌딱지", "소울메이트", "평생 친구", "우주 최강 단짝"]
// [mood +, bond +, bond cap per day]
const GAINS = { pet: [3, 1, 20], treat: [15, 3, 30], play: [8, 2, 30], chat: [2, 1, 30], trick: [4, 2, 30] }
const MOOD = { mood: 70, bond: 0, day: "", daily: {}, loaded: false, dirty: false }

function bondLevel(b = MOOD.bond) {
  let level = 1
  BOND_LEVELS.forEach((t, i) => {
    if (b >= t) level = i + 1
  })
  return level
}
function moodFace(m = MOOD.mood) {
  return m >= 80 ? "😆" : m >= 60 ? "😊" : m >= 40 ? "🙂" : m >= 25 ? "😐" : "😤"
}
function moodWord(m = MOOD.mood) {
  return m >= 80 ? "최고" : m >= 60 ? "좋음" : m >= 40 ? "보통" : m >= 25 ? "심심함" : "삐짐"
}
function dayRoll() {
  const day = new Date().toDateString()
  if (MOOD.day !== day) Object.assign(MOOD, { day, daily: {} })
}
function loadMood(p) {
  if (MOOD.loaded) return
  MOOD.loaded = true
  if (!p) return
  const hours = Math.max(0, (Date.now() - (p.at || Date.now())) / 3.6e6)
  MOOD.mood = clamp(Math.round((p.mood ?? 70) - Math.min(30, hours * 2)), 0, 100) // missed you while the PC was off
  MOOD.bond = Math.max(0, p.bond || 0)
  MOOD.day = p.day || ""
  MOOD.daily = p.daily || {}
  if (window.xmasLoad) window.xmasLoad(p)
  if (typeof p.bedX === "number") {
    BED.ratio = clamp(p.bedX, 0, 1)
    placeBed()
  }
}
function saveMood() {
  if (!MOOD.dirty) return
  MOOD.dirty = false
  window.pet.savePetState({ ...(window.xmasSave ? window.xmasSave() : {}), bedX: BED.ratio, mood: MOOD.mood, bond: MOOD.bond, day: MOOD.day, daily: MOOD.daily, at: Date.now(), level: bondLevel(), title: BOND_TITLES[bondLevel() - 1], face: moodFace(), word: moodWord() })
}
setInterval(saveMood, 20 * 1000)
window.addEventListener("beforeunload", saveMood)

function gain(kind) {
  const g = GAINS[kind]
  if (!g) return
  dayRoll()
  const wasSulky = MOOD.mood < 25
  const before = bondLevel()
  MOOD.mood = clamp(MOOD.mood + g[0], 0, 100)
  const used = MOOD.daily[kind] || 0
  const add = Math.max(0, Math.min(g[1], g[2] - used))
  MOOD.daily[kind] = used + add
  MOOD.bond += add
  if (!MOOD.daily.first) {
    MOOD.daily.first = 1 // the first hello of the day is worth a little extra
    MOOD.bond += 5
  }
  MOOD.dirty = true
  const after = bondLevel()
  if (after > before) setTimeout(() => levelUp(after), 1600)
  else if (wasSulky && MOOD.mood >= 25) setTimeout(() => doAction("jump", { line: lineFor("unsulk") }), 1600)
}

function levelUp(level) {
  burstHearts()
  spawnFx(["❤️", "✨", "🎉"], 10)
  const line = `친밀도 레벨 ${level}! 우리는 이제 "${BOND_TITLES[level - 1]}"예요! ${"❤️".repeat(Math.min(level, 5))}`
  doAction("jump", { line, duration: 3000 })
  setTimeout(() => say(line, 7000), 50)
  MOOD.dirty = true
  saveMood()
}

function moodStatus() {
  const level = bondLevel()
  const next = BOND_LEVELS[level]
  const toNext = next === undefined ? "최고 레벨이에요! 👑" : `다음 레벨까지 ${next - MOOD.bond}점!`
  return `기분 ${moodFace()} ${moodWord()} (${MOOD.mood}점)\n친밀도 Lv.${level} "${BOND_TITLES[level - 1]}" ${"❤️".repeat(Math.min(level, 5))}\n${toNext}`
}
window.__mood = { MOOD, gain, moodStatus, bondLevel } // smoke test

function moodChat(text) {
  if (!/((기분|컨디션)\s*(어때|어떄|어떠|좋아\?|괜찮아\?|몇)|친밀도|우리\s*(사이|관계)|레벨)/.test(text)) return false
  const line = moodStatus()
  window.pet.chatReply(line)
  doAction(MOOD.mood < 25 ? "shy" : MOOD.mood >= 60 ? "wag" : "sit", { duration: 3000 })
  setTimeout(() => say(line, 6000), 50)
  return true
}

// Mood drifts down while the owner is at the PC but busy (not while away or asleep).
setInterval(() => {
  if (!MOOD.loaded || (S.idleSeconds || 0) >= 300 || ["sleep", "nap"].includes(S.action)) return
  const hungry = Date.now() - S.lastFed > 3 * 60 * 60 * 1000
  MOOD.mood = clamp(MOOD.mood - (hungry ? 2 : 1), 0, 100)
  MOOD.dirty = true
}, 6 * 60 * 1000)

// A sulking dog says so now and then.
setInterval(() => {
  if (MOOD.mood >= 25 || careBusy() || (S.idleSeconds || 0) >= 300) return
  S.facing = -S.facing
  doAction("shy", { line: lineFor("sulky"), duration: 3500 })
}, 7 * 60 * 1000)

SPECIAL.yarn = () => toggleYarn()
SPECIAL.clinic = () => window.pet.command("clinic")
SPECIAL.focus = () => (FOCUS.phase ? stopFocus(true) : startFocus(25))

// ---------- 냥이 친구: a cat who comes to visit now and then ----------
// Three little scenes: say hello and sit together, play tag (the cat may escape onto a window),
// or the cat borrows the dog's cushion for a nap. The cat is an emoji for now (no extra pictures).
const CAT = { on: true, nextVisit: performance.now() + (8 + Math.random() * 12) * 60000 }

function catSay(g, text, ms = 2600) {
  g.sayEl.textContent = text
  g.sayEl.classList.add("show")
  clearTimeout(g.sayTimer)
  g.sayTimer = setTimeout(() => g.sayEl.classList.remove("show"), ms)
}

function setupCat(g) {
  g.size = Math.round(S.w * 0.62)
  g.el = document.createElement("div")
  g.el.className = "fx cat walking"
  g.el.style.setProperty("--cs", `${g.size}px`)
  g.el.innerHTML = '<span class="cat-say"></span><span class="cat-body">🐈</span>'
  g.sayEl = g.el.querySelector(".cat-say")
  fxEl.appendChild(g.el)
  const fromLeft = S.x + S.w / 2 > S.W / 2
  g.cx = fromLeft ? -g.size - 10 : S.W + 10
  g.cy = S.H - g.size
  g.cfacing = fromLeft ? 1 : -1
  g.speed = 170
  g.phase = "enter"
  g.t = performance.now()
  g.scene = g.scene || pick(["greet", "chase", ...(BED.on ? ["nap"] : [])])
  // Head for a spot just beside the dog.
  const side = fromLeft ? -1 : 1
  g.ctarget = clamp(S.x + S.w / 2 + side * S.w * 0.95 - g.size / 2, 0, S.W - g.size)
  g.edge = null
}

function catMove(g, dt) {
  if (g.ctarget === null) {
    g.el.classList.remove("walking")
    return true
  }
  const dx = g.ctarget - g.cx
  const step = g.speed * dt
  if (Math.abs(dx) <= step) {
    g.cx = g.ctarget
    g.ctarget = null
    g.el.classList.remove("walking")
    return true
  }
  g.cx += Math.sign(dx) * step
  g.cfacing = dx < 0 ? -1 : 1
  g.el.classList.add("walking")
  return false
}

function catPhase(g, phase, now) {
  g.phase = phase
  g.t = now
}

function catTarget(g, now, dt) {
  const arrived = catMove(g, dt)
  const el = now - g.t
  const dogCx = S.x + S.w / 2
  const catCx = g.cx + g.size / 2
  // The emoji cat faces left; flip it when it goes right.
  g.el.style.setProperty("--flip", g.cfacing > 0 ? -1 : 1)
  g.el.style.transform = `translate(${g.cx}px, ${g.cy}px)`
  const faceCat = () => {
    if (!MOVING.has(S.action)) S.facing = catCx < dogCx ? -1 : 1
  }
  const leave = (catLine, dogLine) => {
    g.el.classList.remove("sleepy")
    g.cy = S.H - g.size
    g.ctarget = catCx < S.W / 2 ? -g.size - 30 : S.W + 30
    g.speed = 260
    catSay(g, catLine)
    if (dogLine) doAction("wave", { keepGame: true, duration: 2200, line: dogLine })
    catPhase(g, "leave", now)
  }

  switch (g.phase) {
    case "enter": {
      // Walk up to the dog, stopping a little to its side.
      if (arrived) {
        g.ctarget = null
        faceCat()
        g.cfacing = dogCx < catCx ? -1 : 1
        catSay(g, pick(["냐옹~ 안녕!", "냥! 놀러 왔다냥~", "야옹! 뽀식이 있냥?"]))
        doAction("jump", { keepGame: true, duration: 900, line: pick(["냥이다!! 안녕!", "와! 냥이 친구 왔다!", "킁킁… 냥이 냄새! 반가워!"]) })
        burstHearts()
        catPhase(g, "greet", now)
      }
      return null
    }
    case "greet":
      faceCat()
      if (el < 2600) return null
      if (g.scene === "greet") {
        catSay(g, pick(["골골골… 😽", "여기 따뜻하다냥~"]), 3500)
        doAction("sit", { keepGame: true, duration: 6000, line: pick(["냥이랑 같이 앉아 있으니까 좋다~", "우리 사이좋죠? 헤헤"]) })
        catPhase(g, "sit", now)
      } else if (g.scene === "chase") {
        g.ctarget = catCx < S.W / 2 ? S.W - g.size - 10 : 10
        g.speed = 380
        catSay(g, "나 잡아 봐라냥~!")
        say("거기 서! 잡을 거야!")
        catPhase(g, "run", now)
      } else {
        g.ctarget = clamp(BED.x + (BED.w - g.size) / 2, 0, S.W - g.size)
        g.speed = 200
        catSay(g, "저 방석 폭신해 보인다냥…")
        catPhase(g, "tobed", now)
      }
      return null
    case "sit":
      faceCat()
      if (el > 6500) leave("또 올게냥~ 👋", "잘 가, 냥이야! 또 와!")
      return null
    case "run": {
      if (arrived) {
        // Escape onto a window top if there is one nearby, otherwise turn around and get caught.
        const edge = PERCH.edges.find((e) => e.top > g.size + 10 && catCx > e.left - 200 && catCx < e.right + 200 && e.right - e.left > g.size + 20)
        if (edge) {
          g.edge = edge
          g.cx = clamp(g.cx, edge.left + 5, edge.right - g.size - 5)
          g.cy = edge.top - g.size
          catSay(g, "높은 데는 못 오지냥~ 😼", 3500)
          doAction("beg", { keepGame: true, duration: 3000, line: "치사해! 내려와~!" })
          catPhase(g, "high", now)
        } else {
          g.ctarget = clamp(dogCx - g.size / 2, 0, S.W - g.size)
          g.speed = 260
          catPhase(g, "caught", now)
        }
        return null
      }
      return catCx - S.w / 2 - g.cfacing * S.w * 0.6
    }
    case "high":
      faceCat()
      if (el > 4200) {
        g.cy = S.H - g.size
        leave("헤헤 재밌었다냥! 또 올게~", "다음엔 꼭 잡을 거야! 잘 가~")
      }
      return null
    case "caught":
      if (arrived || Math.abs(catCx - dogCx) < S.w * 0.5) {
        g.ctarget = null
        catSay(g, "냐앙! 잡혔다냥~")
        doAction("yay", { keepGame: true, duration: 1500, line: "잡았다!! 내가 이겼다!" })
        burstHearts()
        catPhase(g, "sit", now - 2500)
      }
      return null
    case "tobed":
      if (arrived) {
        g.el.classList.add("sleepy")
        catSay(g, "zZ 여기 폭신하다냥…", 4000)
        catPhase(g, "napping", now)
        return clamp(BED.x - S.w * 0.9, 0, span())
      }
      return null
    case "napping":
      if (el > 1500 && el < 1600) say("어? 내 방석인데…")
      if (el > 4000 && !g.sharing) {
        g.sharing = true
        doAction("nap", { keepGame: true, duration: 6000, line: "…그래, 같이 자자! zZ" })
      }
      if (el > 11000) leave("잘 잤다냥! 방석 고마워~", "푹 잤어? 또 와~!")
      return el < 4000 ? clamp(BED.x - S.w * 0.9, 0, span()) : null
    case "leave":
      if (arrived) g.until = 0
      return null
  }
  return null
}

function startCatVisit(asked, scene) {
  if (!CAT.on && !asked) return false
  if ((S.game && S.game.kind !== "cat") || S.drag || FOCUS.phase === "focus" || S.action === "fall") {
    if (asked) say("지금은 바빠요~ 조금 있다가 불러 줘요!")
    return false
  }
  if (S.game) return false
  CAT.nextVisit = performance.now() + (40 + Math.random() * 50) * 60000
  startGame("cat", 90000, asked ? "냥이 친구 불러 올게요! 왈왈!" : pick(["어? 누가 온다!", "킁킁… 고양이 냄새가 나요!"]))
  if (scene && S.game) {
    S.game.scene = scene
  }
  return true
}

function isOverCat(cx, cy) {
  const g = S.game
  return Boolean(g && g.kind === "cat" && cx >= g.cx && cx <= g.cx + g.size && cy >= g.cy && cy <= g.cy + g.size)
}
function petCat() {
  const g = S.game
  catSay(g, pick(["골골골… 😻", "냐앙~ 거기 좋다냥", "냥! (꼬리 살랑)"]))
  gain("pet")
}
window.__cat = { CAT, startCatVisit } // smoke test

// ---------- focus timer (뽀모도로) ----------
// "25분 집중" → the dog waits quietly on its cushion with a countdown, then calls a 5-minute break.
const FOCUS = { phase: null, until: 0, minutes: 25, badge: null, timer: null }

function focusBadge(text) {
  if (!FOCUS.badge) {
    FOCUS.badge = document.createElement("span")
    FOCUS.badge.className = "fx focus-badge"
    fxEl.appendChild(FOCUS.badge)
  }
  FOCUS.badge.textContent = text
  const x = BED.on ? BED.x + BED.w / 2 : S.x + S.w / 2
  FOCUS.badge.style.left = `${Math.round(clamp(x - 45, 4, S.W - 100))}px`
  FOCUS.badge.style.top = `${Math.round(S.H - (BED.on ? BED.h : 0) - S.h - 34)}px`
}

function startFocus(minutes) {
  stopFocus(false)
  FOCUS.phase = "focus"
  FOCUS.minutes = minutes
  FOCUS.until = Date.now() + minutes * 60000
  FOCUS.timer = setInterval(focusTick, 1000)
  focusTick()
  const line = `${minutes}분 집중 시작! 🍅 저는 방석에서 조용히 기다릴게요. 화이팅!`
  if (!walkToBed(() => doAction("sit", { duration: 1e9 }), line)) doAction("sit", { line, duration: 1e9 })
  return line
}

function stopFocus(asked) {
  clearInterval(FOCUS.timer)
  FOCUS.timer = null
  const was = FOCUS.phase
  FOCUS.phase = null
  if (FOCUS.badge) FOCUS.badge.remove()
  FOCUS.badge = null
  if (asked && was) {
    const line = was === "focus" ? "집중 타이머를 멈췄어요! 수고했어요~" : "쉬는 시간 끝! 언제든 또 집중해요!"
    doAction("wag", { line })
    return line
  }
  return null
}

function notify(title, body) {
  try {
    new Notification(title, { body, silent: false })
  } catch {
    // notifications blocked: the dog still says it
  }
}

function focusTick() {
  const left = Math.max(0, FOCUS.until - Date.now())
  const mm = String(Math.floor(left / 60000)).padStart(2, "0")
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0")
  focusBadge(FOCUS.phase === "focus" ? `🍅 집중 ${mm}:${ss}` : `☕ 휴식 ${mm}:${ss}`)
  if (left > 0) return
  if (FOCUS.phase === "focus") {
    dayRoll()
    MOOD.daily.focus = (MOOD.daily.focus || 0) + 1
    MOOD.dirty = true
    gain("trick")
    const n = MOOD.daily.focus
    const line = `집중 끝!! ${FOCUS.minutes}분 동안 정말 잘했어요! 오늘 ${n}번째 ${"🍅".repeat(Math.min(n, 5))}\n이제 5분 쉬어요~ ☕`
    notify(`🍅 ${S.name}의 집중 타이머`, `${FOCUS.minutes}분 집중 끝! 5분 쉬어요.`)
    FOCUS.phase = "break"
    FOCUS.until = Date.now() + 5 * 60000
    ringReminder(line)
  } else {
    stopFocus(false)
    const line = `쉬는 시간 끝! ${ownerLabel()}, 다시 집중해 볼까요? "집중 시작"이라고 말해 줘요! 💪`
    notify(`☕ ${S.name}의 집중 타이머`, "쉬는 시간 끝! 다시 집중해 볼까요?")
    ringReminder(line)
  }
}

function focusChat(text) {
  if (/(집중|뽀모도로|포모도로)/.test(text) && /(끝|그만|멈춰|중지|취소|스톱|stop)/i.test(text)) {
    const line = stopFocus(true) || "지금은 집중 타이머가 안 돌고 있어요~"
    window.pet.chatReply(line)
    return true
  }
  if (!/(집중|뽀모도로|포모도로)/.test(text)) return false
  const m = text.match(/(\d{1,3})\s*분/)
  const minutes = m ? clamp(Number(m[1]), 1, 180) : 25
  const line = startFocus(minutes)
  window.pet.chatReply(line + "\n(멈추려면 \"집중 그만\")")
  return true
}
window.__focus = { FOCUS, startFocus, stopFocus, focusTick } // smoke test

// ---------- 뽀식이's cushion (방석) ----------
// It sits on the floor; the dog sleeps and rests in it. Drag it to move it (the place is saved).
const BED = { on: true, ratio: 0.86, x: 0, w: 140, h: 40, drag: null, loaded: false }
const bedBackEl = document.getElementById("bedBack")
const bedFrontEl = document.getElementById("bedFront")

function placeBed() {
  BED.w = Math.round(S.w * 1.15)
  BED.h = Math.round(BED.w * 0.3)
  BED.x = clamp(BED.ratio * S.W - BED.w / 2, 0, Math.max(0, S.W - BED.w))
  const top = S.H - BED.h
  bedBackEl.style.cssText = `width:${BED.w}px;height:${BED.h}px;transform:translate(${BED.x}px,${top}px)`
  bedFrontEl.style.cssText = `width:${BED.w}px;height:${Math.round(BED.h * 0.45)}px;transform:translate(${BED.x}px,${S.H - Math.round(BED.h * 0.45)}px)`
  bedBackEl.classList.toggle("show", BED.on)
  bedFrontEl.classList.toggle("show", BED.on)
  if (decoEl) placeDecoration()
}
window.addEventListener("resize", placeBed)

function isOverBed(cx, cy) {
  return BED.on && cx >= BED.x && cx <= BED.x + BED.w && cy >= S.H - BED.h - 6 && cy <= S.H
}
const bedSpotX = () => BED.x + (BED.w - S.w) / 2
const onBed = () => BED.on && !S.perch && Math.abs(S.x - bedSpotX()) < 12

// Walk (or run) to the cushion first, then do `then`. Returns false when there is no cushion to go to.
function walkToBed(then, line) {
  if (!BED.on || S.perch || S.drag || S.action === "fall") return false
  if (onBed()) return false
  const far = Math.abs(S.x - bedSpotX()) > S.W * 0.4
  doAction(far ? "run" : "walk", { targetX: bedSpotX(), line })
  S.onArrive = () => {
    S.x = bedSpotX()
    then()
  }
  return true
}

function restOnBed(asked) {
  if (!BED.on) {
    if (asked) say("방석이 꺼져 있어요! 메뉴에서 방석을 켜 주세요~")
    return false
  }
  if (S.perch) hopDown()
  const rest = () => {
    S.facing = Math.random() < 0.5 ? 1 : -1
    const pose = pick(["sit", "doze", "belly", "sit"])
    doAction(pose, { line: pick(["방석 최고~ 폭신폭신!", "여기가 제 자리예요!", "방석에서 쉬는 중~ 💤", "빙글빙글… 자리 잡았다!"]), duration: 5000 + Math.random() * 5000 })
  }
  if (!walkToBed(rest, asked ? pick(["방석으로 가요~", "제 자리로 출발!"]) : undefined)) rest()
  return true
}

function startBedDrag(e) {
  BED.drag = { offX: e.clientX - BED.x, startX: e.clientX, moved: false }
  bedBackEl.classList.add("moving")
}
function moveBed(e) {
  const d = BED.drag
  if (Math.abs(e.clientX - d.startX) > 5) d.moved = true
  if (!d.moved) return
  BED.ratio = clamp((e.clientX - d.offX + BED.w / 2) / S.W, 0, 1)
  placeBed()
}
function endBedDrag() {
  const d = BED.drag
  BED.drag = null
  bedBackEl.classList.remove("moving")
  if (d.moved) {
    MOOD.dirty = true // the place is saved with the dog's state
    saveMood()
    if (!careBusy()) doAction("wag", { line: pick(["방석 옮겼어요? 거기도 좋아요!", "새 자리 마음에 들어요!"]) })
  } else restOnBed(true) // a click on the cushion calls the dog to it
}
window.__bed = { BED, restOnBed, placeBed, walkToBed } // smoke test

// ---------- standing on top of other windows ----------
// The main process sends the visible top edges of other apps' windows (Windows only).
const PERCH = { edges: [], since: 0, stayMs: 0, nextClimb: performance.now() + 60000 }
const perchMin = () => S.perch.left - S.w * 0.2
const perchMax = () => S.perch.right - S.w * 0.8

function landingEdge(fromBottom, toBottom) {
  const cx = S.x + S.w / 2
  return PERCH.edges.find((e) => e.id !== PERCH.skipId && e.top >= fromBottom - 1 && e.top <= toBottom + 1 && cx > e.left + 10 && cx < e.right - 10) || null
}

function onWindows(list) {
  PERCH.edges = Array.isArray(list) ? list : []
  if (!S.perch) return
  const e = PERCH.edges.find((w) => w.id === S.perch.id)
  const cx = S.x + S.w / 2
  if (!e || Math.abs(e.top - S.perch.top) > 400 || cx < e.left - 5 || cx > e.right + 5) {
    // The window closed, was minimized, covered or yanked away: fall off.
    S.perch = null
    if (!S.drag) {
      S.vx = 0
      S.vy = -150
      doAction("fall", { line: pick(["으앗! 떨어진다~!", "어어어? 창이 사라졌어요!"]) })
    }
    return
  }
  // The window moved (both ends shifted the same): ride along with it.
  const dl = e.left - S.perch.left
  const dr = e.right - S.perch.right
  if (Math.abs(dl - dr) < 3) S.x += dl
  S.perch = e
}
window.pet.onWindows(onWindows)

// Jump in an arc onto a window's top edge.
function climbWindow(asked) {
  if (S.drag || S.action === "fall") return false
  const options = PERCH.edges.filter((e) => e.top < S.y + S.h - 40 && e.top >= S.h + 2 && e.right - e.left >= S.w + 40)
  if (!options.length) {
    if (asked) explainNoWindow()
    return false
  }
  const near = options.sort((a, b) => Math.abs((a.left + a.right) / 2 - S.x) - Math.abs((b.left + b.right) / 2 - S.x))[0]
  const tx = clamp(S.x, near.left + 10, near.right - S.w - 10)
  const ty = near.top - S.h
  PERCH.skipId = null
  const T = Math.max(0.6, 1.4 * Math.sqrt((2 * Math.max(0, S.y - ty)) / GRAVITY))
  S.perch = null
  doAction("fall", { line: pick(["영차! 창 위로 점프!", "저 위에 올라가 볼래요!", "높은 데 좋아~ 점프!"]) })
  S.vx = (tx - S.x) / T
  S.vy = (ty - S.y - 0.5 * GRAVITY * T * T) / T
  PERCH.since = performance.now()
  PERCH.stayMs = 40000 + Math.random() * 60000
  return true
}

// Says why there is nothing to climb, so the owner can tell what is wrong.
async function explainNoWindow() {
  let st = null
  try {
    st = await window.pet.perchStatus()
  } catch {
    st = null
  }
  let line = "올라갈 창이 안 보여요~ 창을 하나 열어 줘요!"
  if (st) {
    if (st.platform !== "win32") line = "창 위에 올라가기는 윈도우에서만 돼요~"
    else if (!st.on) line = "설정에서 '창 위로 올라가기'가 꺼져 있어요!"
    else if (!st.running && st.error) line = `창 찾기가 멈췄어요… (오류: ${st.error.slice(0, 60)})`
    else if (!st.lists) line = "창을 찾는 중이에요… 10초 뒤에 다시 말해 줘요!"
    else if (!st.edges) line = `창 ${st.raw}개가 보이는데 올라설 자리가 없어요… 창을 화면 가운데로 옮겨 줘요!`
    else line = `창 ${st.edges}개 위에 자리가 있는데… 제가 서 있는 곳보다 높은 창이 없어요!`
  }
  doAction("sit", { line, duration: 4000 })
  setTimeout(() => say(line, 8000), 50)
  window.pet.chatReply(line)
}

function hopDown(asked) {
  if (!S.perch) {
    if (asked) say("저 지금 바닥에 있어요~")
    return false
  }
  PERCH.skipId = S.perch.id // jumping off: don't land on the same window again
  PERCH.nextClimb = performance.now() + (90 + Math.random() * 120) * 1000
  S.perch = null
  S.vx = (Math.random() < 0.5 ? -1 : 1) * 120
  S.vy = -380
  doAction("fall", asked ? { line: "폴짝! 내려왔어요~" } : {})
  return true
}

// Called when the dog picks its next idle action.
function perchTick() {
  const now = performance.now()
  if (S.perch) {
    if (now - PERCH.since > PERCH.stayMs || Math.random() < 0.06) return hopDown()
    if (Math.random() < 0.15) {
      doAction("sit", { line: pick(["여기 높아서 좋다~", "창 위에서 보니까 다 보여요!", "여기 내 자리!"]) })
      return true
    }
    return false
  }
  if (now < PERCH.nextClimb || !PERCH.edges.length) return false
  PERCH.nextClimb = now + (90 + Math.random() * 150) * 1000
  return Math.random() < 0.6 && climbWindow(false)
}
window.__perch = { PERCH, onWindows, climbWindow, hopDown } // smoke test

// ---------- weather (from the main process) and seasons ----------
const WX = { briefed: "", lastRainShow: 0, lastTempLine: 0, lastSeasonFx: 0, greeted: "" }
const wxKind = (w) => (!w ? "" : w.word === "눈" ? "snow" : ["비", "소나기", "천둥번개"].includes(w.word) ? "rain" : "")

function weatherSummary(w = S.weather) {
  if (!w) return null
  let tip = ""
  if (wxKind(w) === "rain" || w.rain >= 50) tip = "우산 꼭 챙겨요! ☂️"
  else if (wxKind(w) === "snow") tip = "길 미끄러우니까 조심해요! ⛄"
  else if (w.min <= -5) tip = "엄청 추워요! 목도리 꼭 해요! 🧣"
  else if (w.min <= 3) tip = "쌀쌀해요, 따뜻하게 입어요! 🧥"
  else if (w.max >= 31) tip = "너무 더워요! 물 많이 마셔요! 💧"
  else if (w.code <= 1) tip = "산책하기 좋은 날씨예요! 🐾"
  return `${w.icon} 지금 ${w.city} ${w.temp}도, ${w.word}!\n오늘 최고 ${w.max}도 / 최저 ${w.min}도, 비 올 확률 ${w.rain}%\n${tip}`.trim()
}

function weatherChat(text) {
  if (!S.weather || !/(날씨|기온|몇\s*도|우산|비\s*와\?|비\s*올까|더워\?|추워\?)/.test(text)) return false
  const line = weatherSummary()
  window.pet.chatReply(line)
  doAction(wxKind(S.weather) === "rain" ? "sit" : "wag", { duration: 3000 })
  setTimeout(() => say(line, 7000), 50)
  return true
}

function onWeather(w) {
  if (!S.weatherOn) return
  S.weather = w
  weatherTick()
}
window.pet.onWeather(onWeather)

function weatherTick() {
  const w = S.weather
  if (!w || careBusy() || (S.idleSeconds || 0) >= 300) return
  const now = Date.now()
  const d = new Date()
  const day = d.toDateString()
  // Morning briefing: the first time the owner is at the PC each day (after 6 a.m.).
  if (WX.briefed !== day && d.getHours() >= 6) {
    WX.briefed = day
    const line = `${ownerLabel()}, 오늘 날씨 알려 줄게요!\n` + weatherSummary(w)
    doAction(wxKind(w) === "rain" ? "sit" : "jump", { duration: 3200 })
    setTimeout(() => say(line, 9000), 50)
    return
  }
  // It is raining or snowing outside right now: show it now and then.
  const kind = wxKind(w)
  if (kind && now - WX.lastRainShow > 75 * 60000) {
    WX.lastRainShow = now
    if (kind === "rain") SPECIAL.rain(`밖에 진짜 비 와요! ${ownerLabel()}, 나갈 때 우산! ☂️`)
    else SPECIAL.snow(`밖에 진짜 눈 와요!! ${ownerLabel()}, 눈 온다 눈~! ⛄`)
    return
  }
  if (now - WX.lastTempLine > 3 * 3600000) {
    if (w.temp >= 30) {
      WX.lastTempLine = now
      return doAction("drink", { line: `헥헥… 밖이 ${w.temp}도래요! ${ownerLabel()}도 물 마셔요 💧` })
    }
    if (w.temp <= -3) {
      WX.lastTempLine = now
      return doAction("shake", { line: `부르르… 밖이 ${w.temp}도래요! ${ownerLabel()}, 따뜻하게 입어요 🧣` })
    }
  }
}
setInterval(weatherTick, 5 * 60000)

// Seasons and special days (the PC's calendar).
function seasonInfo(d = new Date()) {
  const m = d.getMonth() + 1
  const day = d.getDate()
  const special = {
    "1-1": ["새해 복 많이 받으세요! 올해도 같이 놀아요! 🎍", "🎍"],
    "2-14": ["오늘은 발렌타인데이! 초콜릿은 강아지한테 안 돼요~ 마음만 받을게요 💝", "💝"],
    "3-1": ["오늘은 삼일절이에요! 🇰🇷", "🇰🇷"],
    "3-14": ["오늘은 화이트데이! 사탕보다 간식이 좋아요~ 🍭", "🍭"],
    "5-5": ["오늘은 어린이날! 저도 아기 강아지 마음으로 놀래요! 🎈", "🎈"],
    "5-8": ["오늘은 어버이날! 부모님께 전화 한 통 어때요? 💐", "💐"],
    "8-15": ["오늘은 광복절이에요! 🇰🇷", "🇰🇷"],
    "10-3": ["오늘은 개천절이에요! 🇰🇷", "🇰🇷"],
    "10-9": ["오늘은 한글날! 저도 한글 잘 읽어요~ 왈! 📜", "📜"],
    "10-31": ["오늘은 할로윈! 사탕 안 주면 장난칠 거예요~ 🎃", "🎃"],
    "12-24": ["내일은 크리스마스! 산타 할아버지 오실까요? 🎅", "🎄"],
    "12-25": ["메리 크리스마스!! 🎄 선물… 저는 간식이면 돼요!", "🎄"],
    "12-31": ["올해 마지막 날이에요! 올해도 같이 있어서 행복했어요 💕", "🎆"],
  }[`${m}-${day}`]
  const season =
    m === 12 ? ["12월이에요! 곧 크리스마스~ 🎄 따뜻하게 지내요!", "🎄", "❄️"]
    : m <= 2 ? ["겨울이에요! 추우니까 감기 조심해요 ⛄", "⛄", "❄️"]
    : m <= 5 ? ["봄이에요! 꽃 피는 계절~ 산책 가고 싶다 🌸", "🌷", "🌸"]
    : m <= 8 ? ["여름이에요! 덥지만 수박은 맛있어요 🍉", "🍉", ""]
    : ["가을이에요! 낙엽 밟으면 바스락바스락~ 🍂", "🍁", "🍂"]
  return { line: special ? special[0] : season[0], deco: special ? special[1] : season[1], fall: season[2] }
}

// A little seasonal decoration sits on the floor (a tree in December, a pumpkin at Halloween…).
let decoEl = null
function placeDecoration() {
  const info = seasonInfo()
  if (!S.weatherOn) {
    if (decoEl) decoEl.remove()
    decoEl = null
    return
  }
  if (!decoEl) {
    decoEl = document.createElement("span")
    decoEl.className = "fx deco"
    fxEl.appendChild(decoEl)
  }
  decoEl.textContent = info.deco
  decoEl.style.left = `${Math.round(clamp(BED.x - 60, 10, S.W - 50))}px`
  decoEl.style.top = `${Math.round(S.H - 46)}px`
}
window.addEventListener("resize", placeDecoration)

setInterval(() => {
  if (!S.weatherOn || careBusy() || (S.idleSeconds || 0) >= 300) return
  const d = new Date()
  const info = seasonInfo(d)
  const day = d.toDateString()
  placeDecoration()
  if (WX.greeted !== day && WX.briefed === day) {
    // After the weather briefing, a seasonal hello once a day.
    WX.greeted = day
    return doAction("wag", { line: info.line, duration: 3500 })
  }
  if (info.fall && !wxKind(S.weather) && Date.now() - WX.lastSeasonFx > 50 * 60000) {
    WX.lastSeasonFx = Date.now()
    weather(info.fall, 18, info.fall === "❄️" ? "snowfall" : "rainfall slow", 8000)
  }
}, 3 * 60000)
window.__weather = { onWeather, weatherTick, seasonInfo, WX, placeDecoration } // smoke test

// ---------- reminders ("3시에 회의 알려줘") ----------
async function handleReminderChat(text) {
  const R = window.dogReminders
  if (!R) return false
  const o = ownerLabel()
  const r = R.parseReminder(text)
  let line = null
  if (r) {
    const what = r.text || (/깨워/.test(text) ? "일어날 시간" : "")
    const ok = await window.pet.addReminder(r.at.getTime(), what)
    line = ok
      ? `알겠어요! ${R.formatWhen(r.at)}에 ${what ? `"${what}" ` : ""}꼭 알려 드릴게요! 🐾`
      : "앗, 알림을 더 만들 수 없어요… 메뉴 ⏰ 알림에서 몇 개 지워 주세요!"
    if (ok) doAction("paw", { line, duration: 2500 })
  } else {
    const cmd = R.reminderCommand(text)
    if (!cmd) return false
    if (cmd === "clear") {
      const n = await window.pet.clearReminders()
      line = n ? `알림 ${n}개를 다 지웠어요! 🧹` : "지울 알림이 없어요~"
    } else {
      const list = await window.pet.listReminders()
      line = list.length
        ? `${o}의 알림이에요!\n` + list.slice(0, 8).map((x) => `⏰ ${R.formatWhen(x.at)} ${x.text || "약속"}`).join("\n")
        : `아직 알림이 없어요! "3시에 회의 알려줘"처럼 말해 주세요~`
    }
    doAction("sit", { line, duration: 3000 })
  }
  window.pet.chatReply(line)
  say(line, 6000)
  return true
}

function ringReminder(text) {
  if (S.napping) S.napping = false
  burstHearts()
  // Run to the middle of the screen, then jump around so it is hard to miss.
  S.script = null
  doAction("run", { targetX: Math.max(0, S.W / 2 - S.w / 2), speed: 420, line: text })
  setTimeout(() => doAction("jump", { line: text, duration: 2600 }), 1800)
  setTimeout(() => say(text, 12000), 1900)
}

// ---------- daily care: stretch, water, meals, bedtime ----------
const CARE = { day: "", said: {}, activeSince: 0, lastStretch: 0, lastWater: 0, lastEyes: 0 }
function careBusy() {
  return FOCUS.phase === "focus" || S.drag || S.game || S.script || S.napping || ["sleep", "nap", "fall"].includes(S.action)
}
function careSay(key, action) {
  const line = lineFor(key)
  doAction(action, { line, duration: 4000 })
  setTimeout(() => say(line, 7000), 50)
}
function careTick(nowMs = Date.now(), date = new Date()) {
  if (!S.care) return
  const day = date.toDateString()
  if (CARE.day !== day) CARE.day = day
  if (CARE.saidDay !== day) (CARE.said = {}), (CARE.saidDay = day)
  if ((S.idleSeconds || 0) >= 300) {
    CARE.activeSince = 0 // away from the PC = a real break
    return
  }
  if (!CARE.activeSince) Object.assign(CARE, { activeSince: nowMs, lastStretch: nowMs, lastWater: nowMs, lastEyes: nowMs })
  if (careBusy()) return
  const h = date.getHours()
  const m = date.getMinutes()
  const once = (k) => (CARE.said[k] ? false : (CARE.said[k] = true))
  if (h === 12 && m >= 40 && once("lunch")) return careSay("lunch", "eat")
  if (h === 18 && m >= 30 && once("dinner")) return careSay("dinner", "eat")
  if (h >= 0 && h < 4 && nowMs - CARE.activeSince > 20 * 60000 && once("late")) return careSay("late", "yawn")
  if (nowMs - CARE.lastStretch >= 60 * 60000) {
    CARE.lastStretch = nowMs
    return careSay("stretch", "bow")
  }
  if (nowMs - CARE.lastWater >= 90 * 60000) {
    CARE.lastWater = nowMs
    return careSay("water", "drink")
  }
  if (nowMs - CARE.lastEyes >= 40 * 60000 && nowMs - CARE.lastStretch >= 15 * 60000) {
    CARE.lastEyes = nowMs
    return careSay("eyes", "sit")
  }
}
setInterval(() => careTick(), 60 * 1000)
window.__care = { CARE, careTick } // smoke test

// ---------- hourly chime ----------
const CHIME = {
  9: "오늘도 힘내요!",
  12: "점심 먹을 시간이에요!",
  15: "물 한 잔 마셔요~",
  18: "퇴근 시간이다! 수고했어요!",
  22: "슬슬 쉴 시간이에요~",
}
setInterval(() => {
  const d = new Date()
  const h = d.getHours()
  if (d.getMinutes() !== 0 || h === S.lastChime || h < 7) return
  S.lastChime = h
  if (S.drag || S.napping || ["sleep", "nap", "fall"].includes(S.action)) return
  const ap = h < 12 ? "오전" : "오후"
  const extra = CHIME[h] || pick(["물 한 잔 마셔요~", "눈 좀 쉬어요~", "기지개 한 번 쭉!"])
  doAction("sit", { line: `${ownerLabel()}, ${ap} ${h % 12 || 12}시예요! ${extra}`, duration: 4000 })
}, 15000)

// ---------- main loop ----------
let last = performance.now()
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  S.W = window.innerWidth
  S.H = window.innerHeight

  if (!S.entered) {
    // Entrance: drop in from the top of the screen.
    S.entered = true
    S.x = Math.random() * Math.max(0, S.W - S.w)
    S.y = -S.h
    S.vx = 0
    S.vy = 0
  }

  updateItem(dt)

  const a = S.action
  if (a === "drag") {
    // Position follows the mouse in the mousemove handler.
  } else if (a === "fall") {
    S.vy += GRAVITY * dt
    S.x += S.vx * dt
    const prevY = S.y
    S.y += S.vy * dt
    // Falling past the top edge of a window: land on it.
    if (S.vy > 0 && !S.perch) {
      const edge = landingEdge(prevY + S.h, S.y + S.h)
      if (edge) {
        S.perch = edge
        S.y = ground()
      }
    }
    if (S.y >= S.H - S.h) PERCH.skipId = null
    const span = Math.max(0, S.W - S.w)
    if (S.x < 0 || S.x > span) {
      S.vx = -S.vx * 0.5
      S.x = clamp(S.x, 0, span)
    }
    if (S.y >= ground()) {
      S.y = ground()
      if (S.vy > 900) {
        S.vy = -S.vy * 0.3
        S.vx *= 0.6
      } else {
        S.vx = 0
        S.vy = 0
        let line
        if (!S.greeted) {
          S.greeted = true
          line = S.ownerName ? `왈! ${ownerLabel()}! ${S.name} 왔어요!` : `왈! ${S.name} 왔어요!`
        } else if (S.perch && Math.random() < 0.7) line = pick(["창 위에 착지! 높다~", "영차! 올라왔다!", "여기 경치 좋아요~"])
        else if (Math.random() < 0.5) line = lineFor("land")
        doAction("land", { line })
      }
    }
  } else {
    // Keep the dog standing on the floor (e.g. after the screen size changed).
    S.y = ground()
    if (S.game) tickGame(now, dt)
    if (a === "fetch" && S.item) S.targetX = clamp(S.item.x - S.w / 2, 0, Math.max(0, S.W - S.w))
    const moving = MOVING.has(a)
    if (moving && S.targetX !== null) {
      const dx = S.targetX - S.x
      const itemMoving = a === "fetch" && S.item && (S.item.vx !== 0 || S.item.y < S.H - S.item.size)
      const step = S.speed * dt
      if (Math.abs(dx) <= step && !itemMoving) {
        S.x = S.targetX
        arrive()
      } else if (Math.abs(dx) > step) {
        S.x += Math.sign(dx) * step
        if (POSE[a] === "walk") S.walkDist += step
        S.facing = dx < 0 ? -1 : 1
      }
    } else if (now > S.until) {
      // During a game the dog waits for the game to move it; otherwise it picks something to do.
      if (!(S.script && nextStep())) {
        if (S.game) doAction("wag", { keepGame: true, duration: 1e9 })
        else pickNext()
      }
    }
    if (a === "chase") S.facing = Math.floor(now / 170) % 2 ? 1 : -1
  }

  if (!S.free) S.x = clamp(S.x, 0, Math.max(0, S.W - S.w))
  if (S.perch && S.action !== "fall" && S.action !== "drag") S.x = clamp(S.x, perchMin(), perchMax())
  // The dog may walk out from under a resting cursor: let clicks through again.
  if (!S.ignoring && !S.drag && !BED.drag && !isOverPet(S.mouseX, S.mouseY) && !isOverBed(S.mouseX, S.mouseY) && !isOverCat(S.mouseX, S.mouseY) && !isOverGift(S.mouseX, S.mouseY)) {
    setIgnore(true)
    S.hovering = false
  }
  const moving = MOVING.has(S.action)
  tiltEl.style.transform = S.sprite ? "" : moving ? `rotate(${S.facing * 6}deg)` : ""
  if (S.sprite) drawSprite(now)
  petEl.style.transform = `translate(${S.x}px, ${S.y}px)`

  // Keep the speech bubble on screen near the edges.
  if (bubbleEl.classList.contains("show")) {
    const bw = bubbleEl.offsetWidth
    const center = S.x + S.w / 2
    const shift = clamp(center, bw / 2 + 4, S.W - bw / 2 - 4) - center
    bubbleEl.style.setProperty("--shift", `${shift}px`)
  }

  requestAnimationFrame(loop)
}

window.pet.getSettings().then((s) => {
  applySettings(s)
  setAnim("drag")
  requestAnimationFrame(loop)
})
