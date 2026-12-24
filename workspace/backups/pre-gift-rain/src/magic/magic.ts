import type {HandFrame} from '../input/mediapipeHands'
import {classify,type Spell} from '../input/gestureMapper'
import {getState,setMode} from '../state'
import {createEffects} from './effects'
import './magic.css'

const spells:Record<Spell,[string,string,string,number]>={
  fire:['✺','烟花盛典','双拳 · 或单拳下挥',8.55],
  meteor:['☄','流星许愿','双手捏合 · 或单手上抛',7.65],
  heart:['♡','爱意星河','双手比心',8],
  santa:['❄','圣诞奇遇','双手比 V · 或单手挥三次',Infinity],
  wish:['✧','圣诞祈愿','合十 · 掌间可留缝',Infinity],
  snap:['✌','定格此刻','单手比 V 保持 0.8 秒',5.9]
}
const wishes=[
 ['星光引路','愿你奔赴的每一段山海','都有人为你留一盏灯','#245d80'],
 ['小鹿来信','愿你喜欢的人','也在悄悄计划和你相见','#933954'],
 ['金铃满袋','愿你新的一年','钱包鼓鼓，烦恼少少','#955329'],
 ['好梦常青','愿你每晚安睡，每天醒来','都有一件值得期待的小事','#126159'],
 ['雪夜奇迹','你以为的偶然','是好运蓄谋已久的安排','#644591'],
 ['心愿开花','这一年悄悄种下的努力','会在春天一起开花','#983f66']
]
let last=-1
function drawCard(c:HTMLCanvasElement){
  let i=Math.floor(Math.random()*wishes.length)
  if(i===last) i=(i+1)%wishes.length
  last=i
  const [title,line1,line2,color]=wishes[i]
  c.width=900;c.height=1140
  const g=c.getContext('2d')!
  const sky=g.createRadialGradient(450,260,20,450,450,735)
  sky.addColorStop(0,color);sky.addColorStop(1,'#07132a')
  g.fillStyle=sky;g.fillRect(0,0,900,1140)
  for(let j=0;j<330;j++){
    g.fillStyle='rgba(255,245,207,'+Math.random()*.64+')'
    g.beginPath();g.arc(Math.random()*900,Math.random()*1140,Math.random()*3,0,7);g.fill()
  }
  g.strokeStyle='#eac790';g.lineWidth=3;g.strokeRect(26,26,848,1088)
  g.lineWidth=1;g.strokeRect(38,38,824,1064)
  g.textAlign='center'
  function line(s:string,y:number,size:number){
    g.fillStyle='#ffebbb'
    g.font=size+'px Georgia, "Songti SC", serif'
    g.fillText(s,450,y)
  }
  line('A  U  R  O  R  A     ✦     N  O  Ë  L',133,30)
  g.save();g.translate(450,350)
  for(let j=0;j<8;j++){
    g.rotate(Math.PI/4)
    g.shadowColor='#ffdf93';g.shadowBlur=12
    g.lineWidth=4
    g.beginPath();g.moveTo(0,0);g.lineTo(0,-137)
    for(const y of [-55,-90]){
      g.moveTo(-30,y-28);g.lineTo(0,y);g.lineTo(30,y-28)
    }
    g.stroke()
    g.fillStyle='#fff6d0';g.beginPath();g.arc(0,-148,6,0,7);g.fill()
  }
  g.restore()
  line(title,640,88);line('—    ✧    —',715,36)
  line(line1,810,46);line(line2,890,46)
  line('Merry Christmas   ·   '+new Date().getFullYear(),1040,34)
}

