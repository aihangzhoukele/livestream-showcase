// Chinese ceramic catalogue triage. Rules inspect text, never image pixels.
// Priorities order a human review queue. They are not authenticity scores.
const guides = {
  明代青花: {
    source: {
      name: '故宫博物院 · 宣德青花牵牛花纹瓶',
      url: 'https://www.dpm.org.cn/collection/ceramic/227385.html',
    },
    checklist: [
      {
        title: '青料与运笔',
        detail: '记录青花线条粗细，再看同一器物的不同角度。',
      },
      {
        title: '年款与位置',
        detail: '将题名的年代与底款逐项分开记录。',
      },
      { title: '器形与圈足', detail: '确认尺寸单位一致后再比较轮廓。' },
    ],
  },
  龙泉窑: {
    source: {
      name: '故宫博物院 · 龙泉窑双鱼纹洗',
      url: 'https://ggzl.dpm.org.cn/pages/exhibit_works/details?id=6873',
    },
    checklist: [
      {
        title: '釉层与胎色',
        detail: '分清釉面色差和照片照明差异。',
      },
      {
        title: '足端与装烧',
        detail: '检查器底照片能否显示足部和支烧痕迹。',
      },
      {
        title: '刻花与贴塑',
        detail: '把雕刻、压印和贴塑等工艺分栏记录。',
      },
    ],
  },
  高古瓷: {
    source: {
      name: '故宫博物院 · 定窑白釉板沿单柄洗',
      url: 'https://www.dpm.org.cn/collection/ceramic/228082.html',
    },
    checklist: [
      { title: '窑口与器形', detail: '检查足部和口沿的装烧痕迹，注明观察角度。' },
      { title: '装烧痕迹', detail: '把磨损与后期补配分开记录。' },
      {
        title: '磨损与修补',
        detail: '分别记录足底、口沿和腹部的比例。',
      },
    ],
  },
  其他: {
    source: {
      name: '佳士得 · 中国陶瓷收藏指南',
      url: 'https://www.christies.com/en/stories/chinese-ceramics-collecting-guide-1a68a5e529f142839a36a600c4f11955',
    },
    checklist: [
      { title: '实物资料', detail: '先补齐正面、底面与带尺寸的照片。' },
      { title: '款识与断代', detail: '分开记录款识所写的年代和图录的断代。' },
      { title: '来源与品相', detail: '将描述与已有来源资料逐条核对。' },
    ],
  },
}

const levels = ['常规核验', '建议复核', '重点复核']
// Preserve the first non-negated excerpt for every distinct signal.
const rules = [
  [
    2,
    '仿制或做旧表述',
    /[現现]代仿|高仿|[后後]仿|新仿|仿品|仿[製制]品|[複复][製制]品|[赝贗]品|[伪偽]作|(?:人工|酸[蚀蝕])?(?:做|作)[舊旧]|\b(?:(?:modern|later|recent) cop(?:y|ies)|replicas?|reproductions?|forger(?:y|ies)|counterfeits?|fakes?|artificially aged|copie moderne)\b/gi,
    '核对这段话指向本件、配件还是比较品。若为仿制品，应按实际制作年代另找可比成交。',
  ],
  [
    2,
    '寄托款或后加款',
    /寄[託托]款|[後后]加(?:年)?款|[伪偽]款|仿款|\b(?:apocryphal|apocryphes?|spurious|copied (?:reign )?marks?|later (?:reign )?marks?)\b/gi,
    '年款可能早于器物，也可能后加。核对图录断代和底图，寄托款本身不足以认定作伪。',
  ],
  [
    2,
    '转印工艺待核',
    /[轉转]印|[貼贴]花[紙纸]|\b(?:transfer[ -]?print(?:ed|ing)|transferware|decalcomania)\b/gi,
    '若图录断为明代或更早，查清是否为后加装饰，并区分纸转印与传统模印、贴塑。',
  ],
  [
    1,
    '仿古风格',
    /仿(?:明|宋|元|宣德|永[乐樂]|成化|[龙龍]泉|汝[窑窯]|哥[窑窯])|(?:明代?|宋代?|元代?|[龙龍]泉)[風风]格|\b(?:in the style of|(?:ming|song|yuan|longquan|xuande|chenghua)(?: dynasty)?[ -]style)\b/gi,
    '风格名称可能只说明仿效对象。查阅拍卖行另列的断代和窑口。',
  ],
  [
    1,
    '断代或窑口待核',
    /或[更稍]?晚|年代待[考定]|年代不[详詳明]|疑[为為]|\b(?:(?:or|dynasty and) (?:possibly )?later|dynasty to \d{1,2}th century|(?:possibly|probably) (?:of the period|(?:the )?(?:ming|song|yuan|qing|longquan|\d{1,2}th century|\w{2,20} kiln))|attributed to)\b/gi,
    '请核实图录的年代范围、窑口依据和所指部件。成组拍品还需逐件确认断代。',
  ],
  [
    1,
    '后配或改制',
    /[后後]配|[后後]加彩|[后後]刻款|[截磨]口|\b(?:later|replaced|replacement|associated) (?:wood(?:en)? )?(?:lids?|covers?|mounts?|stoppers?)\b|\bground[- ]down (?:rim|neck)\b/gi,
    '核实哪部分为后配或改制，索取接合处和原始状态照片，分开评估主体与配件。',
  ],
  [
    1,
    '修复与补绘',
    /修[复復補补]|[補补][釉彩绘繪]|[鋦锔][釘钉]|\b(?:restored|restorations?|repaired|repairs?|reglued|re-?paint(?:ed|ing)|overpaint(?:ed|ing)?)\b/gi,
    '索取品相报告和修复范围图，必要时请专业人员检查补绘。修复会影响品相，不能据此推定年代。',
  ],
]

