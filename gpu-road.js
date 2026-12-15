import {Mesh,MeshBasicNodeMaterial,Vector2} from 'three/webgpu'
import {
  Fn,Loop,abs,cameraPosition,clamp,dot,exp,float,fract,length,max,mix,
  normalize,positionWorld,reflector,screenUV,smoothstep,texture,uniformArray,
  uv,vec2,vec3,vec4
} from 'three/tsl'
import {prepareRoad,roadLightCount} from './road.js'

// Named TSL functions avoid inlining four hashes at every noise sample.
const hash=Fn(([p])=>{
  const q=fract(p.xyx.mul(.1031)).toVar()
  q.addAssign(dot(q,q.yzx.add(33.33)))
  return fract(q.x.add(q.y).mul(q.z))
}).setLayout({name:'asphaltHash',type:'float',inputs:[{name:'p',type:'vec2'}]})

const noise=Fn(([p])=>{
  const i=p.floor(), f=fract(p)
  const t=f.mul(f).mul(f.mul(-2).add(3))
  return mix(
    mix(hash(i),hash(i.add(vec2(1,0))),t.x),
    mix(hash(i.add(vec2(0,1))),hash(i.add(1)),t.x),t.y
  )
}).setLayout({name:'asphaltNoise',type:'float',inputs:[{name:'p',type:'vec2'}]})

const fbm=Fn(([p])=>{
  let xy=p
  const height=float(0).toVar()
  for(const weight of [.51,.25,.125,.075,.04]){
    height.addAssign(noise(xy).mul(weight))
    xy=xy.mul(1.67).add(xy.yx.mul(vec2(-1.25,1.25))).toVar()
  }
  return height
}).setLayout({name:'asphaltHeight',type:'float',inputs:[{name:'p',type:'vec2'}]})

export function gpuRoad(ctx,maps,renderer){
  const {geometry,sources,radiance,update}=prepareRoad(ctx,maps)
  const source=uniformArray(sources,'vec4'), light=uniformArray(radiance,'vec4')
  const mirror=reflector({resolutionScale:.66,samples:0,bounces:false})
  const surface=new MeshBasicNodeMaterial({fog:false})
  surface.name='Wet asphalt'
  surface.fragmentNode=Fn(()=>{
    const toEye=cameraPosition.sub(positionWorld)
    const dist=length(toEye).toVar()
    const view=toEye.div(dist).toVar()
    const p=positionWorld.xz
    const st=p.mul(.236)
    const base=texture(maps.diff,st).rgb.toVar()
    const normal=texture(maps.nor_gl,st).rg.mul(2).sub(1).toVar()
    const rough=texture(maps.rough,st).r.toVar()
    const grit=clamp(dot(base,vec3(3.5)).add(float(.56).sub(rough).mul(1.6)),.08,1.9)
    const rim=smoothstep(.37,.5,abs(uv().x.sub(.5)))
    const height=fbm(p.mul(vec2(1.22,.75))).mul(.72).add(fbm(p.mul(3.5)).mul(.28))
      .sub(grit.mul(.035)).add(rim.mul(.08)).toVar()
    const wet=smoothstep(.23,.59,height), pool=smoothstep(.525,.55,height)
    const fres=max(view.y,0).oneMinus().pow(3)
    const ripple=vec2(noise(p.mul(12)),noise(p.mul(33))).sub(.5)
    const distortion=normal.mul(.15).add(ripple.mul(.016)).mul(pool.mul(.976).oneMinus()).add(ripple.mul(.0012))

    // ReflectorNode mirrors X. WebGPU screen UVs have the vertical axis
    // reversed relative to the WebGL projected reflection texture.
    const q=screenUV.flipX().add(distortion.mul(vec2(.72,-1.65))).toVar()
    const blur=mix(.008,.00038,pool).mul(rough.add(.37)).toVar()
    const reflection=mirror.sample(q).rgb.mul(.36).toVar()
    for(let i=0;i<8;i++){
      const r=Math.sqrt(i+.5), a=i*2.4
      const offset=vec2(r*Math.cos(a),-2.5*r*Math.sin(a)).mul(blur)
      reflection.addAssign(mirror.sample(q.add(offset)).rgb.mul(.08))
    }
    const reflectance=mix(fres.mul(.29).add(.065),fres.mul(.61).add(.31),pool)
      .mul(mix(.17,1,wet)).mul(mix(grit.mul(.56).add(.38),1,pool))
    const color=base.mul(mix(.67,.23,wet)).mul(vec3(.5,.64,1)).mul(rim.mul(.55).oneMinus())
      .add(reflection.mul(reflectance)).toVar()

    // Anisotropic highlights break into ribbons on aggregate between puddles.
    const width=wet.oneMinus().mul(.065).add(.032).add(rough.mul(.03))
    const facets=normal.mul(.17).add(vec2(noise(p.mul(27)),noise(p.mul(51))).mul(.018).sub(.009))
      .mul(pool.mul(.86).oneMinus()).toVar()
    const broken=mix(.12,1,smoothstep(.28,.57,height.add(noise(p.mul(vec2(73,104))).sub(.5).mul(.14))))
    const strength=broken.mul(grit.mul(1.4).add(.76)).mul(wet.mul(.92).add(.08)).mul(fres.mul(3).add(.42)).toVar()
    Loop(roadLightCount,({i})=>{
      const emitter=source.element(i), lamp=light.element(i)
      const ray=emitter.xyz.sub(positionWorld)
      const r2=dot(ray,ray)
      const l=normalize(ray)
      const atten=max(0,r2.div(lamp.w.mul(lamp.w)).oneMinus())
      color.addAssign(base.mul(lamp.rgb).mul(atten.mul(atten).mul(.17).mul(l.y).div(r2.add(.2))))
      const h=normalize(view.add(l))
      const axis=vec2(dot(h.xz,vec2(view.z.negate(),view.x)),dot(h.xz,view.xz))
        .add(facets).div(vec2(.53,1.92).mul(width))
      const lobe=dot(axis,axis).add(1)
      color.addAssign(lamp.rgb.mul(strength).mul(emitter.w).div(lobe.mul(lobe).mul(r2.add(1))))
    })
    return vec4(mix(vec3(.235,.24,.36),color,exp(dist.mul(dist).mul(-.00015))),1)
  })()
  const road=new Mesh(geometry,surface)
  road.rotation.x=-Math.PI*.5
  road.add(mirror.target)
  ctx.scene.add(road)
  // ReflectorNode handles the oblique camera just before the road is drawn,
  // with one shared HDR capture for all nine taps. The scale it accepts is
  // relative to the drawing buffer, which can differ from the HDR viewport.
  const buffer=new Vector2()
  return {
    update,
    resize(w,h){
      renderer.getDrawingBufferSize(buffer)
      mirror.reflector.resolutionScale=.66*Math.min(w/Math.max(1,buffer.x),h/Math.max(1,buffer.y))
    },
    reflect(){}
  }
}
