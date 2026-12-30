// Offline lyrics are built from original, paired verses and refrains. Keep the
// two halves of each little story together, even in short soundtrack cues.
const stories = {
  都市夜景: {
    takes: [
      [
        '栏杆上结了一层薄霜/一串尾灯流向远方/我在最高的台阶停下/让风替我松一松肩膀',
        '亮一盏吧，再亮一盏/过了这座桥，家就不远/今晚我也想做一扇窗/等另一个晚归的人看见',
      ],
      [
        '谁在对面楼里练琴/弹错的地方又来了一遍/我靠着天桥的栏杆/听完这场免费的演出',
        '慢一点也好，再来一遍/没唱准的音留给明天/我踩着楼上漏下的拍子/走到街灯换班的时间',
      ],
      [
        '我摘下耳机，风就来了/从两栋高楼之间穿过/人群散了才听得见/脚下的车流也有潮落',
        '我吸一口夜，呼一口光/桥那边飘来烤栗子的香/原来一个人的回家路/也有这么热闹的地方',
      ],
    ],
    turns: ['夜班车空着靠窗的座位/等一个刚好赶上的人', '一城灯火浮波上/半落长街半入江'],
    theme: ['我朝桥下轻声念「@」/回音跟了我一路', '在起雾的车窗写下「@」/一笔一画都透着光'],
  },
  奇幻冒险: {
    takes: [
      [
        '舷窗外，云海翻了个面/一座岛亮在船帆前/指针忽然转了三圈/停在地图空白的那边',
        '再向上，穿过这一片白/把没画完的海岸画出来/等第一只飞鸟落上桅杆/我们就给这座岛取名',
      ],
      [
        '船舱里滚动着一颗星/沿着木板敲出三声轻响/我推开门，雾里有座城/万家灯火悬在天上',
        '敲三下，听谁来应/隔着云也听得清/一座城用一千扇窗/眨着眼睛说欢迎',
      ],
      [
        '云层裂开一道金色的缝/风把我的帽子吹上半空/一头长着翅膀的鲸/驮着小岛游进晨曦中',
        '借我一程吧，远游的鲸/让我听听云上的风铃/我把最后一枚铜币/投进天边那口蓝色的井',
      ],
    ],
    turns: ['船长说他也曾害怕/说完笑着把舵交给我', '长风一夜吹帆满/晨星落在掌纹间'],
    theme: ['船舷刻着「@」/是出发那天留下的字', '我在航海日志写下「@」/墨还未干，风又吹起'],
  },
  温馨日常: {
    takes: [
      [
        '面包在案板上咔嚓一响/窗台的猫也抬头张望/你说两半一样大/却把厚的推到我身旁',
        '分我一半，留你一半/连桌上的阳光也平分完/只有这点小小的偏心/一早就被我看穿',
      ],
      [
        '厨房窄得只够转个身/你往左，我也往左/一勺果酱晃了两晃/在白衬衫上开出一朵',
        '别急着擦，先笑一会儿/今天的花开在你胸口/等面包凉到刚好入口/我来洗碗，你去遛狗',
      ],
      [
        '闹钟响了整整三遍/烤箱倒比我们准点/你顶着一头乱发/认真挑出最脆的那片',
        '再坐五分钟，好不好/等黄油化进面包的角/窗外的车都赶着出发/这张小桌还停在清早',
      ],
    ],
    turns: ['杯沿碰了一下/就当为今天干杯', '半窗晴色分茶碗/一缕炊烟绕桂枝'],
    theme: ['冰箱上贴着「@」/一颗小磁铁把它抱紧', '你在便签上写下「@」/我在旁边添了个笑脸'],
  },
  紧张追逐: {
    takes: [
      [
        '雨点砸弯了霓虹/身后的脚步咬得太紧/巷尾的绿灯开始倒数/三秒，够不够我赌',
        '三，二，一，冲过线/把那道影子甩在雨里面/末班车门合上之前/我要抢回这一秒钟',
      ],
      [
        '鞋底打滑，肩膀撞上墙/拐角的水洼碎成两行/铁轨深处传来低响/最后一班车就要进站',
        '别回头，认准那道光/穿过闸机，冲下长廊/等玻璃门隔开两张脸/再让心跳追上胸膛',
      ],
      [
        '左转是墙，右转是人潮/雨衣下藏着急促的心跳/谁在背后叫我的名字/刚好被列车的轰鸣盖掉',
        '跑，趁整座城还没醒/跑，抓住关门前的铃/穿过一节又一节车厢/直到窗里只剩自己的倒影',
      ],
    ],
    turns: ['口袋里只剩一张车票/被手心捏出一道闪电', '一身冷雨穿长巷/百步回声紧似弦'],
    theme: ['耳机里传来「@」/信号断在下个路口', '屏幕上闪过「@」/我攥紧手机，继续跑'],
  },
  浪漫邂逅: {
    takes: [
      [
        '旧书摊挨着退潮的海/落日给书脊镀了一层彩/我们同时伸出的手/又客气地同时收回来',
        '这一页，你先读吧/下一页，换我念给你听/一本书正好两个人拿/一条路刚好走到星星亮',
      ],
      [
        '海风替谁翻开旧书/一张车票飘到我脚边/你弯下腰念出站名/竟是我住了十年的小县城',
        '原来你也认得那条街/认得巷口卖花的奶奶/我们站在离家最远的海边/把同一条小路走了一遍',
      ],
      [
        '摊主正忙着收起遮阳伞/你我都舍不得最后一本/你说不如猜个正反/硬币却滚进了沙滩',
        '让它躺在沙子里吧/输赢就留到明天/借我一个还书的理由/好在这里和你再见一面',
      ],
    ],
    turns: ['夕阳退到海面以下/我们才想起问对方的名字', '斜阳一寸书间落/海上双帆渐渐齐'],
    theme: ['扉页上写着「@」/你读前半，我接后半', '书签背面印着「@」/你用指尖点了两下'],
  },
  离别回忆: {
    takes: [
      [
        '长亭檐下雨成行/你把空杯扣在石桌上/船家催过第三遍/我还在问，衣裳够不够暖',
        '这一江水慢些流/容我多送一程舟/等到白帆小如豆/我再撑伞往回走',
      ],
      [
        '柳梢拂水，小舟离岸/旧友隔着雨幕挥扇/扇上那枝梅是我画的/少了一瓣，你笑了好多年',
        '留一瓣，留一瓣/留到重逢再画完/若问归期是哪一日/看那枝梅何时开满',
      ],
      [
        '你从亭边折一枝青柳/说带去北地试着栽种/摇橹声渐渐听不见/江面还留着一线波纹',
        '若有新芽上枝头/捎封短笺到渡口/不必多说千山万水/画一片叶，报我无忧',
      ],
    ],
    turns: ['回程路过那家小店/差一点又要了两碗面', '两行雁字横江去/一把青伞立渡头'],
    theme: ['临行赠我「@」/墨香犹在，故人已远', '旧笺展到「@」/一滴檐雨落在纸上'],
  },
}

