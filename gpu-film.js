// WebGPU HDR pipeline. History stores linear RGB and eye-space distance in A.
// The static street needs only camera motion for reprojection.
import { ColorManagement, DepthTexture, FloatType, HalfFloatType, Matrix4,
  NodeMaterial, NoToneMapping, QuadMesh, RenderTarget, Vector4 } from 'three/webgpu'
import { texture, uniform, uv, wgslFn } from 'three/tsl'

const resolveFrame=wgslFn(`
fn temporalResolve(st:vec2f, source:texture_2d<f32>, zMap:texture_depth_2d,
    last:texture_2d<f32>, linearSampler:sampler, reprojection:mat4x4f,
    lens:vec4f, frame:f32) -> vec4f {
  let size=vec2i(textureDimensions(source));
  let pixel=clamp(vec2i(st*vec2f(size)), vec2i(0), size-1);
  let raw=textureLoad(zMap,pixel,0);
  let eye=lens.z/mix(1.,lens.w,raw);
  let center=textureLoad(source,pixel,0).rgb;
  let shade=contactOcclusion(pixel,size,zMap,lens,frame,eye);
  let current=center*shade;
  // Undo the perspective divide first. The previous clip W then has the
  // same metric units as the saved linear depth, even far from the camera.
  let projected=reprojection*(vec4f(st*vec2f(2.,-2.)+vec2f(-1.,1.),raw,1.)*eye);
  let oldUV=projected.xy/projected.w*vec2f(.5,-.5)+.5;
  if(frame<.5 || projected.w<=0. || any(oldUV<vec2f(0.)) || any(oldUV>vec2f(1.))){
    return vec4f(current,eye);
  }

  // Disocclusions, silhouettes and changing mirror highlights must not trail.
  let history=textureSampleLevel(last,linearSampler,oldUV,0.);
  let delta=abs(history.a-projected.w)/max(projected.w,.1);
  let motion=length((oldUV-st)*vec2f(size));
  // With a stationary camera a depth change is often subpixel coverage
  // (e.g. a power line against the sky). Keep it until the view moves.
  let valid=1.-smoothstep(.012,.08,delta)*smoothstep(.03,.65,motion);
  let keep=mix(.85,.23,smoothstep(.2,12.,motion))*valid;
  var lo=center;
  var hi=center;
  for(var i=0;i<4;i++){
    let offsets=array<vec2i,4>(vec2i(1,0),vec2i(-1,0),vec2i(0,1),vec2i(0,-1));
    let q=clamp(pixel+offsets[i],vec2i(0),size-1);
    let neighbor=textureLoad(source,q,0).rgb;
    lo=min(lo,neighbor);
    hi=max(hi,neighbor);
  }
  let slack=.006+.065*center;
  let past=clamp(history.rgb,max(vec3f(0.),lo*shade-slack),hi*shade+slack);
  return vec4f(mix(current,past,keep),eye);
}

fn atPixel(p:vec2i, size:vec2i, zMap:texture_depth_2d, lens:vec4f) -> vec3f {
  let raw=textureLoad(zMap,p,0);
  let eye=lens.z/mix(1.,lens.w,raw);
  let xy=((vec2f(p)+.5)/vec2f(size)*2.-1.)*lens.xy;
  return vec3f(xy.x,-xy.y,-1.)*eye;
}

fn contactOcclusion(p:vec2i,size:vec2i,zMap:texture_depth_2d,
    lens:vec4f,frame:f32,eye:f32) -> f32 {
  if(eye>40. || any(p<vec2i(1)) || any(p>=size-1)){return 1.;}
  // Reconstruct from adjacent depth texels before applying lens distortion.
  let pos=atPixel(p,size,zMap,lens);
  let left=pos-atPixel(p-vec2i(1,0),size,zMap,lens);
  let right=atPixel(p+vec2i(1,0),size,zMap,lens)-pos;
  let down=pos-atPixel(p+vec2i(0,1),size,zMap,lens);
  let up=atPixel(p-vec2i(0,1),size,zMap,lens)-pos;
  let dx=select(right,left,abs(left.z)<abs(right.z));
  let dy=select(up,down,abs(down.z)<abs(up.z));
  let n=normalize(cross(dx,dy));
  let radius=min(.105,.21/eye)*vec2f(size)/lens.xy;
  let angle=6.283185*fract(52.982*fract(dot(vec2f(p),vec2f(.06711056,.00583715)))+.375*frame);
  var dir=vec2f(cos(angle),sin(angle));
  var occ=0.;
  for(var i=0;i<8;i++){
    let q=p+vec2i(round(dir*radius*((.18+f32(i))*.125)));
    dir=mat2x2f(-.737394,.675463,-.675463,-.737394)*dir;
    if(any(q<vec2i(0)) || any(q>=size)){continue;}
    let d=atPixel(q,size,zMap,lens)-pos;
    let r=length(d);
    occ+=max(0.,(dot(n,d)-.0011)/(r+.0005)-.09)*(1.-smoothstep(.02,.53,r));
  }
  return clamp(1.-occ*.2175,.44,1.);
}`)