export function createMagic(video:HTMLVideoElement,hang:(c:HTMLCanvasElement)=>void){
  const tools=document.querySelector('.tools')!
  tools.insertAdjacentHTML('afterbegin','<button id="magic-btn" aria-label="手势魔法" title="手势魔法">✧ <span>魔法</span></button>')
  const menu=document.createElement('dialog')
  menu.className='spells'
  menu.innerHTML=`<h2>手势魔法</h2><p><output>打开摄像头做动作，或点击下方体验</output></p>
    <div>${Object.entries(spells).map(([key,[icon,name,tip]])=>`<button data-spell="${key}"><b>${icon}</b>${name}<small>${tip}</small></button>`).join('')}</div>
    <p>双手动作保持半秒，让两只手都在镜头里。<br>拍照倒计时 3 秒，照片仅留在当前页面。</p><button class="back">返回雪山</button>`
  document.body.append(menu)
  const feedback=menu.querySelector('output')!
  document.querySelector<HTMLButtonElement>('#magic-btn')!.onclick=()=>menu.showModal()
  menu.querySelector<HTMLButtonElement>('.back')!.onclick=()=>menu.close()
  const stage=document.createElement('div')
  stage.id='magic-stage'
  stage.hidden=true
  stage.innerHTML=`<canvas class="lights"></canvas><button class="dismiss" aria-label="结束魔法">×</button>
    <div class="moment" hidden><canvas width="720" height="720"></canvas><strong></strong><em>Merry Christmas</em><small>✦　 AURORA NOËL　 ·　 ${new Date().toLocaleDateString('zh-CN')}　 ✦</small></div>
    <button class="parcel" hidden aria-label="打开礼物"><i></i><span>点击拆开礼物</span></button>
    <div class="blessing" hidden><canvas></canvas><a download="Aurora-Noel.png">保存祝福卡</a><button>握拳或点此返回</button></div>
    <div class="caption" role="status"></div>`
  document.body.append(stage)
  function el<T extends HTMLElement=HTMLElement>(s:string){ return stage.querySelector<T>(s)! }
  const lights=el<HTMLCanvasElement>('.lights'), draw=createEffects(lights)
  const moment=el('.moment'), frame=el<HTMLCanvasElement>('.moment canvas')
  const gift=el('.parcel'), card=el('.blessing'), caption=el('.caption')
  let fistTime=0,grabbed=false,opening=0
  let key:Spell|null=null, start=0, captured=false
  function close(){
    stage.hidden=true
    key=null
    gift.classList.remove('unwrap','caught')
    delete stage.dataset.spell
    moment.hidden=gift.hidden=card.hidden=true
    el<HTMLAnchorElement>('a').removeAttribute('href')
    document.body.classList.remove('casting')
  }
  el('.dismiss').onclick=close
  el('.blessing button').onclick=close
  function reveal(){
    gift.hidden=true
    caption.textContent=''
    const art=el<HTMLCanvasElement>('.blessing canvas')
    drawCard(art)
    el<HTMLAnchorElement>('a').href=art.toDataURL()
    card.hidden=false
  }
  function unwrap(){
    if(opening) return
    opening=performance.now()
    gift.classList.add('unwrap')
    caption.textContent='你的圣诞礼物正在打开…'
  }
  gift.onclick=unwrap
  window.addEventListener('keydown',e=>{if(e.key==='Escape') close()})
  function cast(spell:Spell){
    if(menu.open) menu.close()
    if(key || document.querySelector('dialog[open]')) return
    key=spell
    stage.dataset.spell=spell
    opening=0
    fistTime=0;grabbed=false
    start=performance.now()
    captured=false
    stage.hidden=false
    caption.textContent=spells[key][1]
    document.body.classList.add('casting')
    if(key==='snap'&&!getState().cameraReady){
      caption.textContent='请先启用摄像头再拍照'
      start-=2400
      captured=true
      return
    }
    setMode('TREE')
    if(key==='snap'){
      moment.hidden=false
      moment.classList.remove('printed')
      caption.textContent='拍照倒计时 · 点击 × 取消'
    }
  }
  menu.querySelectorAll<HTMLButtonElement>('[data-spell]').forEach(btn=>btn.onclick=()=>{
    menu.close()
    cast(btn.dataset.spell as Spell)
  })
  function update(now:number,hands:HandFrame[],dt:number){
    if(menu.open) feedback.textContent=getState().cameraReady?getState().gestureLabel:'摄像头未就绪 · 可以点击体验'
    if(!key) return
    const t=Math.max(0,(now-start)/1000)
    if(t>spells[key][3]) {close();return}
    draw(!card.hidden?'wish':key,t)
    if(key==='santa' && gift.hidden && card.hidden) caption.textContent=t<1.5?'听，雪橇来了…':'圣诞老人给你带了一份礼物'
    if(key==='meteor')caption.textContent=t<1.4?'向星空许个愿':'愿你心中所想，落地生花'
    if(key==='heart')caption.textContent='穿过亿万星河，依然与你相遇'
    if(key==='fire' && t>5)caption.textContent='Merry Christmas'
    const pose=hands.length===1 ? classify(hands[0]).pose : null
    if(!card.hidden){
      fistTime=pose==='fist'?fistTime+dt:0
      if(fistTime>.45) close()
      return
    }
    if(!gift.hidden){
      if(opening){
        if(now-opening>850) reveal()
        return
      }
      if(hands.length===1){
        const hand=classify(hands[0])
        if(hand.gap<.43 && !hand.folded){grabbed=true;gift.classList.add('caught')}
        if(grabbed && hand.flat && hand.gap>.59){unwrap();return}
      }
    }
    if(key==='snap'&&!captured){
      if(video.readyState<2 || !video.videoWidth || document.hidden){close();return}
      const g=frame.getContext('2d')!, w=video.videoWidth,h=video.videoHeight,d=Math.min(w,h)
      g.setTransform(-1,0,0,1,720,0)
      g.drawImage(video,(w-d)/2,(h-d)/2,d,d,0,0,720,720)
      g.setTransform(1,0,0,1,0,0)
      const vignette=g.createRadialGradient(360,340,205,360,360,505)
      vignette.addColorStop(0,'#ffdfa009');vignette.addColorStop(1,'#08192c99')
      g.fillStyle=vignette;g.fillRect(0,0,720,720)
      g.strokeStyle='#ffe3a3b0';g.lineWidth=2;g.strokeRect(15,15,690,690)
      g.font='32px Georgia';g.fillStyle='#ffe6ac'
      for(const [x,y] of [[24,56],[662,56],[24,688],[662,688]])g.fillText('✦',x,y)
      el('strong').textContent=t<3?String(Math.ceil(3-t)):''
      if(t>=3){
        captured=true
        const print=document.createElement('canvas')
        print.width=print.height=frame.width
        print.getContext('2d')!.drawImage(frame,0,0)
        hang(print)
        moment.classList.add('printed')
        caption.textContent='已挂上圣诞树 · 点击照片可放大'
      }
    }
    if(card.hidden && (key==='wish'||key==='santa'&&t>3)){
      if(key==='wish'&&t>.85) reveal()
      else if(key==='santa'){gift.hidden=false;caption.textContent=grabbed?'张开手掌拆礼物':'捏住礼物，再张开手掌'}
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&key==='snap')close()})
  return {cast,update,get heart(){return key==='heart'},get menuOpen(){return menu.open},get busy(){return !!key||!!document.querySelector('.hud dialog[open]')}}
}
