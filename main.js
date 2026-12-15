import * as T from 'three'
import {WebGPURenderer,PMREMGenerator,CubeRenderTarget} from 'three/webgpu'
import {makeWorld,batch} from './world.js'
import {vegetation} from './vegetation.js'
import {props} from './props.js'
import {houses} from './houses.js'
import {captureProbes,halos,lighting,voxelize,bakeGI,applyGI} from './light.js'
import {road,drainage} from './road.js'
import {backdrop,litter} from './backdrop.js'
import {film} from './film.js'
import {walk} from './walk.js'
import {gpuSky} from './gpu-sky.js'
import {gpuFilm} from './gpu-film.js'
import {gpuRoad} from './gpu-road.js'
import {gpuInstances} from './gpu-instances.js'
import {gpuGI,attachGI} from './gpu-gi.js'

const status=document.getElementById('status'),boot=document.getElementById('boot')
const tick=()=>new Promise(r=>requestAnimationFrame(r))
const params=new URLSearchParams(location.search)
const gpuModules={sky:gpuSky,PMREMGenerator,CubeRenderTarget}
const requested=params.get('renderer')
const quality=params.get('quality')

// Change resolution only on sustained frame pressure. Long loading frames,
// tab switching and short-lived shader compilation spikes don't count.
function resolution(resize){
  let scale=quality==='low'?.65:1,elapsed=0,count=0
  function apply(){resize(scale)}
  apply()
  return {apply,sample(dt){
    if(quality==='high'||quality==='low'||document.hidden||dt>.2)return
    elapsed+=dt;count++
    if(elapsed<2.5)return
    const fps=count/elapsed
    const next=fps<43?Math.max(.65,scale-.12):fps>57?Math.min(1,scale+.055):scale
    count=elapsed=0
    if(next!==scale){scale=next;apply()}
  }}
}

async function start(gpu){
  const options={powerPreference:'high-performance',antialias:false,alpha:false}
  const renderer=gpu?new WebGPURenderer(options):new T.WebGLRenderer(options)
  const lifetime=new AbortController(),{signal}=lifetime
  let stopped=false
  function recover(error){
    if(stopped)return
    stopped=true;lifetime.abort()
    renderer.domElement.remove()
    delete document.documentElement.dataset.renderer
    try{renderer.dispose()}catch{}
    boot.style.opacity=1
    if(gpu){
      console.warn('WebGPU initialization or rendering failed. Using WebGL 2.',error)
      status.textContent='正在切换到 WebGL 2…'
      start(false).catch(report)
    }else report(error)
  }
  try{
    if(gpu){
      await renderer.init()
      if(!renderer.backend.isWebGPUBackend)throw Error('No WebGPU adapter')
      renderer.onDeviceLost=info=>recover(info)
      renderer.backend.device.addEventListener('uncapturederror',event=>recover(event.error),{signal})
    }
    const backend=gpu?'webgpu':'webgl2'
    document.body.appendChild(renderer.domElement)
    const label=(gpu?'WebGPU':'WebGL 2')+' · r'+T.REVISION
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.06,300)
    camera.coordinateSystem=renderer.coordinateSystem
    camera.updateProjectionMatrix()
    const ctx=makeWorld(scene)
    const manager=new T.LoadingManager()
    if(window.embeddedAssets)manager.setURLModifier(url=>window.embeddedAssets[url]||url)
    const loader=new T.TextureLoader(manager),maps={}
    ctx.loader=loader
    const ready=new Promise((resolve,reject)=>{
      manager.onLoad=resolve
      manager.onError=url=>reject(Error('素材读取失败 '+url.slice(0,96)))
    })
    const sky=loader.load('./assets/sky.png');sky.colorSpace=T.SRGBColorSpace
    for(const k of ['diff','nor_gl','rough'])maps[k]=loader.load('./assets/'+k+'.jpg')
    maps.diff.colorSpace=T.SRGBColorSpace
    houses(ctx);props(ctx);drainage(ctx,maps.rough);vegetation(ctx);backdrop(ctx,maps.diff);litter(ctx)
    status.textContent='正在计算间接光…';await tick()
    if(stopped)return
    const grid=voxelize(ctx)
    const boxes=gpu?[]:null
    batch(scene,boxes)
    const instances=gpu?gpuInstances(scene,renderer,boxes):null
    if(boxes)boxes.length=0
    const gi=gpu?gpuGI(renderer,grid):null
    if(gpu)attachGI(renderer,scene,gi.texture)
    else applyGI(scene,bakeGI(grid))
    await ready
    if(stopped)return
    status.textContent='正在点亮街灯…';await tick()
    if(stopped)return
    const api=gpu?gpuModules:null
    const updateLights=lighting(ctx,renderer,sky,api)
    captureProbes(ctx,renderer,updateLights,api)
    const street=gpu?gpuRoad(ctx,maps,renderer):road(ctx,maps)
    const scatter=halos(ctx)
    const player=walk(camera,ctx.center,renderer.domElement,signal,label)
    const post=(gpu?gpuFilm:film)(renderer,scene,camera)
    const sizing=resolution(scale=>{
      const dpr=Math.min(devicePixelRatio,Math.sqrt(2300000/(innerWidth*innerHeight)))*scale
      const w=Math.max(1,Math.ceil(innerWidth*dpr)),h=Math.max(1,Math.ceil(innerHeight*dpr))
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
      post.resize(w,h);street.resize(w,h)
    })
    addEventListener('resize',sizing.apply,{signal})
    let last=performance.now(),frame=0
    renderer.info.autoReset=false
    function render(){
      if(stopped)return
      try{
        const t=performance.now(),seconds=t*.001,dt=Math.min(.085,(t-last)*.001)
        if(frame>30)sizing.sample((t-last)*.001)
        last=t;renderer.info.reset()
        const daylight=gpu?1+.04*Math.sin(seconds*.21):1
        gi?.update(seconds,daylight)
        player.update(seconds,dt);updateLights(camera,daylight);street.update(camera);scatter(camera)
        instances?.update(camera)
        post.render(seconds,dt)
        if(++frame===3){
          boot.style.opacity=0;player.help()
          document.documentElement.dataset.renderer=backend
          console.log('ready',backend,'r'+T.REVISION,renderer.info.render.drawCalls??renderer.info.render.calls,renderer.info.render.triangles)
        }
        requestAnimationFrame(render)
      }catch(e){recover(e)}
    }
    if(import.meta.env.DEV)window.ame={camera,scene,renderer,ctx,instances}
    render()
  }catch(e){recover(e)}
}
function report(e){console.error(e);status.textContent=e.message}
start(requested!=='webgl' && !!navigator.gpu).catch(report)