const downsample=wgslFn(`
fn extractGlow(st:vec2f, source:texture_2d<f32>, linearSampler:sampler) -> vec4f {
  let px=1./vec2f(textureDimensions(source));
  var c=vec3f(0.);
  for(var i=0;i<4;i++){
    let off=vec2f(f32((i&1)*2-1),f32((i&2)-1));
    c+=textureSampleLevel(source,linearSampler,st+off*px,0.).rgb*.25;
  }
  let l=dot(c,vec3f(.22,.68,.1));
  return vec4f(min(c,vec3f(8.))*smoothstep(.32,1.38,l),log(max(.008,l)));
}`)

const blur=wgslFn(`
fn spreadGlow(st:vec2f, source:texture_2d<f32>, linearSampler:sampler) -> vec4f {
  let px=1./vec2f(textureDimensions(source));
  var c=vec4f(0.);
  var dir=vec2f(1.,0.);
  for(var i=0;i<16;i++){
    c+=textureSampleLevel(source,linearSampler,st+dir*sqrt(f32(i)+.2)*px*1.8,0.)/16.;
    dir=mat2x2f(-.737394,.675463,-.675463,-.737394)*dir;
  }
  return c;
}`)

const adapt=wgslFn(`
fn adaptExposure(source:texture_2d<f32>,linearSampler:sampler,last:texture_2d<f32>,dt:f32) -> vec4f {
  var avg=0.;
  for(var i=0;i<64;i++){
    let q=(vec2f(f32(i%8),f32(i/8))+.5)/8.;
    avg+=textureSampleLevel(source,linearSampler,q,0.).a/64.;
  }
  let e=clamp(.9*pow(.128/exp(avg),.44),.61,1.77);
  let old=textureLoad(last,vec2i(0),0).r;
  let value=select(mix(old,e,1.-exp(-dt*1.55)),e,old<.01);
  return vec4f(vec3f(value),1.);
}`)

const finish=wgslFn(`
fn filmGrade(st:vec2f,source:texture_2d<f32>,linearSampler:sampler,
    bloom:texture_2d<f32>,narrow:texture_2d<f32>,exposure:texture_2d<f32>,clock:f32) -> vec4f {
  let p=st*2.-1.;
  let r=dot(p,p);
  let uv=.5+.5*p*(.954+.023*r);
  let size=vec2f(textureDimensions(source));
  let px=1./size;
  let rgb=textureSampleLevel(source,linearSampler,uv,0.).rgb;
  let red=textureSampleLevel(source,linearSampler,uv+px*p*.82,0.).r;
  let blue=textureSampleLevel(source,linearSampler,uv-px*p*.82,0.).b;
  var c=mix(rgb,vec3f(red,rgb.g,blue),.34*r);
  var glow=textureSampleLevel(narrow,linearSampler,uv,0.).rgb*.07+
           textureSampleLevel(bloom,linearSampler,uv,0.).rgb*.21;
  for(var i=0;i<4;i++){
    let dir=vec2f(f32((i&1)*2-1),f32((i&2)-1));
    glow+=textureSampleLevel(bloom,linearSampler,uv+dir*px*22.,0.).rgb*.026;
  }
  c=(c+glow)*textureLoad(exposure,vec2i(0),0).r*(1.-.148*r)*.84;
  c=saturate(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14));
  c=pow(c,vec3f(.4545))*vec3f(.968,.991,1.024)+vec3f(.011,.014,.026);
  // Decorrelate the grain from the render scale and the optical distortion.
  let pos=vec2u(st*size*2.);
  var seed=(pos.x*1597334677u) ^ (pos.y*3812015801u) ^ (u32(fract(clock)*65535.)*2798796415u);
  seed=(seed^(seed>>16u))*2246822519u;
  seed=(seed^(seed>>13u))*3266489917u;
  let grain=f32(seed^(seed>>16u))*(1./4294967296.)-.5;
  return vec4f(c+grain*.031,1.);
}`)