function excerpt(text, pattern) {
  for (const match of text.matchAll(pattern)) {
    const i = match.index
    const left = text.slice(Math.max(0, i - 65), i)
    const right = text.slice(i + match[0].length)
    if (
      /(?:[無无非未]|未[见見]|不是|排除)(?:[明顯显任何有人工旧舊代现現经經過过]{0,6})\s*$|\b(?:no|not|without|free of|neither)(?:,?\s+(?:a|an|any|evidence|of|signs?|visible|known|obvious|old|apparent|earlier|previous|cracks?|chips?|or|and|been|found|to|be)){0,8},?\s+$/i.test(
        left,
      )
    )
      continue
    if (
      /^reproductions?$/i.test(match[0]) &&
      /^(?:\s+of)?\s+(?:this|the|any) (?:image|photograph|photo|catalog)/i.test(right)
    )
      continue
    if (/^\s+(?:not (?:detected|seen|found)|(?:is |was )?absent)\b/i.test(right)) continue
    return (
      (i > 18 ? '…' : '') + left.slice(-18) + match[0] + right.slice(0, 20) + (right.length > 20 ? '…' : '')
    )
  }
}

function clean(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

// "Xuande six-character mark, Wanli" differs from "Xuande mark and of the period".
// Compare named reigns within one field only. A broad century can overlap a reign.
const reigns =
  'Hongwu|Yongle|Xuande|Chenghua|Hongzhi|Zhengde|Jiajing|Longqing|Wanli|Tianqi|Chongzhen|Shunzhi|Kangxi|Yongzheng|Qianlong|Jiaqing|Daoguang|Xianfeng|Tongzhi|Guangxu|Xuantong'
const reignsZh =
  '洪武|永[乐樂]|宣德|成化|弘治|正德|嘉靖|隆[庆慶]|[万萬][历曆]|天[启啟]|崇[祯禎]|[顺順]治|康熙|雍正|乾隆|嘉[庆慶]|道光|咸[丰豐]|同治|光[绪緒]|宣[统統]'
const namedMark = new RegExp(
  String.raw`\b(${reigns}) (?:(?:four|six)[ -]character )?(?:seal |reign )?mark(?:, | but )(?:of the )?(${reigns})\b`,
  'i',
)
const namedMarkZh = new RegExp(`(${reignsZh})(?:年[制製])?款[，、,\\s]+(?:[明清]\\s*)?(${reignsZh})`)
function normalizeReign(name) {
  return name
    .toLowerCase()
    .replace(/[樂慶萬曆啟禎順豐緒統]/g, (ch) => '乐庆万历启祯顺丰绪统'['樂慶萬曆啟禎順豐緒統'.indexOf(ch)])
}
function markSignal(fields) {
  for (const field of fields) {
    const pair = field.match(namedMark) || field.match(namedMarkZh)
    if (pair && normalizeReign(pair[1]) !== normalizeReign(pair[2])) {
      return [
        2,
        '款识与断代不同',
        pair[0],
        '图录将款识与制作年代分列。请确认两者是否指同一件器物，按实际断代选择可比成交。',
      ]
    }
    const date = field.match(
      /\b\w+ (?:(?:four|six)[ -]character )?(?:seal )?mark(?:, | but )(?:late |early |mid[- ])?\d{1,2}th(?:\s*\/\s*(?:early |late )?\d{1,2}th)? century\b/i,
    )
    if (date)
      return [
        1,
        '年款与年代分列',
        date[0],
        '核对所署年款是否落在图录给出的年代范围内，另查拍卖行是否认定本朝款。',
      ]
  }
}

export function screen(lot = {}) {
  const fields = [lot.title, lot.titleEn, lot.originalTitle, lot.period, lot.description, lot.condition]
    .map(clean)
    .filter(Boolean)
  const text = [...new Set(fields)].join(' · ')
  let priority = 0
  const signals = []
  function add(rank, title, evidence, reason) {
    signals.push({ title, evidence, reason })
    priority = Math.max(priority, rank)
  }

  const mark = markSignal(fields)
  if (mark) add(...mark)
  for (const [rank, title, pattern, reason] of rules) {
    const evidence = excerpt(text, pattern)
    if (evidence) add(rank, title, evidence, reason)
  }
  const provenance = clean(lot.provenance)
  const unknown = text.match(/[来來]源[：:]?\s*不[详詳明]|\b(?:provenance:? unknown|unknown provenance)\b/i)
  if (/^(?:未知|不[详詳明]|待[补補]|未提供|无|無|n\/?a|unknown|[-—])$/i.test(provenance) || unknown) {
    add(1, '来源待核', unknown?.[0] || provenance, '请索取早期发票、旧藏标签与历次拍卖记录，核对尺寸和照片。')
  } else if (
    !provenance &&
    !/旧藏|舊藏|收藏|[来來]源[：:]|\b(?:provenance|collection of|private collection|acquired (?:in|from|by))\b/i.test(
      text,
    )
  ) {
    add(
      0,
      '来源待补',
      '当前记录未列递藏资料',
      '请查阅原始图录，核对旧藏、发票和历史编号。当前摘录可能省略这些信息。',
    )
  }
  if (!clean(lot.image)) add(1, '缺少图片', '当前记录无主图', '索取正面、底部与口沿原图，核对实物和图录。')
  if (!text) add(1, '缺少描述', '未提供图录文字', '补充题名、断代和品相描述后再筛查。')

  const guide = Object.hasOwn(guides, lot.category) ? guides[lot.category] : guides.其他
  return { level: levels[priority], signals, ...guide }
}
