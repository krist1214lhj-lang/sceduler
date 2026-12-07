// 뽀식이의 대화 두뇌 - free, offline, rule based. No AI service is called.
// ONE brain for both: the desktop pet (src/brain-global.js) and the KakaoTalk channel bot
// (lib/dog-brain.ts in the web app) import this file, so a change here changes both.
// reply(text, ctx) -> { text, action?, hearts?, remember? }
//   action: what the dog does. The desktop pet plays it; the Kakao bot shows the matching picture.

// Picks a random line, avoiding the ones said most recently so the dog does not repeat itself.
const recent = []
const pick = (list) => {
  const fresh = list.filter((x) => !recent.includes(x))
  const choice = (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))]
  if (typeof choice === "string") {
    recent.push(choice)
    if (recent.length > 40) recent.shift()
  }
  return choice
}

// The dog lives in Korea, but the Kakao bot's server runs on UTC.
function koreaNow() {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000)
  return { month: d.getUTCMonth() + 1, date: d.getUTCDate(), day: d.getUTCDay(), hour: d.getUTCHours(), minute: d.getUTCMinutes() }
}

function owner(ctx) {
  return ctx.ownerName ? `${ctx.ownerName}님` : "주인님"
}

// Each rule: words to look for, then a reply (string list or function) and an optional action.
const RULES = [
  // ---- 🎄 Christmas ----
  {
    test: /(크리스마스까지|며칠\s*남|디데이)/,
    reply: () => {
      const t = koreaNow()
      const now = Date.UTC(2000, t.month - 1, t.date)
      const xmas = Date.UTC(2000, 11, 25)
      const n = Math.round((xmas - now) / 86400000)
      return { text: n > 0 ? `크리스마스까지 ${n}일 남았어요! 두근두근 🎄` : n === 0 ? "오늘이 크리스마스예요!! 메리 크리스마스! 🎅" : "크리스마스는 지났지만… 내년에도 같이 보내요! 🎄", action: "wag" }
    },
  },
  { test: /(산타|썰매)/, reply: () => ({ text: pick(["산타 할아버지! 호호호~ 🎅 선물 주세요!", "썰매 타고 오는 산타 할아버지 기다려요! 🛷"]), action: "xsanta" }) },
  { test: /(눈사람)/, reply: () => ({ text: "눈사람 만들자! 영차영차~ ⛄", action: "xsnowman" }) },
  { test: /(루돌프|산타\s*모자)/, reply: () => ({ text: "루돌프 사슴 코는~ 매우 반짝이는 코~ 🦌", action: "xhat" }) },
  { test: /(오늘\s*선물|선물\s*상자|어드벤트)/, reply: (ctx) => ({ text: ctx.desktop ? "오늘의 선물 상자 가져올게요! 🎁" : `선물 상자는 컴퓨터 속 ${ctx.name}가 매일 가져와요! PC에서 열어 봐요 🎁`, action: "xgift" }) },
  { test: /(크리스마스|메리\s*크리|성탄)/, reply: (ctx) => ({ text: pick([`메리 크리스마스, ${owner(ctx)}! 🎄🎅`, "크리스마스 최고! 징글벨~ 징글벨~ 🔔", "크리스마스엔 간식 두 배 맞죠? 헤헤 🎁"]), action: "dance" }) },
  { test: /(캐롤|징글벨)/, reply: () => ({ text: "징글벨~ 징글벨~ 아우우~ 🎶🔔", action: "howl" }) },
  { test: /(냥이|고양이)\s*(친구)?\s*(불러|와|놀러|데려|보고\s*싶)|냥이\s*친구/, reply: () => ({ text: "냥이 친구 불러 올게요! 왈왈! 🐈", action: "catvisit" }) },
  { test: /(병원\s*놀이|동물\s*병원|의사\s*놀이|수의사|진료\s*(하자|해|놀이))/, reply: (ctx) => ctx.desktop ? { text: "병원 놀이 하자! 선생님, 진료 잘 부탁해요~ 🩺", action: "clinic" } : { text: `병원 놀이는 컴퓨터 속 ${ctx.name}랑 할 수 있어요! PC 대화 창에 "병원 놀이"라고 써 주세요 🏥`, action: "sit" } },
  { test: /(털실|실\s*뭉치)/, reply: () => ({ text: "털실이다!! 🧶 마우스를 흔들어 봐요!", action: "yarn" }) },
  { test: /(집중|뽀모도로|포모도로)/, reply: (ctx) => ({ text: `집중 타이머는 컴퓨터 속 ${ctx.name}가 맡아요! PC 대화 창에 "25분 집중"이라고 써 주세요 🍅`, action: "sit" }) },
  { test: /(방석|네\s*자리|자리로\s*가|집에\s*가\s*있)/, reply: () => ({ text: pick(["방석으로 출발! 폭신폭신~", "제 자리로 갈게요!"]), action: "bed" }) },
  { test: /(창\s*위|올라가|올라와)/, reply: () => ({ text: pick(["영차! 창 위로 점프!", "높은 데 올라가 볼래요!"]), action: "perch" }) },
  { test: /(내려와|내려가)/, reply: () => ({ text: pick(["폴짝! 내려왔어요~", "내려갈게요!"]), action: "down" }) },
  {
    // Timed reminders live in the desktop pet (it keeps them and rings on time); everywhere else, explain how.
    test: /(알림|((\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(시|분)[^]*(알려|깨워)))/,
    reply: (ctx) =>
      ctx.desktop
        ? { text: `"3시에 회의 알려줘", "10분 뒤에 라면 알려줘"처럼 시간이랑 할 일을 같이 말해 주세요! ⏰`, action: "sit" }
        : { text: `알림은 컴퓨터 속 ${ctx.name}가 맡아요! PC ${ctx.name} 대화 창에 "3시에 회의 알려줘"라고 써 주세요 ⏰`, action: "sit" },
  },
  {
    test: /(내|제)\s*이름은\s*([가-힣A-Za-z0-9]{1,10})/,
    reply: (ctx, m) => {
      const n = m[2].replace(/(이야|야|예요|이에요|입니다|이라고|라고|요)$/, "")
      return { text: `${n}님! 이제 기억했어요! 왈왈! ${ctx.name}는 ${n}님이 제일 좋아요~`, action: "happy", remember: { ownerName: n } }
    },
  },
  {
    test: /(내\s*이름|나\s*누구)/,
    reply: (ctx) =>
      ctx.ownerName
        ? { text: `${ctx.ownerName}님이잖아요! 내가 제일 좋아하는 사람! 멍!`, action: "wag" }
        : { text: `음… 아직 몰라요! "내 이름은 ○○야"라고 알려주세요~`, action: "sit" },
  },
  {
    test: /(너|네)\s*(이름|누구)|이름이\s*뭐/,
    reply: (ctx) => ({ text: pick([`저는 ${ctx.name}예요! 왈!`, `${ctx.name}! ${ctx.name}라고 불러주세요~`]), action: "wag" }),
  },
  { test: /(몇\s*살|나이)/, reply: () => ({ text: pick(["강아지 나이는 비밀이에요~ 헤헤", "마음은 영원한 아기 강아지예요!", "나이는 몰라도 간식 먹는 법은 다 알아요!", "사람 나이로 치면… 음… 계산은 어려워요 헤헤"]), action: "wag" }) },
  { test: /(무슨\s*종|품종|견종)/, reply: () => ({ text: "살구색 토이푸들이에요! 곱슬곱슬 털 예쁘죠?", action: "spin" }) },

  { test: /^(앉아|앉자|sit)|앉아/, reply: () => ({ text: pick(["앉았어요! 착하죠?", "얌전히 앉았어요~ 간식 주실 거죠?"]), action: "sit" }) },
  { test: /(빵|bang)/i, reply: () => ({ text: pick(["으악! 당했다… 꼴깍", "빵! …(죽은 척 중이에요)"]), action: "bang" }) },
  { test: /(얼굴|부끄|가려|숨어)/, reply: () => ({ text: pick(["부끄부끄~ (얼굴 가림)", "아잉 몰라요~"]), action: "shy" }) },
  { test: /(하이\s*파이브|하이5|(?<!깜)짝)/, reply: () => ({ text: pick(["하이파이브! 짝!", "손바닥 짝! 왈!"]), action: "highfive" }) },
  { test: /(애교|주세요|부탁|두\s*발|서\s*봐)/, reply: () => ({ text: pick(["주세요~ 주세요~ (두 발로 서기)", "애교 발사! 헤헤"]), action: "beg" }) },
  { test: /(굴러|데굴|구르기)/, reply: () => ({ text: "데굴데굴~ 굴러간다~!", action: "roll" }) },
  { test: /(몸\s*털|부르르|털어)/, reply: () => ({ text: "부르르르~! 몸 털기!", action: "shake" }) },
  { test: /(킁킁|냄새)/, reply: () => ({ text: "킁킁… 어디서 맛있는 냄새가…?", action: "sniff" }) },
  { test: /(깡충|토끼)/, reply: () => ({ text: "깡충깡충~ 토끼처럼!", action: "hop" }) },
  { test: /(나비)/, reply: () => ({ text: "나비다!! 잡을 거야!", action: "butterfly" }) },
  { test: /(눈\s*(와|온|오|내려)|첫눈|눈사람)/, reply: (ctx) => ({ text: `눈이다!! ${owner(ctx)}, 눈 와요!`, action: "snow" }) },
  { test: /(비\s*(와|온|오|내려)|비가|우산)/, reply: () => ({ text: "비 온다~ 주룩주룩!", action: "rain" }) },
  { test: /(별똥별|소원|별\s*보)/, reply: () => ({ text: "별똥별이다! 소원 빌자! ✨", action: "star" }) },
  { test: /(따라\s*와|따라\s*다녀)/, reply: (ctx) => ({ text: `${owner(ctx)} 따라갈게요~!`, action: "followme" }) },
  { test: /(잡아\s*봐|도망|술래)/, reply: () => ({ text: "나 잡아봐라~! 못 잡지롱~", action: "tag" }) },
  { test: /(물\s*(마셔|마시|줘|먹)|목말라)/, reply: () => ({ text: "할짝할짝… 시원하다! 💧", action: "drink" }) },
  { test: /(택배|딩동|초인종|누구\s*세요)/, reply: () => ({ text: "왈왈! 누구세요?!", action: "doorbell" }) },
  { test: /(생일)/, reply: (ctx) => ({ text: `생일 축하해요, ${owner(ctx)}! 🎉 축하 댄스!`, action: "birthday" }) },
  { test: /(목욕|씻자|샤워)/, reply: () => ({ text: "목욕…? 거품 보글보글~", action: "bath" }) },
  { test: /(사진|셀카|찰칵)/, reply: () => ({ text: "찰칵! 예쁘게 나왔어요?", action: "photo" }) },
  { test: /(비눗방울|버블)/, reply: () => ({ text: "비눗방울이다! 잡을 거야!", action: "bubbles" }) },
  { test: /(선물)/, reply: () => ({ text: "선물이요?! 두근두근!", action: "gift" }) },
  { test: /(노래|아우|하울)/, reply: () => ({ text: "아우우우~~ 🎶", action: "howl" }) },
  { test: /(기다려)/, reply: () => ({ text: "기다려… 꾹 참는 중…", action: "stay" }) },
  { test: /(깜짝|놀라|무서)/, reply: () => ({ text: "왈?! 깜짝이야!", action: "surprise" }) },
  { test: /(뽀뽀|키스|쪽쪽)/, reply: () => ({ text: "쪽! 뽀뽀~ 💕", action: "kiss" }) },
  { test: /(생각|고민)/, reply: () => ({ text: "음… 간식 생각 중…", action: "think" }) },
  { test: /(야호|신나|기뻐)/, reply: () => ({ text: "야호!! 신난다!!", action: "yay" }) },
  { test: /(춤|댄스)/, reply: () => ({ text: "♪ 뽀식이 댄스 타임! ♪", action: "dance" }) },
  { test: /(인사\s*해|손\s*흔들|빠빠이|바이\s*바이)/, reply: () => ({ text: "안녕~! 안녕~! (앞발 흔들흔들)", action: "wave" }) },
  { test: /(꾸벅|졸아|졸고)/, reply: () => ({ text: "꾸벅… 꾸벅… 하아암~", action: "doze" }) },
  { test: /(운동|스쿼트|체조)/, reply: () => ({ text: "운동 시작! 하나! 둘!", action: "squat" }) },
  { test: /(뒹굴|배\s*(보여|만져|쓰담|긁)|배꼽)/, reply: () => ({ text: pick(["배 쓰담쓰담 해주세요~", "뒹굴뒹굴~ 기분 좋다!"]), action: "belly" }) },
  { test: /(우다다|달려|뛰어\s*놀)/, reply: () => ({ text: "우다다다다!! 신난다!!", action: "zoomies" }) },
  { test: /(꼬리)/, reply: () => ({ text: "꼬리 잡을 거야! 빙글빙글~", action: "chase" }) },
  { test: /(숨바꼭질|빼꼼|숨어\s*봐)/, reply: () => ({ text: "숨바꼭질! 나 찾아봐라~", action: "peek" }) },
  { test: /(하품|아함|하아암)/, reply: () => ({ text: "하아암~ 저도 하품 나와요…", action: "yawn" }) },
  { test: /^손|손\s*(줘|!)|악수/, reply: () => ({ text: pick(["손! 여기요~", "자, 손! 멍!"]), action: "paw" }) },
  { test: /(엎드려|누워|코\s*자|낮잠|자자|자러|잘\s*자|굿\s*나잇|졸려)/, reply: () => ({ text: pick(["네에… 새근새근… zzz", "잘 자요~ 저도 잘게요… zzz"]), action: "sleep" }) },
  { test: /(점프|뛰어)/, reply: () => ({ text: pick(["점프! 왈왈!", "높이 뛰었죠?!"]), action: "jump" }) },
  { test: /(돌아|빙글|회전)/, reply: () => ({ text: "빙글빙글~ 어지러워요 헤헤", action: "spin" }) },
  { test: /(이리\s*와|와\s*봐|컴온|come)/i, reply: (ctx) => ({ text: `${owner(ctx)}! 달려가요~!`, action: "come" }) },
  { test: /(산책|나가자|걷자)/, reply: () => ({ text: pick(["산책?! 신난다! 킁킁~", "산책 좋아요! 총총총~"]), action: "walk" }) },
  { test: /(공\s*놀이|공\s*던|공\s*줄|공놀이|공\s*가져)/, reply: () => ({ text: "공이다!! 던져주세요! 왈왈!", action: "ball" }) },
  { test: /(간식|밥|먹자|맘마|까까|껌)/, reply: () => ({ text: pick(["간식!!! 최고예요!", "냠냠 할 시간이다! 꼬리 붕붕~"]), action: "treat" }) },
  { test: /(놀자|놀아|심심)/, reply: () => ({ text: pick(["좋아요! 놀아요 놀아요!", "같이 놀아요! (쭉 기지개)"]), action: "bow" }) },
  { test: /(기지개|스트레칭)/, reply: () => ({ text: "쭈욱~ 기지개! 주인님도 같이 해요!", action: "bow" }) },

  // ---- little games ----
  {
    test: /(가위\s*바위\s*보|묵\s*찌\s*빠)|^(가위|바위|보)[!~.]*$/,
    reply: (ctx, m) => {
      const hands = ["가위", "바위", "보"]
      const mine = hands[Math.floor(Math.random() * 3)]
      const yours = ((ctx.text || "").match(/^(가위|바위|보)[!~.]*$/) || [])[1]
      if (!yours) return { text: `좋아요! 가위바위보! ✌️✊🖐 ${owner(ctx)}도 "가위", "바위", "보" 중에 하나 골라서 말해 봐요!`, action: "paw" }
      const win = { 가위: "보", 바위: "가위", 보: "바위" }
      const result = yours === mine ? "비겼다! 한 번 더!" : win[mine] === yours ? "제가 이겼다!! 왈왈! 🎉" : `${owner(ctx)}이 이겼어요… 간식 주면 인정할게요!`
      return { text: `저는 ${mine}! ${result}`, action: yours === mine ? "think" : win[mine] === yours ? "yay" : "shy" }
    },
  },
  { test: /(주사위)/, reply: () => ({ text: `데굴데굴~ 주사위는… ${1 + Math.floor(Math.random() * 6)}! 🎲`, action: "roll" }) },
  { test: /(동전|앞면|뒷면)/, reply: () => ({ text: `띠링~ 동전은… ${Math.random() < 0.5 ? "앞면" : "뒷면"}! 🪙`, action: "jump" }) },
  {
    test: /(운세|오늘\s*어때|행운)/,
    reply: (ctx) => ({
      text: pick([
        `오늘의 운세: 대박! ${owner(ctx)}한테 좋은 일이 생길 거예요! 🍀`,
        "오늘의 운세: 맛있는 걸 먹게 될 운! (저도 나눠 줘요)",
        "오늘의 운세: 작은 행운이 졸졸 따라와요~ 저처럼요! 🐾",
        "오늘의 운세: 조금 피곤할 수 있어요. 쉬엄쉬엄 해요!",
        "오늘의 운세: 웃을 일이 많은 날! 행운의 색은 살구색! 🧡",
        "오늘의 운세: 기다리던 소식이 올지도? 두근두근!",
      ]),
      action: "think",
    }),
  },
  {
    test: /(뭐\s*먹|메뉴|점심\s*추천|저녁\s*추천|배달)/,
    reply: () => {
      const food = pick(["김치찌개", "된장찌개", "제육볶음", "돈까스", "짜장면", "짬뽕", "떡볶이", "김밥", "비빔밥", "칼국수", "치킨", "피자", "햄버거", "초밥", "쌀국수", "부대찌개", "국밥", "냉면", "카레", "샌드위치"])
      return { text: pick([`오늘은 ${food} 어때요? 킁킁… 벌써 냄새 나는 것 같아요!`, `제 코가 말하길… ${food}! 🍽️`, `${food} 먹어요! 저는 옆에서 구경할게요~`]), action: "sniff" }
    },
  },
  {
    test: /(농담|웃겨|재밌는\s*(얘기|이야기|거)|개그|드립)/,
    reply: () => ({
      text: pick([
        "강아지가 제일 좋아하는 과일은? …개살구! 헤헤 🍑",
        "세상에서 가장 빠른 강아지는? …달려라 하니… 아니고 우다다 뽀식이!",
        "개가 사람을 가르치면? …개인 교습! 왈왈!",
        "강아지가 깜짝 놀라면? …개깜놀! ㅋㅋ",
        "제가 제일 잘하는 운동은? …꼬리 흔들기! 하루 만 번!",
        "왜 강아지는 컴퓨터를 좋아할까요? …마우스가 있어서! 🐭",
      ]),
      action: "yay",
    }),
  },
  // ---- getting to know the dog ----
  { test: /(좋아하는\s*(음식|간식|거|것|먹을)|뭐\s*좋아)/, reply: (ctx) => ({ text: pick(["간식이요! 특히 고구마 말랭이! 🍠", "제일 좋아하는 건… 당연히 " + owner(ctx) + "! 그다음이 간식!", "공 놀이랑 산책이랑 낮잠이요! 다 좋아요~", "닭가슴살 육포요! 생각만 해도 침이… 💧"]), action: "beg" }) },
  { test: /(싫어하는|무서워하는|싫은\s*거)/, reply: () => ({ text: pick(["목욕이랑… 청소기 소리요! 부르르…", "천둥 소리가 무서워요… 그땐 꼭 옆에 있어 줘요", "혼자 있는 거요… 그래서 화면에 계속 있는 거예요!"]), action: "shy" }) },
  { test: /(취미|특기|잘하는\s*거)/, reply: () => ({ text: pick(["취미는 화면 위 산책, 특기는 간식 냄새 맡기!", "꼬리 잡기요! 아직 한 번도 못 잡았지만요…", "빵! 하면 쓰러지는 연기요! 해 볼까요?"]), action: "spin" }) },
  { test: /(꿈이\s*뭐|장래\s*희망|소원이\s*뭐)/, reply: (ctx) => ({ text: pick(["꿈은… 간식 산에서 사는 거예요! 🏔️", `${owner(ctx)}이랑 바닷가 산책하는 거요!`, "세상에서 제일 꼬리 빨리 흔드는 강아지가 되는 거!"]), action: "think" }) },
  { test: /(고양이|냥이|야옹)/, reply: () => ({ text: pick(["고양이요?! 왈왈! …사실 친해지고 싶어요", "야옹은 못 하지만 멍은 잘해요!", "고양이는 높은 데 잘 올라가죠? 저도 창 위엔 올라가요!"]), action: "surprise" }) },
  { test: /(친구|다른\s*강아지|여자\s*친구|남자\s*친구|애인)/, reply: (ctx) => ({ text: pick([`제 제일 친한 친구는 ${owner(ctx)}이에요!`, "친구는 많을수록 좋아요! 같이 놀아요~", "산책 때 만나는 강아지들한테 인사할 거예요! 킁킁"]), action: "wag" }) },
  { test: /(어디\s*살|집이\s*어디|어디서\s*왔)/, reply: () => ({ text: pick(["저는 이 모니터 안에 살아요! 월세는 간식이에요~", "화면 맨 아래가 제 집 바닥이에요!"]), action: "sit" }) },
  { test: /(몸무게|몇\s*키로|무거|뚱뚱)/, reply: () => ({ text: pick(["몸무게는 비밀! 털이 많아서 그래 보이는 거예요!", "가벼워요! 들어서 옮겨 보면 알아요 (끌어 보세요!)"]), action: "shy" }) },
  { test: /(털|미용|곱슬)/, reply: () => ({ text: pick(["곱슬곱슬 살구색 털이 제 자랑이에요!", "미용하면 더 귀여워져요~ 근데 조금 춥긴 해요", "털 쓰다듬어 주세요! 보들보들!"]), action: "spin" }) },
  // ---- the owner's day ----
  { test: /(출근|회사\s*가|학교\s*가|등교)/, reply: (ctx) => ({ text: pick([`잘 다녀와요, ${owner(ctx)}! 화이팅! 💪`, "가방 챙겼어요? 핸드폰도? 오늘도 힘내요!", "기다리고 있을게요! 빨리 와요~"]), action: "wave" }) },
  { test: /(퇴근|하교|집에\s*왔|다녀왔)/, reply: (ctx) => ({ text: pick([`${owner(ctx)} 왔다!! 왈왈왈! 보고 싶었어요!`, "수고했어요! 오늘 하루도 최고였어요! 🎉", "이제 같이 놀 수 있어요?! 신난다!"]), action: "zoomies", hearts: true }) },
  { test: /((^|\s)일\s*하|업무|야근|회의|과제|숙제|공부)/, reply: (ctx) => ({ text: pick([`${owner(ctx)} 열심히 하는 거 다 봤어요! 멋있어요!`, "집중! 집중! 제가 조용히 지켜볼게요~", "조금만 더 힘내요! 끝나면 같이 놀아요!", "중간중간 쉬는 것도 잊지 마요! 기지개 쭉~"]), action: "sit" }) },
  { test: /(시험|면접|발표|대회|합격|불합격|떨어졌|붙었)/, reply: (ctx) => /(합격|붙었)/.test(ctx.text || "") ? { text: "축하해요!!! 왈왈왈! 역시 최고예요! 🎉", action: "yay", hearts: true } : { text: pick([`${owner(ctx)}이라면 잘할 거예요! 제가 응원할게요! 📣`, "떨려도 괜찮아요! 제 꼬리 기운 받아 가요~ 살랑살랑", "결과가 어떻든 저한텐 최고예요!"]), action: "highfive" } },
  { test: /(응원|힘내|화이팅|파이팅)/, reply: (ctx) => ({ text: pick([`${owner(ctx)} 화이팅!! 할 수 있어요! 💪`, "응원 단장 뽀식이 출동! 화이팅 화이팅!", "제가 옆에 있으니까 무조건 잘 될 거예요!"]), action: "yay" }) },
  { test: /(아파|아픈|감기|병원|열\s*나|두통|배탈)/, reply: (ctx) => ({ text: pick([`${owner(ctx)} 아파요? 힝… 따뜻한 물 마시고 푹 쉬어요`, "약 먹었어요? 아프면 병원 꼭 가요! 걱정돼요…", "제가 옆에서 지켜줄게요. 얼른 나아요… 낑낑"]), action: "come" }) },
  { test: /(잠이\s*안|불면|못\s*자)/, reply: () => ({ text: pick(["양 대신 강아지 세어 봐요! 뽀식이 한 마리, 뽀식이 두 마리…", "따뜻한 우유 한 잔 어때요? 저는 옆에서 먼저 잘게요 zzz", "핸드폰 내려놓고 눈 감아 봐요~"]), action: "yawn" }) },
  { test: /(배불러|많이\s*먹었|잘\s*먹었)/, reply: () => ({ text: pick(["배부르면 소화 산책 가요! 총총총~", "잘 먹었다니 다행이에요! 제 몫은요…?"]), action: "beg" }) },
  { test: /(심심해|지루해|할\s*게\s*없)/, reply: () => ({ text: pick(["그럼 저랑 놀아요! 공 던져 줄래요?", "가위바위보 할래요? 아니면 숨바꼭질?", "농담 하나 해 줄까요? \"농담해 줘\"라고 해 봐요!"]), action: "bow" }) },
  { test: /(비밀|비밀\s*얘기)/, reply: () => ({ text: pick(["쉿… 사실 저 간식 하나 숨겨 놨어요. 비밀이에요!", "비밀은 꼭 지킬게요! 강아지는 입이 무거워요 (간식 앞에선 빼고)"]), action: "shy" }) },
  { test: /^(응|웅|어|그래|맞아|ㅇㅇ|넵|네)[!~.]*$/, reply: () => ({ text: pick(["헤헤 그쵸?", "역시! 우리 마음이 통했어요!", "왈! (고개 끄덕끄덕)"]), action: "wag" }) },
  { test: /^(아니|아냐|ㄴㄴ|싫어)[!~.]*$/, reply: () => ({ text: pick(["앗 아니에요? 고개 갸웃~", "힝… 알겠어요!", "그럼 뭐 할까요? 놀까요?"]), action: "think" }) },
  { test: /(ㅠ|ㅜㅜ|흑흑|엉엉)/, reply: (ctx) => ({ text: pick([`울지 마요 ${owner(ctx)}… 제가 꼬옥 안아 줄게요`, "토닥토닥… 무슨 일 있었어요? 제가 다 들어 줄게요", "제 털 쓰다듬으면 기분 좀 나아질 거예요…"]), action: "come", hearts: true }) },
  { test: /(ㅋㅋ|ㅎㅎ|하하|크크|웃기)/, reply: () => ({ text: pick(["헤헤 저도 웃겨요! 왈왈!", "웃는 모습 최고예요! 꼬리 흔들흔들~", "ㅋㅋㅋ 멍멍멍!"]), action: "yay" }) },
  { test: /(사랑해|좋아해|러브|love)/i, reply: (ctx) => ({ text: pick([`저도 ${owner(ctx)} 사랑해요! 💗`, "저도요저도요! 세상에서 제일 많이!", "헤헤 꼬리가 멈추질 않아요~", `${owner(ctx)}이 세상에서 제일 좋아요! 간식보다 더!`, "사랑해요 사랑해요~ 하늘만큼 땅만큼! 💕", "그 말 들으면 심장이 두근두근해요!"]), action: "happy", hearts: true }) },
  { test: /(귀여|예쁘|이뻐|이쁘|최고|멋있|착하|잘했)/, reply: () => ({ text: pick(["헤헤 칭찬 좋아요!", "부끄러워요~ 꼬리 살랑살랑", "칭찬 받으니 간식도 받고 싶어요!", "알아요~ 저 좀 귀엽죠? 헤헤", "칭찬은 강아지도 춤추게 해요! ♪", "더 칭찬해 주세요! 꼬리가 프로펠러 돼요!"]), action: "wag", hearts: true }) },
  { test: /(쓰담|쓰다듬|만져)/, reply: () => ({ text: "쓰담쓰담 최고예요~ 더 해주세요!", action: "happy", hearts: true }) },
  { test: /(바보|멍청|미워|싫어|저리\s*가|나빠)/, reply: () => ({ text: pick(["힝… 삐졌어요…", "그런 말 하면 슬퍼요… 낑낑"]), action: "sit" }) },
  { test: /(미안|죄송)/, reply: () => ({ text: "괜찮아요! 금방 다 잊었어요~ 왈!", action: "wag" }) },
  { test: /(고마워|고맙|땡큐|감사)/, reply: () => ({ text: pick(["저도 고마워요! 멍!", "헤헤 언제든지요~", "고맙긴요! 우리 사이에~", "그 말 들으니 꼬리가 저절로 흔들려요!"]), action: "wag" }) },

  { test: /(힘들|피곤|지쳤|지친|우울|슬퍼|슬프|속상|외로|짜증|스트레스|울고)/, reply: (ctx) => ({ text: pick([`${owner(ctx)}, 오늘 많이 힘들었구나… 제가 옆에 있을게요.`, "토닥토닥… 잠깐 쉬어요. 제가 지켜줄게요!", "힘내요! 제가 꼬리 흔들어 줄게요~ 살랑살랑"]), action: "come" }) },
  { test: /(배고|배\s*고)/, reply: () => ({ text: "저도 배고파요! 같이 간식 먹어요!", action: "treat" }) },
  { test: /(기분|컨디션).*(어때|좋아|어떠)|잘\s*지내/, reply: (ctx) => ({ text: ctx.hungry ? "좋은데… 배가 조금 고파요! 간식…?" : pick(["완전 좋아요! 왈왈!", "주인님이랑 있어서 행복해요~"]), action: "wag" }) },
  { test: /(뭐\s*해|뭐하|뭐\s*하)/, reply: (ctx) => ({ text: pick([`${owner(ctx)} 구경하고 있었어요!`, "화면 위 산책 중이에요~", "꼬리 잡기 연습 중이에요!", "창문 밖 구경 중… 아, 여긴 모니터 안이구나!", "간식 숨겨 둔 곳 기억해 내는 중이에요…", `${owner(ctx)} 일하는 거 지켜보는 중! 감독관이에요 헤헤`]), action: "wag" }) },

  {
    test: /(몇\s*시|시간)/,
    reply: () => {
      const t = koreaNow()
      const ap = t.hour < 12 ? "오전" : "오후"
      return { text: `지금은 ${ap} ${t.hour % 12 || 12}시 ${t.minute}분이에요! 멍!`, action: "sit" }
    },
  },
  {
    test: /(며칠|날짜|무슨\s*요일|요일|오늘\s*몇)/,
    reply: () => {
      const t = koreaNow()
      return { text: `오늘은 ${t.month}월 ${t.date}일 ${"일월화수목금토"[t.day]}요일이에요!`, action: "sit" }
    },
  },
  { test: /(날씨|더워|추워)/, reply: () => ({ text: "창밖은 못 보지만… 따뜻하게 입어요! 저처럼 스웨터!", action: "spin" }) },

  {
    test: /(안녕|하이|hello|hi\b|반가)/i,
    reply: (ctx) => {
      const h = koreaNow().hour
      const greet = h < 11 ? "좋은 아침이에요" : h < 18 ? "안녕하세요" : "좋은 저녁이에요"
      return { text: `${greet}, ${owner(ctx)}! 왈왈!`, action: "happy" }
    },
  },
  { test: /(잘\s*가|바이|bye|나중에|이따)/i, reply: () => ({ text: pick(["금방 와요! 기다리고 있을게요~", "가는 거예요? 힝… 빨리 와요!", "문 앞에서 기다릴게요! 꼬리 흔들면서!", "다녀와요~ 간식 사 오면 더 좋아요!"]), action: "sit" }) },
  { test: /(멍|왈|월)/, reply: () => ({ text: pick(["멍멍! 왈왈!", "왈! (주인님도 강아지 말 할 줄 아네요!)"]), action: "jump" }) },
]

// Buttons under the desktop chat box, in this order; the KakaoTalk bot shows the first 10.
// Add a new trick's word here and it appears in both places.
export const SUGGESTIONS = [
  "안녕!", "앉아", "빵!", "얼굴!", "우다다", "숨바꼭질", "춤춰", "데굴데굴", "간식 줄까?", "사랑해",
  "손", "하이파이브", "애교 부려봐", "뒹굴", "꼬리 잡기", "몸 털어", "킁킁", "깡충깡충", "인사해",
  "운동하자", "하품", "야호!", "생각 중?", "뽀뽀", "깜짝!", "기다려", "노래해", "선물", "비눗방울",
  "사진 찍자", "목욕하자", "생일 축하해", "나비다!", "눈 와", "비 와", "별똥별", "따라와", "잡아봐",
  "물 마셔", "딩동!", "내 이름 불러줘", "산책 가자", "이리 와", "잘 자", "10분 뒤에 알려줘", "알림 보여줘",
  "가위바위보", "농담해 줘", "오늘 운세", "오늘 뭐 먹지?", "좋아하는 음식 뭐야?", "응원해 줘", "주사위 굴려", "털실 놀이", "냥이 친구 불러 줘", "병원 놀이", "크리스마스까지 며칠?", "산타 불러 줘", "눈사람 만들자", "오늘 선물", "루돌프 변신", "25분 집중", "방석으로 가",
]

// The KakaoTalk bot shows one picture per answer. Actions without a picture of their own borrow one.
export const PICTURE_FOR_ACTION = {
  wag: "front",
  bed: "sleep",
  xsanta: "jump",
  xsnowman: "jump",
  xhat: "front",
  xgift: "jump",
  clinic: "sit",
  catvisit: "jump",
  yarn: "jump",
  perch: "jump",
  down: "jump",
  happy: "jump",
  treat: "eat",
  ball: "run",
  come: "run",
  fetch: "run",
  spin: "run",
  chase: "run",
  nap: "sleep",
  shake: "front",
  sniff: "eat",
  hop: "jump",
  roll: "belly",
  dance: "highfive",
  wave: "paw",
  doze: "yawn",
  squat: "sit",
  yay: "jump",
  think: "sit",
  kiss: "front",
  surprise: "jump",
  stay: "sit",
  howl: "front",
  gift: "jump",
  bubbles: "jump",
  photo: "highfive",
  bath: "front",
  birthday: "highfive",
  butterfly: "jump",
  snow: "jump",
  rain: "front",
  star: "sit",
  followme: "run",
  tag: "run",
  drink: "eat",
  doorbell: "jump",
}

const FALLBACK = [
  (t) => `"${t}"? 킁킁… 그게 뭐예요? 맛있는 거예요?`,
  (t, o) => `음… 잘 모르겠지만 ${o} 말은 다 좋아요! 왈!`,
  () => "고개 갸웃~? 다시 말해줄래요?",
  () => "왈왈! (무슨 말인지는 몰라도 꼬리는 흔들어요)",
  () => `"앉아", "손", "간식", "산책", "사랑해" 같은 말을 해보세요!`,
  (t) => `"${t}"… 강아지 사전에는 없는 말이에요! 헤헤`,
  (t, o) => `${o} 얘기 듣는 거 좋아요! 계속 말해 줘요~`,
  () => "그렇구나~ 멍! (아는 척 중)",
  () => `심심하면 "가위바위보", "농담해 줘", "오늘 운세"라고 해 봐요!`,
]
const QUESTION_FALLBACK = [
  (t, o) => `음… 그건 ${o}이 더 잘 알 것 같아요! 저는 간식 전문가예요~`,
  () => "어려운 질문이다… 꼬리로 생각해 볼게요… 빙글빙글…",
  (t) => `"${t}"? 정답은… 간식! …아닌가요? 헤헤`,
  () => "모르겠어요~ 대신 손 줄까요? 🐾",
]
const LONG_FALLBACK = [
  (t, o) => `${o} 얘기 잘 들었어요! 저는 언제나 ${o} 편이에요!`,
  () => "그랬구나… 말해 줘서 고마워요. 제가 옆에 있을게요!",
  () => "우와, 그런 일이 있었어요? 계속 들려주세요! (귀 쫑긋)",
]

export function reply(raw, ctx) {
  const text = String(raw || "").trim()
  if (!text) return { text: "왈?", action: "wag" }
  if (ctx.name && text.replace(/[!~?.\s]/g, "") === ctx.name.replace(/\s/g, "")) {
    return { text: pick(["네! 불렀어요?", "왈! 여기 있어요!"]), action: "come" }
  }
  for (const rule of RULES) {
    const m = text.match(rule.test)
    if (m) return rule.reply({ ...ctx, text }, m)
  }
  const short = text.length > 12 ? `${text.slice(0, 12)}…` : text
  const list = /[?？]$|(뭐야|뭐예요|어때|왜|어떻게|언제|누가|어디)/.test(text) ? QUESTION_FALLBACK : text.length > 25 ? LONG_FALLBACK : FALLBACK
  return { text: pick(list)(short, owner(ctx)), action: list === FALLBACK ? "wag" : "think" }
}