// Zero-mean, eight-frame subpixel sequence.
const jitter=[[0,-3],[-2,1],[2,-1],[-3,3],[1,-2],[-1,2],[3,0],[-4,-4]]

export function gpuFilm(renderer,scene,camera){
  const make=()=>new RenderTarget(1,1,{type:HalfFloatType,depthBuffer:false})
  const sceneHDR=new RenderTarget(1,1,{
    type:HalfFloatType,depthTexture:new DepthTexture(1,1,FloatType)
  })
  const history=[make(),make()],meter=[make(),make()],small=make(),soft=make()
  const lens=uniform(new Vector4()),time=uniform(0),delta=uniform(0),frame=uniform(0)
  const reprojection=uniform(new Matrix4()),previousVP=new Matrix4(),vp=new Matrix4()
  const source=texture(sceneHDR.texture),depth=texture(sceneHDR.depthTexture)
  const narrow=texture(small.texture),bloom=texture(soft.texture)
  const quad=new QuadMesh()
  const material=(name,fragmentNode)=>{
    const m=new NodeMaterial()
    m.name=name;m.fragmentNode=fragmentNode;m.depthWrite=m.depthTest=m.fog=false
    return m
  }
  const spreads=material('Glow diffusion',blur(uv(),narrow,narrow))
  // Static bind groups for both ping-pong directions.
  const passes=history.map((target,i)=>{
    const resolved=texture(target.texture)
    const prior=texture(history[1-i].texture)
    return {
      temporal:material('Temporal AA + AO',resolveFrame(uv(),source,depth,prior,prior,reprojection,lens,frame)),
      extract:material('Highlights + log luminance',downsample(uv(),resolved,resolved)),
      adapt:material('Eye adaptation',adapt(bloom,bloom,texture(meter[1-i].texture),delta)),
      finish:material('Film response',finish(uv(),resolved,resolved,bloom,narrow,texture(meter[i].texture),time))
    }
  })
  function draw(m,target){
    renderer.setRenderTarget(target)
    quad.material=m;quad.render(renderer)
  }
  let index=0
  return {
    resize(w,h){
      index=0
      sceneHDR.setSize(w,h)
      for(const t of history)t.setSize(w,h)
      for(const t of [small,soft])t.setSize(Math.ceil(w/4),Math.ceil(h/4))
      renderer.initRenderTarget(history[1])
      renderer.initRenderTarget(meter[1])
      const f=Math.tan(camera.fov*Math.PI/360)
      lens.value.set(f*camera.aspect,f,camera.near,camera.near/camera.far)
    },
    render(t,dt){
      const slot=index%2,pass=passes[slot],offset=jitter[index%8]
      camera.updateMatrixWorld()
      const proj=camera.projectionMatrix,m=proj.elements
      vp.multiplyMatrices(proj,camera.matrixWorldInverse)
      reprojection.value.copy(vp).invert().premultiply(previousVP)
      previousVP.copy(vp)
      time.value=t;delta.value=dt;frame.value=index===0?0:1+index%8
      const x=m[8],y=m[9]
      m[8]+=(offset[0]+.5)/4/sceneHDR.width
      m[9]+=(offset[1]+.5)/4/sceneHDR.height
      camera.projectionMatrixInverse.copy(proj).invert()
      renderer.setRenderTarget(sceneHDR)
      try{renderer.render(scene,camera)}
      finally{
        m[8]=x;m[9]=y
        camera.projectionMatrixInverse.copy(proj).invert()
      }
      draw(pass.temporal,history[slot])
      draw(pass.extract,small)
      draw(spreads,soft)
      draw(pass.adapt,meter[slot])
      // Final shader already writes display values, including grain after tone mapping.
      const colorSpace=renderer.outputColorSpace,tone=renderer.toneMapping
      renderer.outputColorSpace=ColorManagement.workingColorSpace
      renderer.toneMapping=NoToneMapping
      try{draw(pass.finish,null)}
      finally{renderer.outputColorSpace=colorSpace;renderer.toneMapping=tone}
      index++
    }
  }
}
