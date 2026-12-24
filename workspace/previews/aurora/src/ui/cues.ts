import type {Spell} from '../input/gestureMapper'
import {getState,setMode} from '../state'
import {story,type Phase,type Step} from './story'
import './cues.css'

const steps=[
  ['wake','唤醒星树','双手并指，向上托起','从胸前一起向上移动'],
  ['rotate','环绕圣诞树','伸出食指，左右滑动','只伸一根食指，带动树旋转'],
  ['wish','圣诞祈愿','双手十指交扣','靠近胸前，保持半秒'],
  ['meteor','流星许愿','双手分开，各自捏合','拇指碰食指，保持半秒'],
  ['santa','圣诞奇遇','双手同时比 V','保持半秒，召唤圣诞老人'],
  ['grab','挑选礼物','食指指向，再捏合','看到金色光圈后抓住礼盒'],
  ['open','拆开惊喜','单手展开五指','礼盒打开，收下你的祝福'],
  ['snap','拍立得留念','单手比 V，保持 0.8 秒','倒数三秒，照片挂上树枝'],
  ['scatter','星光散开','单手五指张开','掌心朝向镜头，让树炸开'],
  ['swipe','翻看回忆','捏住半秒，再左右滑','左滑下一张，右滑上一张'],
  ['heart','爱意星河','双手围成爱心','拇指在下，食指在上'],
  ['fire','烟花终章','双拳分开，一起下挥','也可以保持双拳约 0.6 秒'],
  ['end','故事落幕','圣诞快乐','点击重播，从唤醒星树开始']
] as const satisfies readonly (readonly [Step,string,string,string])[]
type Cue=Step | 'return'
const poses:Record<string,string>={
  palm:'M13 51V45Q5 38 3 26Q3 21 8 23L13 31V10Q13 5 18 8V24V5Q20 1 23 5V24V4Q26 0 28 5V24V8Q31 5 33 9V31Q34 40 29 45V51Z',
  point:'M12 51V45L3 32Q1 26 6 27L13 33V6Q16 1 19 6V26Q21 20 25 24Q29 21 31 26Q36 25 36 30V37L30 46V51Z',
  v:'M12 51V45Q4 39 4 31Q4 25 10 26L16 30L8 8Q7 3 13 4L21 23L28 5Q32 1 34 7L28 25Q34 22 35 28Q40 28 38 36L31 45V51Z M10 26L23 31Q25 36 19 37L13 34M28 25L25 31M35 28L31 35',
  spread:'M12 51V45L1 30Q0 25 5 26L13 32L6 12Q6 7 11 10L18 25L16 5Q18 0 21 4L24 24L28 7Q31 3 33 9L30 26L38 15Q42 13 42 19L36 35L29 46V51Z',
  fist:'M10 51V44Q4 39 4 29L6 19Q9 15 13 18Q16 13 20 17Q25 14 28 19Q33 17 35 22V36L29 44V51Z M5 29L15 23L24 26Q25 31 20 31L14 30L12 34M13 18V24M20 17V24M28 19V28M35 29Q30 33 27 29',
  pinch:'M12 51V45L5 34Q1 29 5 24L10 19Q15 18 14 23L10 29L17 31L20 24L13 19Q10 16 14 14L23 19L20 7Q22 2 25 6L29 19L30 9Q33 5 35 10L36 24Q41 21 40 27L36 39L30 45V51Z',
  half:'M4 46L12 37Q6 24 12 14Q18 5 28 5L40 11Q44 16 38 17L26 13Q16 17 21 27L39 38Q43 44 37 44L21 39L14 51Z',
  clasp:'M7 48L10 38Q2 26 9 17L19 10Q25 5 30 11L40 20Q43 25 37 26Q38 32 33 33Q34 37 30 40L35 48L26 52L21 42L16 52Z M10 19L21 27Q26 28 26 23L15 14M20 11L32 22Q35 27 30 29L25 25M10 30L15 25Q21 25 19 31L14 36M18 35L22 30Q28 30 26 35L22 39M31 13L26 17M39 20L33 23'
}
function diagram(id:Cue){
  const pair=['wake','santa','fire','heart','meteor'].includes(id)
  const type=({wake:'palm',rotate:'point',wish:'clasp',meteor:'pinch',santa:'v',grab:'pinch',open:'spread',snap:'v',scatter:'spread',swipe:'pinch',heart:'half',fire:'fist',return:'fist'} as Record<string,string>)[id]
  const paths=id==='heart'?'<path transform="translate(7 8)" d="'+poses.half+'"/><path transform="translate(89 8) scale(-1 1)" d="'+poses.half+'"/>':id==='end'?'<path d="M24 34l14 13 31-33"/>':pair?
    `<path transform="translate(46 9) scale(-1 1)" d="${poses[type]}"/><path transform="translate(50 9)" d="${poses[type]}"/>`:
    `<path transform="translate(25 9) scale(1.1)" d="${poses[type]}"/>`
  const arrows=id==='wake'?'M6 36V12m-5 5 5-5 5 5M90 36V12m-5 5 5-5 5 5':id==='fire'?'M6 31v24m-5-5 5 5 5-5M90 31v24m-5-5 5 5 5-5':
    ['rotate','swipe'].includes(id)?'M27 33H6m6-6-6 6 6 6M69 33h21m-6-6 6 6-6 6':id==='grab'?'M12 19L28 28m-7 2 7-2-2-7': ''
  return `<svg class="cue-art" aria-hidden="true" viewBox="0 0 96 76"><g class="pose-${id}">${paths}</g><path class="arrows" d="${arrows}"/></svg>`
}
export function createCues(initialAngle:number,cast:(spell:Spell)=>void,onMovie?:()=>void){
  const header=document.querySelector('header')!
  const card=document.createElement('section')
  card.id='cue'
  card.setAttribute('aria-label','电影跟拍提示')
  header.append(card)
  const toggle=document.createElement('button')
  toggle.id='cue-toggle'
  toggle.title='跟拍提示 · G 键'
  toggle.innerHTML='<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M8 4l3 5m3-5 3 5M10 12l4 2.5-4 2.5z"/></svg>跟拍'
  document.querySelector('.hud')!.append(toggle)
  const movieButton=document.createElement('button')
  movieButton.id='movie-toggle'
  movieButton.title='电影模式 · M 键'
  movieButton.textContent='▶ 电影'
  document.querySelector('.hud')!.append(movieButton)
  const mini=document.createElement('div')
  mini.id='gift-cue'
  document.querySelector('#magic-stage')!.append(mini)
  const track=story()
  let enabled=true, angle=initialAngle, stageCue='', rendered=-1
  let movieRequested=false
  const number=(n:number)=>String(n).padStart(2,'0')
  let body:HTMLElement,tip:HTMLElement
  function show(){
    const index=track.index
    rendered=index
    const [id,title,action,help]=steps[index]
    card.innerHTML=`<div class="cue-top"><span>✦　${title}</span><span>${number(Math.min(index+1,12))} <i>/ 12</i></span></div>
      <div class="cue-body"><div class="cue-illustration">${diagram(id)}</div><div aria-live="polite"><b>${action}</b><small>${help}</small></div></div>
      <div class="cue-controls"><button aria-label="上一步" ${!index?'disabled':''}>‹</button>
      <div class="cue-track">${steps.slice(0,12).map((_,i)=>`<i class="${i<index?'done':i===index?'here':''}"></i>`).join('')}</div>
      <button aria-label="${index===12?'重播提示':'下一步'}">${index===12?'↻':'›'}</button></div>`
    body=card.querySelector('.cue-illustration')!
    tip=card.querySelector('small')!
    const [prev,next]=card.querySelectorAll('button')
    prev.onclick=()=>seek(index-1)
    next.onclick=()=>seek(index===12?0:index+1)
  }
  function seek(n:number){
    if(n===5||n===6){
      // Picking a box requires an active workshop. Never preselect it for the user.
      track.seek(4,angle,getState().focusIndex)
      show()
      cast('santa')
      return
    }
    if(n===9) setMode('SCATTER')
    else if(n<9) setMode('TREE')
    track.seek(n,angle,getState().focusIndex)
    show()
  }
  function switchGuide(){
    enabled=!enabled
    card.hidden=!enabled
    mini.hidden=true
    stageCue=''
    if(enabled){
      const mode=getState().mode
      const index=track.current()==='scatter' && mode==='SCATTER'?9:track.index
      track.seek(index,angle,getState().focusIndex)
      show()
    }
    toggle.setAttribute('aria-pressed',String(enabled))
  }
  toggle.onclick=switchGuide
  toggle.setAttribute('aria-pressed','true')
  document.addEventListener('keydown',e=>{
    if(e.code==='KeyG'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('dialog[open]'))switchGuide()
  })
  movieButton.onclick=()=>{movieRequested=!movieRequested;movieButton.classList.toggle('active',movieRequested);movieButton.textContent=movieRequested?'■ 电影中':'▶ 电影';onMovie?.()}
  show()
  mini.hidden=true
  function update(theta:number,active:Spell|null,phase:Phase,finished:Spell|null,progress:{key:Step,value:number}|null){
    angle=theta
    if(!enabled)return
    const state=getState()
    track.update(theta,state.mode,state.focusIndex,active,phase,finished)
    const help=phase==='card'?'return':phase==='printed'?'':phase
    if(help!==stageCue){
      stageCue=help
      mini.hidden=!help
      if(help){
        const label=help==='return'?'松开后单手握拳返回':help==='grab'?'指向礼盒，捏合抓取':'五指张开，拆开礼盒'
        const count=help==='return'?'':help==='grab'?'06':'07'
        mini.innerHTML=diagram(help)+`<span>${count?'<b>'+count+' / 12</b>':''}${label}</span>`
      }
    }
    if(active)return
    if(rendered!==track.index)show()
    const id=track.current()
    const value=id==='rotate'?Math.abs(theta-track.origin)/.32:progress?.key===id?progress.value:0
    const percent=Math.min(100,Math.round(value*100))
    const hint=state.gestureLabel==='请先放松双手' && id!=='end'?'先放松双手，再做下一步':percent>0?`识别中　${percent}%`:steps[track.index][3]
    if(tip.textContent!==hint)tip.textContent=hint
    if(body.dataset.level!==String(percent)){
      body.dataset.level=String(percent)
      body.style.setProperty('--read',percent+'%')
    }
  }
  return {update,current:()=>track.current(),seek:(n:number)=>seek(n),get movieRequested(){return movieRequested}}
}
