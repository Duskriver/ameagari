import * as T from 'three'

// Radiance volume in 50 cm cells. Trace short diffuse rays to lit secondary
// surfaces and the sky, and trilinearly sample this field in the PBR shader.
export function voxelize({scene,lights}){
  const X=48,Y=23,Z=248,N=X*Y*Z
  const solid=new Uint8Array(N),albedo=new Float32Array(3*N),flux=new Float32Array(3*N)
  const idx=(x,y,z)=>x+X*(y+Y*z)
  const bounds=new T.Box3()
  scene.updateMatrixWorld()
  for(let i=0;i<N;i++)if(Math.floor(i/X)%Y===0){solid[i]=1;albedo.fill(.075,i*3,i*3+3)}
  scene.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.userData.batched||o.isInstancedMesh)return
    const g=o.geometry
    if(g.type==='TubeGeometry')return
    if(!g.boundingBox)g.computeBoundingBox()
    bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
    const a=bounds.min,b=bounds.max
    if((b.x-a.x)*(b.y-a.y)+(b.y-a.y)*(b.z-a.z)+(b.z-a.z)*(b.x-a.x)<.55||b.z-a.z>20)return
    const c=o.material.color
    if(!c)return
    for(let z=Math.max(0,Math.floor(a.z*2+204));z<=Math.min(Z-1,b.z*2+204);z++)
    for(let y=Math.max(1,Math.floor(a.y*2+1));y<=Math.min(Y-1,b.y*2+1);y++)
    for(let x=Math.max(0,Math.floor(a.x*2+24));x<=Math.min(X-1,b.x*2+24);x++){
      const n=idx(x,y,z);solid[n]=1
      albedo[3*n]=Math.min(.75,c.r);albedo[3*n+1]=Math.min(.75,c.g);albedo[3*n+2]=Math.min(.75,c.b)
    }
  })
  for(const l of lights){
    const c=l.color,px=l.position.x*2+24,py=l.position.y*2+1,pz=l.position.z*2+204,r=Math.min(l.range*2,13)
    for(let z=Math.max(0,Math.floor(pz-r));z<Math.min(Z,pz+r);z++)
    for(let y=Math.max(0,Math.floor(py-r));y<Math.min(Y,py+r);y++)
    for(let x=Math.max(0,Math.floor(px-r));x<Math.min(X,px+r);x++){
      const n=idx(x,y,z);if(!solid[n])continue
      const d=(x+.5-px)**2+(y+.5-py)**2+(z+.5-pz)**2
      const f=.29*l.power*Math.max(0,1-d/(r*r))/(.5+d*.25)
      flux[3*n]+=f*c.r*albedo[3*n];flux[3*n+1]+=f*c.g*albedo[3*n+1];flux[3*n+2]+=f*c.b*albedo[3*n+2]
    }
  }
  return {solid,albedo,flux,X,Y,Z,N,idx}
}
export function bakeGI({solid,albedo,flux,X,Y,Z,N,idx}){
  const field=new Float32Array(4*N)
  const paths=[]
  for(let i=0;i<32;i++){
    const y=(i+.5)/16-1,r=Math.sqrt(1-y*y),a=i*2.39996,path=[]
    for(let s=1;s<=18;s++)path.push(idx(Math.round(s*r*Math.cos(a)),Math.round(s*y),Math.round(s*r*Math.sin(a))))
    paths.push(path)
  }
  for(let z=1;z<Z-1;z++)for(let y=1;y<Y;y++)for(let x=1;x<X-1;x++){
    const n=idx(x,y,z)
    let sky=0
    for(let j=0;j<paths.length;j++){
      const path=paths[j];let hit=0
      for(let s=0;s<path.length;s++){
        const k=n+path[s]
        if(solid[k]){hit=k;break}
        if(y+(s+1)*((j+.5)/16-1)>=Y-.5)break
      }
      if(!hit){if(j>=16)sky+=1/16;continue}
      for(let c=0;c<3;c++)field[4*n+c]+=(flux[3*hit+c]+.048*albedo[3*hit+c])/32
    }
    field[4*n+3]=sky
  }
  const tex=new T.Data3DTexture(Uint16Array.from(field,T.DataUtils.toHalfFloat),X,Y,Z)
  tex.type=T.HalfFloatType;tex.format=T.RGBAFormat;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
  return tex
}

