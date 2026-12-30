// Three orthographic sketches share metre-like scene coordinates. This is a
// layout aid, not a dimensional survey. X increases east and Y increases north.
const violet = '#bfb0ff', mint = '#7ee4d9', peach = '#ffbf87'
const objects = {
  cabin: [/木屋|小屋|民宿|房子|房屋|小楼|建筑/, '木屋', 4.3, 2.9, 4.6, violet],
  tent: [/帐篷|天幕/, '帐篷', 3.8, 2.8, 2.7, violet],
  pine: [/松树|杉树|大树|树木|树林|森林|树/, '松树', 2.5, 2.3, 5.1, mint],
  fire: [/篝火|营火|火堆|火塘/, '篝火', 1.9, 1.6, 1.45, peach],
  lake: [/湖泊|池塘|湖面|水池|小溪|河流|湖|海面/, '水面', 3.1, 1.6, 0.42, mint],
  rock: [/岩石|巨石|山石|石块/, '岩石', 2.4, 1.8, 1.65, violet],
  bed: [/床铺|双人床|单人床|大床|床/, '床', 3.7, 2.6, 1.9, violet],
  sofa: [/沙发|长椅|座椅|椅子/, '沙发', 3.6, 1.6, 1.7, violet],
  desk: [/书桌|木桌|餐桌|茶几|圆桌|办公桌|工作台|桌子|桌/, '木桌', 2.7, 1.35, 1.35, mint],
  bar: [/吧台|柜台|料理台|灶台|收银台|操作台/, '吧台', 4.1, 1.6, 1.9, violet],
  shelf: [/书架|橱柜|货架|衣柜|书柜|柜子|架子/, '书架', 2.3, 1, 3.7, violet],
  plant: [/盆栽|绿植|花盆|盆景/, '绿植', 1.55, 1.4, 2.9, mint],
  lamp: [/落地灯|路灯|台灯|灯具/, '落地灯', 1.4, 1.3, 3.2, peach],
} as const

type Kind = keyof typeof objects
type Point = [number,number]
const indoor = /室内|屋内|房间|店内|室里|客厅|卧室|书房|餐厅|厨房|咖啡|茶馆|奶茶|酒吧|书店|办公室|教室|便利店|商店|公寓|沙发|书架|床|吧台|木桌|书桌|餐桌/

function arrangement(brief:string) {
  const inside = indoor.test(brief)
  const defaults:Kind[] = inside ? (/厨房|餐厅|咖啡|酒吧|茶馆|店/.test(brief) ? ['bar','desk','plant'] : /卧室/.test(brief) ? ['bed','lamp','shelf'] : ['sofa','plant','desk'])
    : /露营|帐篷/.test(brief) ? ['tent','pine','fire'] : /木屋|营地|小屋/.test(brief) || !brief ? ['cabin','pine','fire'] : ['rock','pine','lake']
  const keys = (Object.keys(objects) as Kind[]).filter(k=>!(inside&&k==='cabin')&&objects[k][0].test(brief))
  const parts = brief.split(/[，,。；;！、\n]/)
  const entries = [...new Set([...keys,...defaults])].slice(0,3).map((key,i) => {
    const [pattern,name,w,d,h,color] = objects[key]
    const match = brief.match(pattern)?.[0]
    const label = match && match.length>1 ? match : name
    const clause = parts.find(s=>pattern.test(s) && /[东西南北左右前后]|中间|中央|正中/.test(s)) ?? ''
    const xRank = /东|右/.test(clause) ? 3 : /西|左/.test(clause) ? -3 : /中间|中央|正中/.test(clause) ? 0 : [0,1,-1][i]
    const yRank = /北|后/.test(clause) ? 3 : /南|前/.test(clause) ? -3 : [1,0,-1][i]
    return {key,w,d,h,color,label,xRank,yRank,x:0,y:0}
  })
  // Reserve space for wide objects and keep the three silhouettes distinct in either elevation.
  for (const axis of ['x','y'] as const) {
    const extent = axis==='x'? 'w':'d', rank = axis==='x'? 'xRank':'yRank', span = axis==='x'? 12:8.3
    const gap = (span-entries.reduce((sum,item)=>sum+item[extent],0))/2.8
    let edge = -span/2 + gap*0.4
    for (const item of [...entries].sort((a,b)=>a[rank]-b[rank])) {
      item[axis] = edge + item[extent]/2
      edge += item[extent] + gap
    }
  }
  return {inside, entries}
}