const recent = new Map()
const images =
  /故乡|家乡|回家|亲情|团圆|妈妈|父亲|童年|朋友|友情|青春|毕业|相遇|告别|重逢|想念|思念|遗憾|勇气|自由|成长|孤独|希望|梦想|约定|牵挂|初恋|暗恋|爱情|夏天|冬天|春天|秋天|雨夜|细雨|月光|星空|黄昏|落日|朝阳|晚霞|大海|海边|海风|雪花|初雪|灯火|路灯|天桥|长亭|旧书|渡口|远方|列车|火车|地铁|车站|时光|记忆|末班车|未来的信|归途|花开|蒲公英|萤火虫|风筝|信笺|街角|屋檐|山谷|森林|黎明|清晨|城市|小巷|灯塔|云海|飞船|浮岛|冒险|星河/g

const turns = new Map([
  ['错过的末班车', '错过的末班车带走了钟点/把整条长街留给了我'],
  ['写给未来的信', '写给未来的信没有封口/等十年后的我把下半页写完'],
  ['孤独', '孤独在我身边坐下/我把耳机分给它一半'],
  ['孤独与希望', '我把孤独与希望分装两袋/一边是夜色，一边是清晨'],
  ['思念', '思念有个不改的习惯/每逢好景，总想说给你听'],
  ['重逢', '我排练了许多次重逢/开口却只问，吃过饭没有'],
  ['勇气', '原来勇气也会发抖/却肯先一步伸出手'],
  ['成长', '成长是那双大了两码的鞋/某天忽然不再磨脚跟'],
  ['青春', '青春像口袋里的零钱/叮当作响，一路花到今天'],
  ['约定', '我们当年拉钩的约定/还系在最小的手指上'],
  ['希望', '我给希望留了一扇小门/它总在最迟的时候敲门'],
  ['故乡', '一句带着乡音的问候/就把故乡搬到我身边'],
])

