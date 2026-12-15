import * as T from 'three'
export function walk(camera,center,canvas,signal,label){
  let x,z,yaw,pitch,heading,elevation,phase=0,amount=0,vx=0,vz=0,automatic=false
  const keys=new Set(),stick=document.querySelector('#stick'),tip=document.querySelector('#tip')
  function reset(){z=5.22;x=center(z)-.38;heading=yaw=.068;elevation=pitch=.055;automatic=false;vx=vz=0}
  reset()
  const clip=T.MathUtils.clamp
  const touch=navigator.maxTouchPoints>0
  let timeout
  signal.addEventListener('abort',()=>{clearTimeout(timeout);stick.style.display='none'})
  function help(detail=false){
    tip.textContent=touch?'左侧滑动行走　右侧拖动环顾':'WASD 行走　·　拖动环顾　·　空格漫步　·　R 复位　·　H 帮助'
    if(detail)tip.textContent+='　·　'+label
    tip.style.opacity=1;clearTimeout(timeout);timeout=setTimeout(()=>tip.style.opacity=0,4400)
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat)return
    keys.add(e.code)
    if(e.code==='KeyR')reset()
    if(e.code==='KeyH')help(true)
    if(e.code==='Space')automatic=!automatic
    if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown'].includes(e.code))automatic=false
  },{signal})
  addEventListener('keyup',e=>keys.delete(e.code),{signal})
  addEventListener('blur',()=>{keys.clear();dx=dy=0;automatic=false},{signal})
  let turn=null,move=null,tx,ty,mx,my,dx=0,dy=0
  canvas.onpointerdown=e=>{
    tip.style.opacity=0;canvas.setPointerCapture(e.pointerId)
    if(e.pointerType==='touch'&&e.clientX<innerWidth*.45){
      move=e.pointerId;mx=e.clientX;my=e.clientY;automatic=false
      Object.assign(stick.style,{display:'block',left:mx+'px',top:my+'px'})
    }else{turn=e.pointerId;tx=e.clientX;ty=e.clientY}
  }
  canvas.onpointermove=e=>{
    if(e.pointerId===turn){
      heading-=(e.clientX-tx)*.0036;elevation=clip(elevation-(e.clientY-ty)*.0036,-1.29,1.36)
      tx=e.clientX;ty=e.clientY
    }else if(e.pointerId===move){
      dx=clip((e.clientX-mx)/43,-1,1);dy=clip((my-e.clientY)/43,-1,1)
      stick.firstChild.style.transform='translate('+dx*31+'px,'+(-dy*31)+'px)'
    }
  }
  canvas.onlostpointercapture=e=>{
    if(turn===e.pointerId)turn=null
    if(move===e.pointerId){move=null;dx=dy=0;stick.style.display='none'}
  }
  const held=k=>Number(keys.has(k))
  function update(t,dt){
    const right=held('KeyD')-held('KeyA')+dx
    const forward=held('KeyW')-held('KeyS')+held('ArrowUp')-held('ArrowDown')+dy
    heading+=(held('ArrowLeft')-held('ArrowRight'))*1.42*dt
    yaw=T.MathUtils.damp(yaw,heading,23,dt);pitch=T.MathUtils.damp(pitch,elevation,23,dt)
    const speed=(held('ShiftLeft')?2.78:1.54)/Math.max(1,Math.hypot(right,forward))
    const path=center(z)+1.48*Math.exp(-((z+31)**2)/24)
    vx=T.MathUtils.damp(vx,automatic?(path-x)*1.2:(right*Math.cos(yaw)-forward*Math.sin(yaw))*speed,10,dt)
    vz=T.MathUtils.damp(vz,automatic?-1.25:-(forward*Math.cos(yaw)+right*Math.sin(yaw))*speed,10,dt)
    const lastZ=z
    z=clip(z+vz*dt,-72,13);x=clip(x+vx*dt,center(z)-1.85,center(z)+1.85)
    const car=center(-31)-.55
    if(Math.abs(z+31)<2.12&&Math.abs(x-car)<1.02){
      if(Math.abs(lastZ+31)>=2.12)z=lastZ
      else x=car+Math.sign(x-car)*1.02
    }
    if(z<=-72)automatic=false
    const motion=Math.hypot(vx,vz)
    amount=T.MathUtils.damp(amount,Math.min(1,motion),6,dt)
    phase+=motion*dt*4.32
    camera.position.set(x+.024*amount*Math.sin(phase),1.57+.022*amount*Math.sin(2*phase)+.002*Math.sin(t*1.7),z)
    camera.rotation.set(pitch+.003*amount*Math.sin(phase*2+.7),yaw+.004*amount*Math.sin(phase),.005*amount*Math.sin(phase+.25),'YXZ')
  }
  return {update,help}
}
