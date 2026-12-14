import * as T from 'three'
import {makeWorld,batch} from './world.js'
import {vegetation} from './vegetation.js'
import {props} from './props.js'
import {houses} from './houses.js'
import {captureProbes,halos,lighting,bakeGI,applyGI} from './light.js'
import {road,drainage} from './road.js'
import {backdrop,litter} from './backdrop.js'
import {film} from './film.js'
import {walk} from './walk.js'

const status=document.getElementById('status'),boot=document.getElementById('boot')
const tick=()=>new Promise(r=>requestAnimationFrame(r))
async function main(){
  if(window.embeddedAssets)T.DefaultLoadingManager.setURLModifier(url=>window.embeddedAssets[url]||url)
  const renderer=new T.WebGLRenderer({powerPreference:'high-performance',antialias:false})
  document.body.appendChild(renderer.domElement)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.06,300)
  const ctx=makeWorld(scene)
  const loader=new T.TextureLoader(),maps={}
  const ready=new Promise((resolve,reject)=>{
    T.DefaultLoadingManager.onLoad=resolve
    T.DefaultLoadingManager.onError=url=>reject(Error('素材读取失败 '+url.slice(0,96)))
  })
  const sky=loader.load('./assets/sky.png');sky.colorSpace=T.SRGBColorSpace
  for(const k of ['diff','nor_gl','rough'])maps[k]=loader.load('./assets/'+k+'.jpg')
  maps.diff.colorSpace=T.SRGBColorSpace
  houses(ctx);props(ctx);drainage(ctx,maps.rough);vegetation(ctx);backdrop(ctx,maps.diff);litter(ctx)
  status.textContent='正在计算间接光…';await tick()
  const volume=bakeGI(ctx);batch(scene)
  applyGI(scene,volume)
  await ready
  const updateLights=lighting(ctx,renderer,sky)
  captureProbes(ctx,renderer,updateLights)
  const street=road(ctx,maps)
  const scatter=halos(ctx)
  const player=walk(camera,ctx.center,renderer.domElement),post=film(renderer,scene,camera)
  function resize(){
    const dpr=Math.min(devicePixelRatio,Math.sqrt(2300000/(innerWidth*innerHeight)))
    const w=Math.ceil(innerWidth*dpr),h=Math.ceil(innerHeight*dpr)
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
    post.resize(w,h);street.resize(w,h)
  }
  resize();addEventListener('resize',resize)
  status.textContent='正在点亮街灯…';await tick()
  let last=performance.now(),frame=0
  renderer.info.autoReset=false
  function render(){
    const t=performance.now(),dt=Math.min(.085,(t-last)*.001)
    last=t;renderer.info.reset()
    player.update(t*.001,dt);updateLights(camera);street.update(camera);scatter(camera)
    post.render(t*.001,dt)
    if(++frame===3){
      boot.style.opacity=0;player.help()
      console.log('ready',renderer.info.render.calls,renderer.info.render.triangles)
    }
    requestAnimationFrame(render)
  }
  if(import.meta.env.DEV)window.ame={camera,scene,renderer,ctx}
  render()
}
main().catch(e=>{console.error(e);status.textContent=e.message})
