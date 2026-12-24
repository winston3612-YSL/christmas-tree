import {demo,trace} from './spell'
import './style.css'
import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {FilesetResolver,HandLandmarker} from '@mediapipe/tasks-vision'
import {createChristmasTree} from '../../src/scene/christmasTree'
import {measure,tracker} from './track'
import {particles} from './fx'

const video=document.querySelector('video')!,main=document.querySelector('main')!
const start=document.querySelector<HTMLButtonElement>('#start')!,nav=document.querySelector('nav')!
const hint=document.querySelector('output')!,notice=document.querySelector('small')!
const canvas=document.querySelector<HTMLCanvasElement>('#dust')!
const fx=particles(canvas)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setSize(824,824,false)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.19
const surface=renderer.domElement
document.querySelector('#tree')!.append(surface)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,60)
camera.position.set(0,3.5,10/2/Math.tan(16*Math.PI/180))
const room=new RoomEnvironment(),gen=new T.PMREMGenerator(renderer)
scene.environment=gen.fromScene(room,.025).texture
room.dispose();gen.dispose()
const light=new T.DirectionalLight(0xffefce,2)
light.position.set(4,6,5)
const tree=createChristmasTree(true)
scene.add(tree.group,light,new T.HemisphereLight(0xfff9e7,0x6ca1ab,1.35))
let stream:MediaStream|undefined, detector:HandLandmarker|undefined
let track=tracker(),lastFrame=-1,attempt=0,live=false
let state:ReturnType<typeof track>=track([],0)
function stop(){
  attempt++
  live=false
  stream?.getTracks().forEach(t=>t.stop())
  stream=undefined
  video.srcObject=null
  detector?.close()
  detector=undefined
  main.hidden=start.disabled=false
  hint.hidden=nav.hidden=true
  track=tracker()
  lastFrame=-1
  state=track([],0)
  notice.textContent='摄像头已关闭 · 画面仅在本机处理'
}
function fail(e:unknown){
  stop()
  notice.textContent=e instanceof DOMException && e.name==='NotAllowedError'?'请在浏览器和系统设置中允许摄像头，再重新开启。':'启动失败，请检查摄像头占用和浏览器 WebGL 支持，再试一次。'
  console.warn(e)
}
start.onclick=async()=>{
  const id=++attempt
  start.disabled=true
  notice.textContent='请允许访问摄像头…'
  try{
    const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}},audio:false})
    if(id!==attempt){input.getTracks().forEach(t=>t.stop());return}
    stream=input
    input.getVideoTracks()[0].onended=stop
    main.hidden=true
    nav.hidden=hint.hidden=false
    hint.value='正在加载本地手势模型…'
    video.srcObject=input
    await video.play()
    const wasmBase=import.meta.env.BASE_URL==='/'?'/mediapipe/wasm':new URL('../mediapipe/wasm',location.href).href
    const files=await FilesetResolver.forVisionTasks(wasmBase)
    const load=(delegate:'GPU'|'CPU')=>HandLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate},runningMode:'VIDEO',numHands:2,
      minHandDetectionConfidence:.48,minHandPresenceConfidence:.46,minTrackingConfidence:.45
    })
    const model=await load('GPU').catch(()=>load('CPU'))
    if(id!==attempt){model.close();return}
    detector=model
    live=true
  }catch(e){if(id===attempt)fail(e)}
}
document.querySelector('#stop')!.addEventListener('click',stop)
function toggle(){if(live)nav.hidden=hint.hidden=!nav.hidden}
document.querySelector('#hide')!.addEventListener('click',toggle)
window.addEventListener('keydown',e=>{
  if(e.code==='KeyH'&&!e.repeat&&!e.metaKey&&!e.ctrlKey)toggle()
  if(e.key==='Escape'&&start.disabled)stop()
})
window.addEventListener('pagehide',stop)
let preview='summon'
const samples=document.querySelectorAll<HTMLButtonElement>('[data-preview]')
const description=document.querySelector('p')!
const instructions:Record<string,string>={
  intro:'对着镜头张开手，让星光落在掌心。',
  summon:'张开一只手召唤，握拳收回。',
  spell:'只伸食指，等指尖亮起，从上往下画一个 S。',
  dust:'托住树，另一手张开炸散，放下再张开重聚。',
  aurora:'单手比 V 保持半秒，冰晶环绕树梢。',
  heart:'双手比心保持半秒，星光在指间汇聚。'
}
samples.forEach(button=>button.onclick=()=>{
  preview=button.dataset.preview!
  since=performance.now()/1000
  samples.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  description.textContent=instructions[preview]
})
let heightShown=1,closingFrom=1
let last=0,detected=0,mode='',previous='',since=0,x=0,y=0,h=0,turn=0
function draw(now:number){
  requestAnimationFrame(draw)
  const w=innerWidth,b=innerHeight,t=now/1000,dt=Math.min(.08,t-last)
  last=t
  if(live && detector && video.readyState>=2 && lastFrame!==video.currentTime && t-detected>=.03){
    try{
      lastFrame=video.currentTime
      const result=detector.detectForVideo(video,now)
      const hands=result.landmarks.map((landmarks,i)=>measure({landmarks,aspect:video.videoWidth/video.videoHeight,
        handedness:result.handednesses[i]?.[0]?.categoryName??''},w,b))
      state=track(hands,Math.min(.09,t-detected))
      detected=t
    }catch(e){fail(e)}
  }
  const intro=!main.hidden
  const next=intro?preview:state.cast?'spell':state.mode==='fade'?'fade':state.ink.length?'drawing':state.mode
  if(next!==mode){if(next==='fade')closingFrom=heightShown;previous=mode;mode=next;since=t;document.body.dataset.effect=mode}
  const age=Math.max(0,t-since)
  const showcase=intro&&preview==='summon'
  const cycle=age%(showcase?4.72:5.8)
  const spell=mode==='spell'
  const casting=intro?cycle-1.65:age
  if(live){
    const message=mode==='fade'?'星光归于掌心':spell?'星光成树 · 张掌接住':mode==='drawing'?'指尖已点亮 · 沿金光画一个大 S':mode==='idle'?'只伸食指画 S · 或张掌召唤':mode==='tree'?'转腕旋转 · 握拳收起 · 双掌炸散 · 单手 V 极光 · 双手比心':mode==='aurora'?'冰晶极光 · 松开 V 返回':mode==='heart'?'爱意星河 · 松开双手返回':state.armed?'另一手再次张开重聚 · 握拳收起':'放下另一只手，再张开重聚'
    if(hint.value!==message)hint.value=message
  }
  const hand=state.anchor
  if(intro){
    const tall=w/b<1.1
    x=w*(tall?.5:.704);y=b*(tall?.435:.804);h=tall?Math.min(w*.8,b*.414):Math.min(w*.47,b*.74)
    turn=0
  }else if(spell && state.center){
    y=Math.max(b*.42,Math.min(b*.9,state.center.y))
    h=Math.min(w*.83,b*.74,y*1.01,state.center.size)
    x=Math.min(w-h*.4,Math.max(h*.4,state.center.x))
    turn=0
  }else if(mode==='heart' && state.center){
    x=state.center.x
    h=Math.min(w*.86,b*.7,state.center.size*2.55)
    y=state.center.y+h*.34
  }else if(hand){
    const follow=previous==='spell' && mode==='tree'?1-Math.exp(-dt*9):1
    x+=(hand.x-x)*follow;y+=(hand.y-hand.size*.19-y)*follow
    h+=(Math.max(65,Math.min(w*.78,b*.65,hand.size*2.75,y*.98))-h)*follow
    turn=hand.tilt*2.35
  }
  let base=y+Math.sin(t*2.6)*h*.009
  let ritual=intro?null:state.ritual
  if(ritual && (mode==='drawing'||mode==='spell'))ritual=null
  if(showcase){
    if(cycle<1.55)ritual={type:'summon',time:cycle,duration:1.55}
    else if(cycle>=3.25)ritual={type:'dismiss',time:cycle-3.25,duration:1.02}
    else ritual=null
  }
  const progress=ritual?Math.min(1,(ritual.time+(intro?0:Math.max(0,t-detected)))/ritual.duration):0
  const opening=ritual?.type==='summon',closing=ritual?.type==='dismiss'
  const smooth=(z:number)=>{const k=Math.min(1,Math.max(0,z));return k*k*(3-2*k)}
  const startHeight=intro?1:closingFrom
  heightShown=opening?smooth((progress-.16)/.64):closing?startHeight*(1-smooth(progress/.71)):1
  if(closing && hand && !intro)base+=hand.size*.19*smooth(progress/.8)
  const show=spell&&casting>.47||mode==='tree'||mode==='fade'||mode==='aurora'||showcase||mode==='dust'&&age<.38
  surface.hidden=!show||heightShown<=0
  if(!surface.hidden){
    const fade=mode==='dust'?1-age/.38:1
    const scale=mode==='dust'?1+age*.6:1
    const edge=85-85*heightShown
    surface.style.maskImage=ritual?'linear-gradient(transparent '+(edge-6)+'%,black '+(edge+5)+'%)':'none'
    const size=h*1.17
    const reveal=Math.max(0,Math.min(1,(casting-.47)/1.09))
    surface.style.clipPath=spell?'inset('+(85-85*reveal*reveal*(3-2*reveal))+'% 0 0)':'none'
    Object.assign(surface.style,{width:size+'px',height:size+'px',opacity:String(fade),
      transform:'translate('+ (x-size*.5)+'px,'+(base-size*.85)+'px) scale('+scale+')'})
    tree.setSpin(turn)
    tree.star.rotation.y=-turn
    tree.update(dt,mode==='dust'?'SCATTER':'TREE',1)
    renderer.render(scene,camera)
  }
  const layer=spell?(casting>1.52?'tree':'idle'):mode==='drawing'?'idle':opening?'summon':closing?'dismiss':showcase?'intro':mode
  fx(x,base,h,t,layer,spell||showcase||mode==='tree'&&previous!=='dust'?10:age,tree.spin+turn,previous,progress,heightShown,startHeight,showcase?cycle:-1)
  if(spell||mode==='drawing'){
    const ink=intro?demo(x,base,h,cycle):state.ink.length?state.ink:state.tip?[{x:state.tip.indexX,y:state.tip.indexY}]:[]
    trace(canvas.getContext('2d')!,ink,x,base,h,t,spell?casting:-1, state.speed, state.velocity?.x??0, state.velocity?.y??0)
  }
}
requestAnimationFrame(draw)