function motif(song) {
  const theme = String(song.theme || '')
    .trim()
    .slice(0, 1000)
  const title = String(song.title || '').trim()
  const safe = (s) => s.replace(/[^\p{L}\p{N} ]/gu, '').trim()
  const brief = (s) =>
    s &&
    Array.from(s).length <= 9 &&
    !/帮我|生成|歌词|风格|旋律|节奏|描述|音乐|一首|写一|主题|一点|千万|不要|可以|希望有|希望能|文案|副歌|主歌|演唱|曲风|BPM/i.test(
      s,
    )
  // Use a complete short phrase or a recognizable image, never an arbitrary
  // character slice from a longer instruction or a piece of stage direction.
  const quoted = theme.match(/[「“《"]([^」”》"]{1,12})[」”》"]/u)?.[1]
  if (quoted && safe(quoted)) return safe(quoted)
  if (theme) {
    const phrases = theme.split(/[，。！？、；：,;:!?\n]/).map((s) =>
      safe(s)
        .replace(/^(?:请|帮我|写一首|关于|以(?=.+为主题)|主题是|关键词是)+/, '')
        .replace(/(?:为主题|的歌词|的歌|的故事)$/, ''),
    )
    if (brief(phrases[0])) return phrases[0]
    const found = theme.match(images)
    if (found) return found.at(-1)
    const phrase = phrases.find(brief)
    if (phrase) return phrase
  }
  if (brief(title) && !/^(未命名|新作品|新项目|星夜回响)/.test(title)) return safe(title)
  if (theme) return String(song.prompt || '').match(images)?.[0] || ''
  return ''
}

const lines = (pair) => pair.split('/')
const section = (name, text) => '[' + name + ']\n' + text.join('\n')

export function draftLyrics(song = {}) {
  const scene = Object.hasOwn(stories, song.scene) ? song.scene : '都市夜景'
  const story = stories[scene]
  const previous = recent.get(scene)
  // Start with a take matching the register, and vary the narrative on retries.
  const initial = { 古风: 1, 摇滚: 2, 流行: 0, 'Lo-Fi': 0, 电影感: 0, 氛围电子: 1 }
  const start = Object.hasOwn(initial, song.style) ? initial[song.style] : 0
  const step = previous?.step ?? (Math.random() < 0.5 ? 1 : 2)
  const take = previous == null ? start : (previous.take + step) % story.takes.length
  recent.set(scene, { step, take })
  const [verse, chorus] = story.takes[take].map(lines)
  const word = motif(song)
  const turn = word
    ? lines(turns.get(word) || story.theme[take % 2].replace('@', word))
    : lines(story.turns[song.style === '古风' ? 1 : 0])
  const bars = ((Number(song.duration) || 60) * (Number(song.bpm) || 90)) / 240
  const sections = []
  const short = bars < 9
  sections.push(section('主歌', short ? verse.slice(0, 2) : verse))
  if (word && bars < 18) sections.push(section('预副歌', turn))
  sections.push(section('副歌', short ? chorus.slice(0, 2) : chorus))
  if (bars >= 18) {
    sections.push(section('桥段', turn))
    sections.push(section(bars >= 28 ? '副歌' : '尾声', bars >= 28 ? chorus : chorus.slice(0, 2)))
  }
  return sections.join('\n\n')
}
