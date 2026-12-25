import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {classify} from '../input/gestureMapper'
import type {HandFrame} from '../input/mediapipeHands'

const red=0xbe0c27, white=0xfff5e4, gold=0xffb83b, skin=0xffab81, leather=0x361729
const sphere=new T.SphereGeometry(1,28,20)
const cube=new RoundedBoxGeometry(1,1,1,3,.065)
const paints=new Map<number,T.MeshStandardMaterial>()
function part(parent:T.Object3D,geo:T.BufferGeometry,color:number,x:number,y:number,z:number,w:number,h:number,d:number){
  if(!paints.has(color)) paints.set(color,new T.MeshStandardMaterial({
    color,metalness:color===gold?.8:.06,roughness:color===gold?.25:.53
  }))
  const m=new T.Mesh(geo,paints.get(color))
  m.position.set(x,y,z)
  m.scale.set(w,h,d)
  parent.add(m)
  return m
}
function ball(p:T.Object3D,color:number,x:number,y:number,z:number,w:number,h=w,d=w){
  return part(p,sphere,color,x,y,z,w,h,d)
}
function block(p:T.Object3D,color:number,x:number,y:number,z:number,w:number,h:number,d:number){
  return part(p,cube,color,x,y,z,w,h,d)
}
function cord(p:T.Object3D,color:number,r:number,points:number[][]){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
  return part(p,new T.TubeGeometry(curve,32,r,8,false),color,0,0,0,1,1,1)
}
function santa(){
  const root=new T.Group()
  const head=new T.Group()
  head.position.y=.41
  root.add(head)
  ball(root,red,0,-.57,0,.84,.89,.72)
  ball(root,leather,0,-.89,.02,.85,.23,.72)
  block(root,gold,0,-.87,.75,.34,.24,.065)
  block(root,leather,0,-.87,.79,.19,.13,.04)
  ball(head,skin,0,0,0,.87,.8,.8)
  ball(head,white,0,-.46,.26,.88,.63,.61)
  for(let j=0;j<11;j++){
    const a=j*Math.PI/10
    ball(head,white,.73*Math.cos(a),-.19-.68*Math.sin(a),.44,.212,.27,.26)
  }
  for(const i of [-1,1]){
    ball(head,skin,.82*i,0,0,.16)
    ball(head,0xe8675d,.49*i,-.13,.655,.17,.106,.07)
    ball(head,0x221423,.295*i,.065,.763,.07,.094,.046)
    ball(head,white,.295*i-.016,.095,.803,.019)
    ball(head,white,.31*i,.23,.735,.14,.052,.057).rotation.z=-i*.18
    part(head,new T.TorusGeometry(.198,.014,10,48),gold,.292*i,.003,.819,1,.87,1)
    ball(head,white,.224*i,-.35,.869,.308,.141,.128).rotation.z=-.26*i
    ball(root,leather,.46*i,-1.29,.48,.313,.28,.42)
    ball(root,white,.46*i,-1.12,.4,.3,.125,.28)
  }
  ball(head,leather,0,-.462,.854,.124,.103,.05)
  ball(head,0xff9472,0,-.169,.926,.18,.132,.146)
  cord(head,gold,.015,[[-.1,0,.82],[0,.034,.85],[.1,0,.82]])
  ball(head,red,0,.62,-.04,.92,.655,.844)
  ball(head,red,-.48,1.02,-.03,.67,.32,.44).rotation.z=.19
  ball(head,red,-1.03,.81,-.025,.225,.421,.257).rotation.z=-.43
  ball(head,white,-1.18,.52,.05,.235)
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12
    ball(head,white,.825*Math.cos(a),.445+.06*Math.cos(a),.76*Math.sin(a),.197,.174,.173)
  }
  const arm=new T.Group()
  root.add(arm)
  arm.position.set(.67,-.56,.16)
  ball(arm,red,.294,.254,0,.263,.49,.28).rotation.z=-.72
  ball(arm,white,.56,.566,0,.254,.14,.252).rotation.z=-.57
  ball(arm,0x036450,.68,.785,0,.2,.262,.19)
  ball(arm,0x036450,.52,.77,.025,.103,.138,.117)
  ball(root,red,-.78,-.56,0,.275,.56,.31).rotation.z=-.47
  ball(root,white,-.966,-.857,.09,.252,.146,.28)
  ball(root,0x036450,-.98,-1,.17,.22)
  return {root,arm,head}
}
function makeBox(color:number){
  const root=new T.Group(),lid=new T.Group()
  root.add(lid)
  // Four low walls leave a visible hollow interior when the lid lifts.
  block(root,color,0,-.435,0,1,.13,1)
  block(root,color,-.435,-.08,0,.13,.64,1)
  block(root,color,.435,-.08,0,.13,.64,1)
  block(root,color,0,-.08,-.435,.76,.64,.13)
  block(root,color,0,-.265,.435,.76,.27,.13)
  block(root,gold,0,-.08,-.435,.13,.65,.145)
  block(root,gold,-.435,-.08,0,.145,.65,.13)
  block(root,gold,.435,-.08,0,.145,.65,.13)
  block(root,gold,0,-.265,.435,.13,.27,.145)
  block(lid,color,0,.37,0,1.064,.22,1.064)
  block(lid,gold,0,.37,0,.145,.23,1.076)
  block(lid,gold,0,.37,0,1.076,.23,.145)
  for(const i of [-1,1]){
    cord(lid,gold,.041,[[0,.53,0],[i*.22,.777,.09],[i*.386,.617,.025],[i*.278,.524,-.065],[0,.53,0]])
    ball(root,white,i*.302,.087,.502,.036)
    ball(root,white,i*.218,-.246,.502,.022)
  }
  ball(lid,gold,0,.56,0,.104)
  const art=document.createElement('canvas');art.width=256;art.height=320
  const ctx=art.getContext('2d')!
  const wash=ctx.createLinearGradient(0,0,256,320);wash.addColorStop(0,'#fff5d7');wash.addColorStop(1,'#bca7ef')
  ctx.fillStyle=wash;ctx.fillRect(0,0,256,320);ctx.strokeStyle='#fff9e5';ctx.lineWidth=7;ctx.strokeRect(10,10,236,300)
  ctx.textAlign='center';ctx.fillStyle='#684a91';ctx.font='42px Georgia';ctx.fillText('✦',128,93)
  ctx.font='bold 23px Georgia';ctx.fillText('一份祝福',128,160);ctx.font='17px Georgia';ctx.fillText('正在飞向你',128,198)
  const texture=new T.CanvasTexture(art);texture.colorSpace=T.SRGBColorSpace
  const card=new T.Mesh(new T.PlaneGeometry(.55,.69),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,transparent:true}))
  card.position.set(0,-.2,.52);card.visible=false;root.add(card)
  return {root,lid,card,prize:0}
}

