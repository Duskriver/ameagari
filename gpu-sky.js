import { BackSide, BoxGeometry, Data3DTexture, LinearFilter, Mesh, NodeMaterial, RedFormat, RepeatWrapping } from 'three/webgpu'
import { cameraProjectionMatrix, cameraViewMatrix, positionGeometry, sampler, texture, texture3D, time, varying, vec4, wgslFn } from 'three/tsl'

// Tileable 256 KiB density volume. Bake the four broad octaves once so each
// march step requires only a trilinear sample and a probe towards the sun.
function vapourVolume() {
  const size=64
  const field=new Float32Array(size**3)
  let seed=78361
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const mix=(a,b,t)=>a+(b-a)*t
  for(let n=4;n<=32;n*=2){
    const data=Float32Array.from({length:n**3},random)
    const weight=.52*(4/n)**.83
    const lo=[],hi=[],fade=[]
    for(let i=0;i<size;i++){
      const v=i*n/size,t=v-Math.floor(v)
      lo.push(Math.floor(v));hi.push((Math.floor(v)+1)%n)
      fade.push(t*t*(3-2*t))
    }
    for(let z=0,k=0;z<size;z++)for(let y=0;y<size;y++){
      const a=(lo[z]*n+lo[y])*n, b=(lo[z]*n+hi[y])*n
      const c=(hi[z]*n+lo[y])*n, d=(hi[z]*n+hi[y])*n
      for(let x=0;x<size;x++,k++){
        const i=lo[x],j=hi[x],t=fade[x]
        const near=mix(mix(data[a+i],data[a+j],t),mix(data[b+i],data[b+j],t),fade[y])
        const far=mix(mix(data[c+i],data[c+j],t),mix(data[d+i],data[d+j],t),fade[y])
        field[k]+=weight*(mix(near,far,fade[z])-.5)
      }
    }
  }
  const map=new Data3DTexture(Uint8Array.from(field,x=>Math.min(255,Math.max(0,128+x*255))),size,size,size)
  map.format=RedFormat
  map.minFilter=map.magFilter=LinearFilter
  map.wrapS=map.wrapT=map.wrapR=RepeatWrapping
  map.needsUpdate=true
  return map
}

const skyRadiance=wgslFn(`
fn skyRadiance(ray: vec3f, clouds: texture_2d<f32>, skyFilter: sampler, vapour: texture_3d<f32>, fogFilter: sampler, seconds: f32) -> vec4f {
  let d=normalize(ray);
  let el=asin(clamp(d.y,-1.,1.));
  let radius2=dot(d.xz,d.xz);
  let a=atan2(d.x,select(-d.z,1.,radius2<1e-8));

  // Crossfade the ends of each panorama and differentiate the continuous
  // longitude, not the wrapped UV. Fade to blue before the zenith.
  let scaleU=.405;
  let span=6.28318530718*scaleU/3.;
  let u=fract((.565+a*scaleU)/span)*span;
  let blend=smoothstep(0.,1.-span,u);
  let side=1.-smoothstep(.25,.84,-d.z);
  let v=el*(1.34+side*(.12+.14*d.x))-.024;
  let gradA=vec2f(-d.z,d.x)*scaleU/max(radius2,1e-6);
  let dx=vec2f(dot(gradA,dpdx(d.xz)),dpdx(v));
  let dy=vec2f(dot(gradA,dpdy(d.xz)),dpdy(v));
  var c=textureSampleGrad(clouds,skyFilter,vec2f(u,v),dx,dy).rgb;
  if(blend<1.){
    c=mix(textureSampleGrad(clouds,skyFilter,vec2f(u+span,v),dx,dy).rgb,c,blend);
  }
  c=mix(c,vec3f(.003,.022,.135),smoothstep(.74,.99,v));
  c=mix(vec3f(.62,.22,.16),c,smoothstep(-.024,.05,v));
  c*=mix(vec3f(.62,.93,1.35),vec3f(1.12,.93,.97),smoothstep(.2,1.,-d.z));
  c+=vec3f(.009,.028,.105)*smoothstep(.03,.6,el);
  let sun=vec3f(-.08,.043,-.995);
  c+=vec3f(3.5,1.05,.15)*exp(-8.*length(d-sun));
  c=mix(c,vec3f(.024,.063,.17),smoothstep(.54,1.27,el));
  c=mix(vec3f(.05,.064,.11),c,smoothstep(-.18,.0,el));

  // Low, broken cloud moving in front of the distant storm tower. Distances
  // in kilometres. Integrate single scattering front-to-back using the
  // density upstream towards the sun to estimate local light extinction.
  if(d.y>.12){
    let wind=vec3f(.003,0.,-.0012)*seconds;
    // Share the two finest octaves across the thin layer. Sampling them
    // at widely spaced march points would alias into radial streaks.
    let sheet=(d*(1.22/d.y)-wind)*.34;
    let fine=.6*textureSampleLevel(vapour,fogFilter,sheet*5.6,0.).r
            +.4*textureSampleLevel(vapour,fogFilter,sheet*21.0,0.).r;
    let stride=.032/d.y;
    let phase=pow(max(0.,dot(d,sun)),5.);
    let amber=vec3f(.91,.35,.19)*(.29+.69*phase);
    let sunward=sun*.052;
    var transmission=1.;
    var scattered=vec3f(0.);
    for(var i=0;i<10;i++){
      let height=(f32(i)+.5)*.1;
      let samplePoint=(d*((1.06+.32*height)/d.y)-wind)*vec3f(.34,.53,.34);
      let broad=textureSampleLevel(vapour,fogFilter,samplePoint,0.).r;
      let edge=abs(height-.5);
      let density=smoothstep(.52,.65,broad+.44*(fine-.5)-edge*edge*.83);
      let sunDensity=textureSampleLevel(vapour,fogFilter,samplePoint+sunward,0.).r;
      let direct=exp(-10.*max(0.,sunDensity-.44));
      let skyLight=vec3f(.105,.094,.215)*(.68+.64*height);
      let extinction=1.-exp(-density*stride*3.1);
      scattered+=transmission*extinction*(skyLight+amber*direct);
      transmission*=1.-extinction;
    }
    c=mix(c,scattered+c*transmission,smoothstep(.12,.54,d.y)*.86);
  }
  return vec4f(c,1.);
}`)

export function gpuSky(skyImage) {
  const map=texture(skyImage)
  const vapour=texture3D(vapourVolume())
  const material=new NodeMaterial()
  material.side=BackSide
  material.fog=false
  material.depthWrite=false
  // A direction (w=0) eliminates camera translation for the street, reflected
  // view and probe captures. Put each face at the far depth for early Z.
  const clip=cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(positionGeometry,0)))
  material.vertexNode=vec4(clip.xy,clip.w,clip.w)
  material.fragmentNode=skyRadiance(varying(positionGeometry),map,sampler(map),vapour,sampler(vapour),time)
  const sky=new Mesh(new BoxGeometry(2,2,2),material)
  sky.frustumCulled=false
  sky.renderOrder=10000
  return sky
}