export function drawScene(canvas:HTMLCanvasElement, brief:string, view:0|1|2):void {
  canvas.width=960
  canvas.height=600
  const ctx=canvas.getContext('2d')
  if (!ctx) return
  const c=ctx, plan=view===2, side=view===1
  const {entries,inside}=arrangement(brief)
  const floor=445, scale=plan?48:side?79:65
  const up=inside && entries.every(o=>o.h<4) ? 84 : 71
  c.lineJoin='round'
  c.lineCap='round'
  function path(points:Point[], color:string, fill='', weight=2.8, close=!!fill) {
    c.beginPath()
    for (const [x,y] of points) c.lineTo(x,y)
    if(close) c.closePath()
    if(fill) { c.fillStyle=fill; c.fill() }
    c.lineWidth=weight
    c.strokeStyle=color
    c.stroke()
  }
  function rect(x:number,y:number,w:number,h:number,color:string,fill='',weight=2.8) {
    path([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],color,fill,weight,true)
  }
  function oval(x:number,y:number,w:number,h:number,color:string,fill='',weight=2.8) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,2*Math.PI)
    if(fill) { c.fillStyle=fill; c.fill() }
    c.lineWidth=weight; c.strokeStyle=color; c.stroke()
  }
  function text(t:string,x:number,y:number,color:string,size:number) {
    c.font='500 '+size+'px "PingFang SC", "Microsoft YaHei", sans-serif'
    c.textAlign='center'; c.textBaseline='middle'; c.fillStyle=color
    c.fillText(t,x,y)
  }
  const bg=c.createRadialGradient(475,284,30,475,284,530)
  bg.addColorStop(0,'#1c2340'); bg.addColorStop(1,'#0d1022')
  c.fillStyle=bg; c.fillRect(0,0,960,600)
  for (let x=0;x<=960;x+=24) path([[x,0],[x,600]],x%120?'#adbcff0c':'#adbcff18','',1)
  for (let y=12;y<=600;y+=24) path([[0,y],[960,y]],(y-12)%120?'#adbcff0c':'#adbcff18','',1)
  for(const x of [30,930]) for(const y of [30,570]) {
    path([[x+(x<480?21:-21),y],[x,y],[x,y+(y<300?21:-21)]],'#a4b6f287','',2)
  }
  if(plan) {
    path([[857,51],[841,106],[857,96],[873,106]],mint,mint+'30')
    path([[857,51],[857,96]],mint)
    text('北',857,135,mint,24)
  } else {
    text(side?'南':'西',80,inside?43:72,'#94a6cb',24)
    text(side?'北':'东',880,inside?43:72,'#94a6cb',24)
  }
  if(inside) {
    const w=plan?650:side?744:824, h=plan?432:372, top=plan?40:floor-h
    rect(480-w/2,top,w,h,'#a48bff9e','#9581ff07',4)
    rect(490-w/2,top+10,w-20,h-20,'#a48bff66','',2)
    if(!plan) for(let i=-2;i<=2;i++) {
      const x=480+i*(w-80)/5
      rect(x-w/12,top+38,w/6,193,'#9cadf84d','#adc2ff07',2)
      path([[x,top+38],[x,top+231]],'#9cadf849','',2)
      path([[x-w/12,top+110],[x+w/12,top+110]],'#9cadf849','',2)
    }
  } else if(plan) {
    c.setLineDash([10,10])
    rect(157,40,646,432,'#96b3da7a','',2)
    c.setLineDash([])
  } else {
    if(/山|森林|露营|营地|木屋/.test(brief)||!brief) {
      path([[46,323],[136,176],[175,214],[261,91],[368,204],[426,160],[545,275],[662,121],[733,199],[781,148],[914,310]],'#92afe14a','#7f98c509',2)
      path([[209,166],[244,151],[262,173],[277,145],[322,156]],'#92afe143','#91b9fa15',2)
    }
    path([[49,floor],[911,floor]],'#9cacdc96','',3)
    for(let x=56;x<904;x+=16) path([[x,floor+3],[x-9,floor+12]],'#8593bd66','',1.6)
  }

  for(const obj of entries) {
    const {key,color,label}=obj
    const x=480+(side?obj.y:obj.x)*scale, y=plan?256-obj.y*scale:floor
    const w=(side?obj.d:obj.w)*scale, h=plan?obj.d*scale:obj.h*up
    const translucent=color+'27', glass=color+'12', fine=color+'9c'
    // Draw symbols in unit boxes with Y increasing downwards.
    const p=(u:number,v:number):Point=>[x+(u-0.5)*w,y+(v-(plan?0.5:1))*h]
    const line=(points:Point[],fill='',stroke:string=color,weight=3)=>path(points.map(([u,v])=>p(u,v)),stroke,fill,weight)
    const box=(u:number,v:number,a:number,b:number,fill=translucent,stroke:string=color,weight=3)=>rect(...p(u,v),w*a,h*b,stroke,fill,weight)
    const ring=(u:number,v:number,a:number,b:number,fill=translucent,stroke:string=color)=>oval(...p(u,v),a*w,b*h,stroke,fill)
    if(key==='cabin' || key==='tent') {
      if(plan) {
        box(0,0,1,1,glass)
        if(key==='tent') {
          line([[0,0],[0.5,0.35],[1,0],[1,1],[0.5,0.65],[0,1]],translucent)
          line([[0.5,0.35],[0.5,0.65]])
        } else {
          box(0.035,0.05,0.93,0.9,'',fine,2)
          box(0.37,0.95,0.26,0.05,'#1c2340','#1c2340')
          line([[0.37,1],[0.37,0.63],[0.47,0.66],[0.56,0.73],[0.61,0.85],[0.63,1]],'',fine,2)
          for(const u of [0.08,0.71]) box(u,0.95,0.21,0.05,translucent)
          box(0.12,0.17,0.76,0.32,glass,fine,2)
          box(0.33,0.24,0.34,0.2,glass,fine,2)
        }
      } else if(key==='tent') {
        if(side) {
          box(0,0,1,1)
          line([[0.07,1],[0.5,0],[0.93,1]],glass)
        } else {
          line([[0,1],[0.5,0],[1,1]],translucent)
          line([[0.27,1],[0.5,0.28],[0.73,1]],'#141931')
          line([[0.5,0.28],[0.5,1]],'',fine,2)
        }
      } else {
        box(side?0.61:0.19,0.06,0.105,0.29,translucent)
        box(0.05,0.4,0.9,0.6,glass)
        for(let i=1;i<11;i++) line([[0.05,0.4+i*0.05],[0.95,0.4+i*0.05]],'',color+'40',1.8)
        if(side) {
          box(0,0,1,0.4,'#473e73')
          for(let i=1;i<9;i++) line([[i/9,0],[i/9,0.4]],'',fine,1.6)
        } else {
          line([[0,0.4],[0.5,0],[1,0.4]],'#433966')
          line([[0.06,0.4],[0.5,0.06],[0.94,0.4]],glass,fine,2)
          ring(0.5,0.25,0.066,0.055)
          box(0.39,0.52,0.22,0.48,'#312a52')
          box(0.43,0.57,0.14,0.16)
          ring(0.56,0.82,0.009,0.009,color)
        }
        for(const u of (side?[0.14,0.59]:[0.11,0.66])) {
          box(u,0.55,0.23,0.21,'#514676')
          line([[u+0.115,0.55],[u+0.115,0.76]],'',color,2)
          line([[u,0.655],[u+0.23,0.655]],'',color,2)
        }
      }
    } else if(key==='pine' || key==='plant') {
      if(plan) {
        for(const size of [0.5,0.35,0.2]) line(Array.from({length:24},(_,i)=>{
          const r=i%2?size*0.7:size, a=i*Math.PI/12+size
          return [0.5+Math.cos(a)*r,0.5+Math.sin(a)*r]
        }),glass)
        ring(0.5,0.5,0.04,0.04,color)
      } else if(key==='pine') {
        box(0.45,0.75,0.1,0.25)
        for(const n of [2,1,0]) {
          const b=0.39+n*0.225, r=0.3+n*0.1
          line([[0.5,b-0.39],[0.5-r,b],[0.5-r*0.53,b-0.035],[0.5,b+0.018],[0.5+r*0.53,b-0.035],[0.5+r,b]],'#214b55')
        }
        line([[0.5,0.18],[0.5,0.86]],'',fine,2)
      } else {
        line([[0.2,0.7],[0.8,0.7],[0.7,1],[0.3,1]],translucent)
        for(const [u,v] of [[0,0.14],[0.53,0],[0.99,0.2],[0.03,0.46],[0.96,0.43]])
          line([[0.5,0.7],[u*0.75+0.02,v+0.13],[u,v],[u*0.75+0.24,v+0.12]],translucent)
      }
    } else if(key==='fire') {
      const cy=plan?0.5:0.86
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5
        ring(0.5+Math.cos(a)*0.43,cy+Math.sin(a)*(plan?0.4:0.065),0.09,0.08,'#493644')
      }
      if(plan) {
        line([[0.3,0.28],[0.7,0.72]],'',color,6)
        line([[0.7,0.28],[0.3,0.72]],'',color,6)
      } else {
        line([[0.5,0.84],[0.23,0.68],[0.2,0.4],[0.34,0.48],[0.49,0],[0.67,0.47],[0.8,0.27],[0.8,0.65]],'#674238')
        line([[0.37,0.74],[0.53,0.44],[0.66,0.74],[0.5,0.84]],translucent)
      }
    } else if(key==='rock') {
      line([[0,0.91],[0.07,0.42],[0.36,0.02],[0.75,0.17],[1,0.65],[0.84,1]],translucent)
      line([[0.07,0.42],[0.55,0.55],[0.75,0.17],[0.55,0.55],[0.84,1]],glass,fine)
    } else if(key==='lake') {
      for(const r of [0.5,0.36,0.19]) ring(0.5,0.5,r,r,glass)
    } else if(key==='lamp') {
      if(plan) {ring(0.5,0.5,0.5,0.5); ring(0.5,0.5,0.25,0.25)}
      else {
        line([[0.12,1],[0.88,1]],'',color,5)
        line([[0.5,0.25],[0.5,1]],'',color,4)
        line([[0.19,0],[0.81,0],[1,0.3],[0,0.3]],translucent)
      }
    } else if(key==='sofa'||key==='bed') {
      if(plan) {
        box(0,0,1,1,glass); box(0.07,0.1,0.86,0.28)
        line([[0.5,0.1],[0.5,0.38]])
        if(key==='sofa') for(const u of [0,0.9]) box(u,0.38,0.1,0.62)
      } else {
        box(side?0.75:0,0,side?0.25:1,0.9,glass)
        box(0,0.55,1,0.35)
        if(key==='sofa') for(const u of [0,0.88]) box(u,0.3,0.12,0.6)
        for(const u of [0.07,0.85]) box(u,0.9,0.08,0.1)
      }
    } else if(key==='desk' && label==='圆桌') {
      if(plan) ring(0.5,0.5,0.38,0.5)
      else {
        box(0.45,0.12,0.1,0.88)
        box(0.27,0.93,0.46,0.07)
        box(0,0,1,0.13)
      }
    } else {
      box(0,0,1,plan||key==='shelf'?1:0.16)
      if(plan) {
        if(key==='shelf') for(let i=1;i<4;i++) line([[i/4,0],[i/4,1]],'',fine,2)
        if(key==='desk') {
          box(0.14,0.2,0.3,0.55,glass,fine,2)
          ring(0.8,0.33,0.07,0.14,glass)
        }
        if(key==='bar') {
          box(0.06,0.15,0.3,0.59,glass,fine,2)
          for(const i of [0.7,0.85]) ring(i,0.5,0.06,0.15,glass)
        }
      } else {
        if(key==='desk') for(const u of [0.06,0.87]) box(u,0.16,0.07,0.84)
        if(key==='bar') {
          box(0.05,0.16,0.9,0.84,glass)
          if(!side) for(let i=1;i<6;i++) line([[0.05+i*0.15,0.16],[0.05+i*0.15,1]],'',fine,1.8)
        }
        if(key==='shelf') for(let i=1;i<5;i++) {
          line([[0,i*0.2],[1,i*0.2]])
          if(!side) for(let j=0;j<=i;j++) box(0.08+j*0.105,i*0.2-0.15+(j%2)*0.03,0.09,0.15-(j%2)*0.03,glass,fine,1.6)
        }
      }
    }
    const anchor=plan?y+h/2+6:floor+13
    path([[x,anchor],[x,501]],fine,'',2)
    oval(x,anchor,4,4,color,color)
    text(label,x,531,color,30)
  }
}