export function workshop(canvas:HTMLCanvasElement,caption:HTMLElement,open:(index:number)=>void){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
  renderer.toneMapping=T.ACESFilmicToneMapping
  const world=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,90)
  camera.position.z=30
  const room=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer)
  world.environment=generator.fromScene(room,.04).texture
  world.environmentIntensity=.66
  room.dispose();generator.dispose()
  const key=new T.DirectionalLight(0xffe1b0,2.15)
  key.position.set(-4,6,6)
  const rim=new T.DirectionalLight(0x9effff,3)
  rim.position.set(2,3,-3)
  const actor=santa()
  world.add(actor.root,key,rim,new T.HemisphereLight(0xfffaff,0x775485,1))
  const boxes=[0xb91539,0x056654,0x633491,0x0c569a,0xe94c64,0x047f91,0x9a1631,0x233780,0xa03274,0x139063,0x863bbb,0xd53427].map(makeBox)
  boxes.forEach(b=>world.add(b.root))
  const ring=new T.Mesh(new T.TorusGeometry(1,.018,8,72),new T.MeshBasicMaterial({color:0xffe5a3}))
  const cursor=new T.Mesh(new T.RingGeometry(.085,.116,32),new T.MeshBasicMaterial({color:0xffffff,depthTest:false}))
  const glow=new T.PointLight(0xffd977,0,5)
  world.add(ring,cursor,glow)
  let W=0,H=0,selected=-1,hover=-1,opening=-1,held=0,release=0,lastTime=0,from=0
  let cursorActive=false, lastHover=-1, touched=-1
  const aim=new T.Vector2()
  function point(x:number,y:number){
    aim.set((x-.5)*W,(.5-y)*10)
    cursorActive=true
  }
  function grab(i:number){
    selected=i
    from=lastTime
    release=0
  }
  canvas.onpointermove=e=>point(e.clientX/innerWidth,e.clientY/innerHeight)
  canvas.onpointerdown=e=>{
    if(selected>=0){if(lastTime-from>.3 && opening<0)opening=lastTime;return}
    point(e.clientX/innerWidth,e.clientY/innerHeight)
    const i=nearest()
    if(i>=0)grab(i)
  }
  function nearest(){
    let index=-1,best=Infinity
    boxes.forEach(({root},i)=>{
      const distance=Math.hypot(root.position.x-aim.x,root.position.y-aim.y)
      if(root.position.y<4.65 && distance<best && distance<root.scale.x*1.55){
        best=distance;index=i
      }
    })
    return index
  }
  function reset(){
    cursorActive=false
    selected=hover=opening=-1
    held=release=0
    lastHover=touched=-1
    boxes.forEach(b=>{
      b.prize=Math.floor(Math.random()*6)
      b.lid.position.y=0
      b.lid.rotation.z=0
      b.root.position.y=12
      b.card.visible=false
      b.card.position.set(0,-.2,.52)
      b.card.rotation.set(0,0,0)
      b.card.scale.setScalar(1)
    })
  }
  function update(t:number,hands:HandFrame[],dt:number){
    lastTime=t
    if(H!==innerHeight || W!==innerWidth/innerHeight*10){
      H=innerHeight;W=innerWidth/H*10
      renderer.setSize(innerWidth,H,false)
      camera.left=-W/2;camera.right=W/2;camera.top=5;camera.bottom=-5
      camera.updateProjectionMatrix()
    }
    const cols=W<9?3:6,rows=12/cols
    const spacing=Math.min(W*.91/cols,2.16)
    const size=Math.min(spacing*.64,rows===4?.89:1.29)
    const enter=1-Math.pow(Math.max(0,1-t/1.65),3)
    const actorSize=Math.min(W*.28,rows===4?.9:1.01)
    actor.root.position.set((enter-1)*(W*.5+3),2.75+.08*Math.sin(3*t),-2)
    actor.root.scale.setScalar(actorSize)
    actor.root.rotation.y=.32*Math.sin(t*1.7)
    actor.arm.rotation.z=.4+.42*Math.sin(t*5)
    actor.head.rotation.z=.08*Math.sin(t*2)
    const hand=hands.length===1?hands[0]:null
    const pose=hand?classify(hand):null
    if(hand){
      const lm=hand.landmarks
      const anchor=pose?.pose==='fist'?lm[9]:lm[8]
      point(T.MathUtils.clamp(.5+(.5-anchor.x)*1.52,.04,.96),T.MathUtils.clamp(.5+(anchor.y-.5)*1.38,.05,.95))
    }
    boxes.forEach(({root,lid},i)=>{
      const col=i%cols,row=Math.floor(i/cols)
      const u=Math.max(0,t-1.05-i*.12)
      const p=Math.min(1,u/1.28)
      const landing=rows===4?.56-row*1.29:-.16-row*2.05
      const y=landing+(1-p*p)*10+Math.abs(Math.sin((u-1.28)*9))*Math.exp(-5*Math.max(0,u-1.28))*.45
      const x=(col-(cols-1)/2)*spacing
      if(i!==selected){
        root.visible=selected===-1
        root.position.set(x+.105*Math.sin(2*t+i),y+.106*Math.sin(2.1*t+i),.38*Math.cos(i+t))
        root.rotation.set(.23+.09*Math.cos(i+t),.57*Math.sin(t+i)+3*(1-p),.1*Math.sin(i+t))
        root.scale.setScalar(size)
      }else{
      const age=opening<0?0:t-opening
        root.position.lerp(new T.Vector3(0,-1.1,3),1-Math.exp(-8*dt))
        root.rotation.set(.24,.34*Math.sin(t*2),0)
        root.scale.setScalar(T.MathUtils.damp(root.scale.x,Math.min(2.18,W*.42),8,dt))
        lid.position.y=age*age*7
        lid.rotation.z=-age*1.85
      const card=boxes[i].card
      card.visible=opening>=0
      if(opening>=0){
        const lift=T.MathUtils.smoothstep(age,.08,1.12)
        card.position.set(.13*Math.sin(age*5),-.2+lift*2.0,.53+lift*.3)
        card.rotation.set(-.08,Math.sin(age*3)*.18,Math.sin(age*4)*.2)
        const scale=.72+lift*.55
        card.scale.setScalar(scale)
      }
      }
    })
    const closing=pose?.pose==='pinch' || pose?.pose==='fist'
    const lock=closing && t-touched<.34 && lastHover>=0
    hover=cursorActive && selected<0 ? (lock?lastHover:nearest()) : -1
    if(hover>=0 && (pose?.pose==='point'||pose?.flat) && !closing){
      lastHover=hover
      touched=t
    }
    cursor.visible=cursorActive&&selected<0
    cursor.position.set(aim.x,aim.y,6)
    ring.visible=hover>=0
    if(hover>=0){
      ring.position.copy(boxes[hover].root.position);ring.position.z=-.89
      ring.scale.setScalar(size*(.91+.045*Math.sin(8*t)))
    }
    if(selected<0){
      caption.textContent=t<1.25?'圣诞老人来啦':hover<0?'移动手指挑礼盒 · 也可点击':'捏合或握拳抓住礼盒'
      held=hover>=0 && lock?held+dt:0
      if(held>.13)grab(hover)
    }else if(opening<0){
      caption.textContent='张开手掌或点击拆礼物'
      release=pose?.pose==='open' && pose.gap>.57?release+dt:0
      if(release>.14 && t-from>.5)opening=t
    }
    glow.position.set(0,0,4.4)
    glow.intensity=opening<0?0:Math.min(90,(t-opening)*90)
    if(opening>=0 && t-opening>1.42){open(boxes[selected].prize);return}
    renderer.render(world,camera)
  }
  return {reset,update,get phase(){return opening>=0||lastTime<1.6?'':selected<0?'grab':'open'}}
}
