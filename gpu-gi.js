import * as G from 'three/webgpu'
import {Fn, wgslFn, texture3D, textureStore, instanceIndex, uniform, uint, uvec3,
  positionWorld,normalWorld,diffuseColor,materialEmissive,vec3,normalView,cameraViewMatrix,vec4} from 'three/tsl'

// Radiance leaving the first occupied voxel along each Fibonacci-sphere ray.
// The first dispatch gathers light from lit surfaces. Later ones add diffuse
// interreflection from the air cell immediately in front of the hit.
const gather=wgslFn(`
fn gather(p:vec3u, surface:texture_3d<f32>, lit:texture_3d<f32>, prev:texture_3d<f32>, daylight:f32, bounce:f32)->vec4f {
  let dim=vec3i(textureDimensions(surface));
  var sum=vec3f(0.);
  var sky=0.;
  for(var j=0;j<32;j++){
    let y=(f32(j)+.5)/16.-1.;
    let r=sqrt(1.-y*y);
    let a=f32(j)*2.399963;
    let ray=vec3f(r*cos(a),y,r*sin(a));
    var last=vec3i(p);
    var open=true;
    for(var i=1;i<=18;i++){
      let q=vec3i(p)+vec3i(round(ray*f32(i)));
      if(any(q<vec3i(0)) || any(q>=dim)){break;}
      let hit=textureLoad(surface,q,0);
      if(hit.a>.5){
        let light=textureLoad(lit,q,0).rgb;
        let indirect=textureLoad(prev,last,0);
        let skyColor=vec3f(.054,.072,.116)*indirect.w*daylight;
        sum+=light+hit.rgb*(vec3f(.036)*daylight+bounce*(indirect.rgb*.57+skyColor));
        open=false;
        break;
      }
      last=q;
    }
    if(open && y>0.){sky+=1.;}
  }
  return vec4f(sum/32.,sky/16.);
}`)

export function gpuGI(renderer,{X,Y,Z,N,albedo,solid,flux}){
  function data(rgb,mask){
    const a=new Uint16Array(N*4)
    for(let i=0;i<N;i++){
      for(let c=0;c<3;c++)a[4*i+c]=G.DataUtils.toHalfFloat(rgb[3*i+c])
      if(mask?.[i])a[4*i+3]=0x3c00
    }
    const t=new G.Data3DTexture(a,X,Y,Z)
    t.type=G.HalfFloatType;t.needsUpdate=true
    return texture3D(t)
  }
  const surface=data(albedo,solid),lit=data(flux)
  const volume=()=>{const t=new G.Storage3DTexture(X,Y,Z);t.type=G.HalfFloatType;return t}
  const first=volume(),result=volume()
  const daylight=uniform(1),slice=uniform(0,'uint')
  const dispatch=(src,dst,bounce,partial=false)=>Fn(()=>{
    const i=instanceIndex
    const z=i.div(uint(X*Y))
    const p=uvec3(i.mod(uint(X)),i.div(uint(X)).mod(uint(Y)),partial?z.add(slice):z)
    const irradiance=gather(p,surface,lit,src,daylight,bounce)
    textureStore(dst,p,irradiance).toWriteOnly()
  })().compute(partial?N/8:N)
  const direct=dispatch(lit,first,0)
  const indirect=dispatch(texture3D(first),result,1)
  renderer.compute(direct);renderer.compute(indirect)
  // Refresh a slice at a time as cloud cover changes. Two separate
  // dispatches keep all storage reads and writes on different textures.
  const refresh=dispatch(texture3D(result),first,1,true)
  const refine=dispatch(texture3D(first),result,1,true)
  let offset=0,last=0
  return {texture:result,update(t,light){
    if(t-last<.11)return
    last=t;daylight.value=light;slice.value=offset
    renderer.compute(refresh);renderer.compute(refine)
    offset=(offset+Z/8)%Z
  }}
}

export function attachGI(renderer,scene,volume){
  const seen=new Map()
  const point=positionWorld.add(normalWorld.mul(.54))
  const uvw=point.mul(2).add(vec3(24,1,204)).div(vec3(48,23,248))
  const field=texture3D(volume,uvw)
  scene.traverse(o=>{
    const m=o.material
    if(!m?.isMeshStandardMaterial)return
    o.receiveShadow=true
    if(!seen.has(m)){
      const node=renderer.library.fromMaterial(m)
      node.aoNode=field.a.mul(.8).add(.25).min(1)
      node.emissiveNode=materialEmissive.add(diffuseColor.rgb.mul(field.rgb).mul(.68))
      if(m.alphaTest>0 && m.vertexColors){
        const up=cameraViewMatrix.mul(vec4(0,1,0,0)).xyz
        node.normalNode=normalView.mul(.63).add(up.mul(.76)).normalize()
        node.roughness=.85
      }
      seen.set(m,node)
    }
    o.material=seen.get(m)
  })
}
