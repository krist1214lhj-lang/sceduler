// "3시에 회의 알려줘", "10분 뒤에 라면 알려줘", "내일 오전 9시에 병원 알려줘" → a time and what to say.
// Uses the PC's own clock (the desktop pet runs on the owner's computer).

const TRIGGER = /(알려|알림|말해\s*줘|깨워|리마인드|챙겨\s*줘)/
const WORD_HOURS = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 }
const AM = ["오전", "아침", "새벽"]
const PM = ["오후", "저녁", "밤", "낮"]

function relative(t) {
  const m = t.match(/(?:(\d+)\s*시간\s*(반)?)?\s*(?:(\d+)\s*분)?\s*(?:있다가|뒤|후)/)
  if (!m || !(m[1] || m[3])) return null
  const minutes = (Number(m[1]) || 0) * 60 + (m[2] ? 30 : 0) + (Number(m[3]) || 0)
  if (minutes < 1 || minutes > 7 * 24 * 60) return null
  return { minutes, phrase: m[0] }
}

function absolute(t) {
  let m = t.match(/(오전|오후|아침|저녁|밤|낮|새벽)?\s*(\d{1,2})\s*[:：]\s*(\d{2})/)
  if (m) return { mark: m[1], h: Number(m[2]), min: Number(m[3]), phrase: m[0] }
  m = t.match(/(오전|오후|아침|저녁|밤|낮|새벽)?\s*(\d{1,2}|열한|열두|다섯|여섯|일곱|여덟|아홉|한|두|세|네|열)\s*시\s*(?:(\d{1,2})\s*분|(반))?/)
  if (!m) return null
  const h = /\d/.test(m[2]) ? Number(m[2]) : WORD_HOURS[m[2]]
  return { mark: m[1], h, min: m[4] ? 30 : Number(m[3]) || 0, phrase: m[0] }
}

function at(now, dayOffset, h, min) {
  const d = new Date(now)
  d.setDate(d.getDate() + dayOffset)
  d.setHours(h, min, 0, 0)
  return d
}

function resolveAbsolute(a, now, dayWord) {
  if (a.h > 24 || a.min > 59) return null
  let hours
  if (a.h > 12) hours = [a.h % 24]
  else if (AM.includes(a.mark)) hours = [a.h % 12]
  else if (a.mark === "밤" && a.h === 12) hours = [0]
  else if (PM.includes(a.mark)) hours = [a.h === 12 ? 12 : a.h + 12]
  else if (dayWord) hours = [a.h <= 6 ? a.h + 12 : a.h % 12 === 0 ? 12 : a.h] // tomorrow "3시" means 3 p.m.
  else hours = a.h === 12 ? [12, 0] : [a.h, a.h + 12] // whichever comes next
  const offset = dayWord === "모레" ? 2 : dayWord === "내일" ? 1 : 0
  const options = hours.map((h) => at(now, offset, h, a.min)).filter((d) => d > now)
  if (options.length) return options.sort((x, y) => x - y)[0]
  // Every reading has passed today: take tomorrow's daytime reading ("2시" at 3 p.m. → tomorrow 2 p.m.).
  const h = hours.length > 1 ? (a.h <= 6 ? a.h + 12 : a.h % 12 === 0 ? 12 : a.h) : hours[0]
  return at(now, offset + 1, h, a.min)
}

function taskText(t, phrase) {
  let s = t.replace(phrase, " ").replace(/(오늘|내일|모레)/, " ")
  s = s.replace(/\s*(이?라고|하라고|하자고|(?<=다)고)?\s*(좀\s*)?(알려\s*(줘|주세요|줄래|줄래요|줘요)|알림\s*(해\s*줘|설정|맞춰\s*줘)?|말해\s*(줘|주세요)|깨워\s*(줘|주세요)|리마인드\s*(해\s*줘)?|챙겨\s*(줘|주세요))\s*[!.~?]*\s*$/, "")
  s = s.replace(/^\s*(에는|에|쯤에?|정도에?)\s*/, "").replace(/\s*(에|쯤)\s*$/, "")
  s = s.replace(/\s+/g, " ").trim().slice(0, 40)
  return s
}

// Returns { at: Date, text } or null when this is not a timed reminder.
export function parseReminder(raw, now = new Date()) {
  const t = String(raw).replace(/\s+/g, " ").trim()
  if (!TRIGGER.test(t)) return null
  const dayWord = (t.match(/(내일|모레)/) || [])[1]
  const rel = relative(t)
  if (rel) return { at: new Date(now.getTime() + rel.minutes * 60000), text: taskText(t, rel.phrase) }
  const abs = absolute(t)
  if (!abs) return null
  const when = resolveAbsolute(abs, now, dayWord)
  return when ? { at: when, text: taskText(t, abs.phrase) } : null
}

// "알림 보여줘" → "list", "알림 다 지워줘" → "clear"
export function reminderCommand(raw) {
  const t = String(raw)
  if (!/(알림|할\s*일|일정|약속)/.test(t)) return null
  if (/(취소|지워|삭제|없애|빼\s*줘)/.test(t)) return "clear"
  if (/(보여|목록|뭐|뭔지|있어|확인|알려)/.test(t)) return "list"
  return null
}

export function formatWhen(when, now = new Date()) {
  const d = new Date(when)
  const day0 = new Date(now)
  day0.setHours(0, 0, 0, 0)
  const diff = Math.floor((d - day0) / 86400000)
  const day = diff === 0 ? "오늘" : diff === 1 ? "내일" : diff === 2 ? "모레" : `${d.getMonth() + 1}월 ${d.getDate()}일`
  const h = d.getHours()
  const ap = h === 0 ? "밤" : h === 12 ? "낮" : h < 12 ? "오전" : "오후"
  const h12 = h % 12 === 0 ? 12 : h % 12
  const mm = d.getMinutes() ? ` ${d.getMinutes()}분` : ""
  return `${day} ${ap} ${h12}시${mm}`
}