export function applyGI(scene,volume){
  const seen=new Set()
  scene.traverse(o=>{
    const m=o.material
    if(!m?.isMeshStandardMaterial||seen.has(m))return
    seen.add(m);o.receiveShadow=true
    const prev=m.onBeforeCompile
    m.onBeforeCompile=function(s,r){
      prev.call(this,s,r)
      s.vertexShader='varying vec3 giPosition;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        giPosition=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
      s.uniforms.bounceField={value:volume}
      s.fragmentShader='uniform highp sampler3D bounceField; varying vec3 giPosition;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        vec3 giPoint=giPosition+inverseTransformDirection(normal,viewMatrix)*.54;
        vec4 giIrradiance=texture(bounceField,(giPoint*2.+vec3(24,1,204))/vec3(48,23,248));
        float access=mix(.25,1.05,giIrradiance.w);
        reflectedLight.indirectDiffuse*=access;
        reflectedLight.indirectSpecular*=.4+.6*access;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*giIrradiance.rgb*.68;
      `)
    }
  })
}

function glSky(skyImage){
  const sky=new T.Mesh(new T.SphereGeometry(230,48,32),new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,uniforms:{clouds:{value:skyImage}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader:`varying vec3 dir; uniform sampler2D clouds;
      void main(){
        vec3 d=normalize(dir);
        float el=asin(clamp(d.y,-1.,1.));
        float radius2=dot(d.xz,d.xz);
        float a=radius2>1e-8?atan(d.x,-d.z):0.;

        // Three overlapping spans close the circle. Blend both sides of the
        // non-tileable photograph instead of stretching its outermost columns.
        const float scaleU=.405;
        const float span=6.28318530718*scaleU/3.;
        float u=mod(.565+a*scaleU,span);
        float blend=smoothstep(0.,1.-span,u);
        // Keep the sunset framing. Vary the height away from the street axis
        // and ease into the clear upper sky without dragging the last row up.
        float side=1.-smoothstep(.25,.84,-d.z);
        float v=el*(1.34+side*(.12+.14*d.x))-.024;

        // Differentiate the continuous longitude, not the wrap discontinuity.
        vec2 gradA=vec2(-d.z,d.x)*scaleU/max(radius2,1e-6);
        vec2 dx=vec2(dot(gradA,dFdx(d.xz)),dFdx(v));
        vec2 dy=vec2(dot(gradA,dFdy(d.xz)),dFdy(v));
        vec3 c=textureGrad(clouds,vec2(u,v),dx,dy).rgb;
        if(blend<1.) c=mix(textureGrad(clouds,vec2(u+span,v),dx,dy).rgb,c,blend);
        c=mix(c,vec3(.003,.022,.135),smoothstep(.74,.99,v));
        c=mix(vec3(.62,.22,.16),c,smoothstep(-.024,.05,v));
        c*=mix(vec3(.62,.93,1.35),vec3(1.12,.93,.97),smoothstep(.2,1.,-d.z));
        c+=vec3(.009,.028,.105)*smoothstep(.03,.6,el);
        c+=vec3(3.5,1.05,.15)*exp(-8.*length(d-vec3(-.08,.043,-.995)));
        c=mix(c,vec3(.024,.063,.17),smoothstep(.54,1.27,el));
        c=mix(vec3(.05,.064,.11),c,smoothstep(-.18,.0,el));
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.frustumCulled=false;sky.renderOrder=-100
  return sky
}
export function lighting(ctx,renderer,skyImage,gpu){
  const {scene,lights}=ctx
  const sky=gpu?gpu.sky(skyImage):glSky(skyImage)
  const dome=new T.Scene();dome.add(sky)
  const pmrem=new (gpu?.PMREMGenerator??T.PMREMGenerator)(renderer)
  const env=pmrem.fromScene(dome,.04,.1,400,{size:128})
  pmrem.dispose();scene.environment=env.texture;scene.environmentIntensity=.34
  scene.add(sky)
  scene.fog=new T.FogExp2(0x8586a4,.0122)
  const hemi=new T.HemisphereLight(0x90b7ff,0x8391b0,1.12)
  scene.add(hemi)
  const sun=new T.DirectionalLight(0xffc184,1.15)
  sun.position.set(-8,15,-63);sun.target.position.set(0,0,-24)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:24,bottom:-24,near:.3,far:104})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.042;sun.shadow.bias=-.00016
  scene.add(sun,sun.target)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  if(!gpu){renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true}
  // Streetlamp shades and foliage cast local shadows into the alley.
  for(const l of lights){
    if(l.type==='lamp'&&[-3,-14].includes(l.position.z)){
      const spot=new T.SpotLight(l.color,30,10,1.24,.59)
      spot.position.copy(l.position)
      spot.target.position.copy(l.position);spot.target.position.y=0
      spot.castShadow=true;spot.shadow.mapSize.set(1024,1024)
      spot.shadow.bias=-.00021;spot.shadow.normalBias=.026
      scene.add(spot,spot.target);l.shaded=true
    }
    if(l.type==='car'){
      const beam=new T.SpotLight(l.color,10,12,.55,.72)
      beam.position.copy(l.position)
      beam.target.position.copy(l.position);beam.target.position.z+=6;beam.target.position.y=.08
      scene.add(beam,beam.target)
    }
  }
  if(gpu) for(const light of scene.children){
    if(light.isLight && light.castShadow){
      light.shadow.autoUpdate=false;light.shadow.needsUpdate=true
    }
  }
  const pool=Array.from({length:10},()=>{const l=new T.PointLight();scene.add(l);return l})
  return (camera,daylight=1)=>{
    hemi.intensity=1.12*daylight;sun.intensity=1.15*daylight
    for(const l of lights)l.score=l.power/(4+l.position.distanceToSquared(camera.position))
    lights.sort((a,b)=>b.score-a.score)
    pool.forEach((p,i)=>{
      const l=lights[i];if(!l){p.intensity=0;return}
      p.position.copy(l.position);p.color.copy(l.color);p.distance=l.range;p.intensity=T.MathUtils.smoothstep(l.score,lights[10].score,lights[10].score*1.32)*l.power*(l.shaded?.129:l.type==='lamp'?.48:l.type==='car'?.034:.52)
    })
  }
}

// Scattered light around small bright emitters. The depth test occludes halos.
export function halos({scene,lights}){
  const g=document.createElement('canvas');g.width=g.height=256
  const ctx=g.getContext('2d'),a=ctx.createImageData(256,256)
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const u=x/128-1,v=y/128-1,r=Math.hypot(u,v),i=(y*256+x)*4
    a.data[i]=a.data[i+1]=a.data[i+2]=255
    a.data[i+3]=Math.min(255,255*(.91*Math.exp(-17*r)+.08*Math.exp(-4*r)+.25*Math.exp(-6*Math.abs(u)-86*Math.abs(v)))) 
  }
  ctx.putImageData(a,0,0)
  const map=new T.CanvasTexture(g)
  const bulbs=[]
  for(const l of lights){
    if(!['lamp','car'].includes(l.type))continue
    const car=l.type==='car'
    const m=new T.SpriteMaterial({map,color:l.color.clone().multiplyScalar(car?3.8:.82),blending:T.AdditiveBlending,depthWrite:false,fog:false})
    const s=new T.Sprite(m);s.position.copy(l.position)
    if(!car)s.position.y+=.08
    else s.position.z-=.135
    scene.add(s);bulbs.push({s,car})
  }
  return camera=>{
    for(const {s,car} of bulbs){
      const d=s.position.distanceTo(camera.position)
      s.scale.setScalar(car?Math.min(4.1,.48+d*.104):3.4)
      s.material.opacity=car?T.MathUtils.smoothstep((camera.position.z-s.position.z)/d,.5,.92)*T.MathUtils.smoothstep(d,.8,5):.85
    }
  }
}

// Two local HDR reflection probes for the windscreen and the convex street mirror.
// Geometry and lighting are static, so these only need to be captured at load time.
export function captureProbes({scene,center},renderer,updateLights,gpu){
  for(const [key,x,y,z,near,intensity] of [
    ['car',center(-31)-.55,1.34,-30.06,1.08,4.2],
    ['corner',center(-8)+2.22,2.62,-7.89,.44,1.8]
  ]){
    const target=new (gpu?.CubeRenderTarget??T.WebGLCubeRenderTarget)(128,{type:T.HalfFloatType})
    const probe=new T.CubeCamera(near,300,target)
    probe.position.set(x,y,z)
    updateLights(probe)
    probe.update(renderer,scene)
    const filter=new (gpu?.PMREMGenerator??T.PMREMGenerator)(renderer)
    const env=filter.fromCubemap(target.texture)
    scene.traverse(o=>{
      if(o.material?.userData?.probe===key){
        o.material.envMap=env.texture
        o.material.envMapIntensity=intensity
        o.material.needsUpdate=true
      }
    })
    filter.dispose();target.dispose()
  }
}
