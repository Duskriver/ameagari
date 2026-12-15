import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

export function drainage({center,box,mat,rng},grain){
  const texture=grain.clone()
  texture.repeat.set(.4,.71)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.needsUpdate=true
  const concrete=[0x727071,0x888682,0x6e6d68,0x807e7a,0x7e7e80].map(c=>mat(c,{map:texture,bumpMap:texture,bumpScale:.0035,roughness:.52}))
  const iron=mat(0x443f3a,{metalness:.72,roughness:.43}),black=mat(0x191915)
  box(0,-.17,-40,80,.12,144,0x373438)
  for(const side of [-1,1]){
    for(let i=0;i<201;i++){
      const z=21-i*.6,ang=Math.atan((center(z+.3)-center(z-.3))/.6),len=.6/Math.cos(ang)
      const slab=(u,v,y,w,h,d,m)=>box(center(z)+side*u+Math.sin(ang)*v,y,z+Math.cos(ang)*v,w,h,d,m,0,ang)
      slab(5.57,0,-.053,6.04,.1,len+.003,concrete[2])
      slab(2.37,0,-.073,.376,.085,len+.001,black)
      for(const u of [2.2,2.54])slab(u,0,-.028,.036,.066,len-.003,concrete[0])
      if(i%11===3){
        for(let j=-8;j<=8;j++)slab(2.37,j*.0347,0,.3,.02,.012,iron)
        for(const u of [2.245,2.37,2.495])slab(u,0,-.012,.011,.025,len,iron)
      }else{
        const m=concrete[Math.floor(rng()*5)]
        slab(2.37,0,-.012,.299,.034,len-.008,m)
        for(const s of [-1,1])slab(2.37,s*(len/2-.021),.005,.088,.002,.032,black)
      }
    }
  }
}

// Shared by both renderers so the shoreline and artificial light streaks
// remain in the same places when falling back to WebGL.
export const roadLightCount=12
export function prepareRoad({center,lights},maps){
  const g=new T.PlaneGeometry(4.4,120,1,360),a=g.attributes.position
  for(let i=0;i<a.count;i++){
    const z=-a.getY(i)-39
    a.setXYZ(i,a.getX(i)+center(z),-z,0)
  }
  for(const t of Object.values(maps)){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
  const sources=Array.from({length:roadLightCount},()=>new T.Vector4())
  const radiance=sources.map(()=>new T.Vector4(0,0,0,1))
  return {
    geometry:g,sources,radiance,
    update(camera){
      const list=lights.filter(l=>l.type!=='window'||l.position.y<3.6).sort((a,b)=>b.score*(b.type==='car'?80:1)-a.score*(a.type==='car'?80:1))
      for(let i=0;i<Math.min(roadLightCount,list.length);i++){
        const {position:p,color:c,power:f,range:r,type}=list[i]
        const front=type==='car'?T.MathUtils.smoothstep(camera.position.z-p.z,0,2):1
        sources[i].set(p.x,p.y,p.z,(type==='car'?4.8:type==='lamp'?1.65:.42)*front)
        radiance[i].set(c.r*f,c.g*f,c.b*f,r)
      }
    }
  }
}

// The same planar camera captures buildings, foliage, headlights and the HDR sky.
// Puddle coverage and aggregate normals control the reflection footprint.
export function road(ctx,maps){
  const {scene}=ctx
  const {geometry:g,sources,radiance,update}=prepareRoad(ctx,maps)
  const N=roadLightCount
  const road=new Reflector(g,{multisample:0,textureWidth:960,textureHeight:540,clipBias:.00005,shader:{
    uniforms:{tDiffuse:{},color:{},textureMatrix:{},albedoMap:{},detailMap:{},roughMap:{},sources:{},radiance:{}},
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 mirror;varying vec3 wp;varying float across;
      void main(){
        mirror=textureMatrix*vec4(position,1.);
        wp=(modelMatrix*vec4(position,1.)).xyz;
        across=uv.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 mirror;varying vec3 wp;varying float across;
      uniform sampler2D tDiffuse,albedoMap,detailMap,roughMap;
      uniform vec4 sources[${N}],radiance[${N}];
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float fbm(vec2 p){
        mat2 m=mat2(1.67,1.25,-1.25,1.67);
        return .51*noise(p)+.25*noise(m*p)+.125*noise(m*m*p)+.075*noise(m*m*m*p)+.04*noise(m*m*m*m*p);
      }
      void main(){
        vec3 toEye=cameraPosition-wp;
        float dist=length(toEye);
        vec3 V=toEye/dist;
        vec2 p=wp.xz;
        vec2 uv=p*.236;
        vec3 base=texture2D(albedoMap,uv).rgb;
        vec2 n=texture2D(detailMap,uv).rg*2.-1.;
        float rough=texture2D(roughMap,uv).r;
        float grit=clamp(dot(base,vec3(3.5))+(.56-rough)*1.6,.08,1.9);
        float rim=smoothstep(.37,.5,abs(across-.5));
        float h=fbm(p*vec2(1.22,.75))*.72+fbm(p*3.5)*.28-.035*grit+.08*rim;
        float wet=smoothstep(.23,.59,h);
        float pool=smoothstep(.525,.55,h);
        float fres=pow(1.-max(V.y,0.),3.);
        vec2 ripple=vec2(noise(p*12.),noise(p*33.))-.5;
        vec2 d=(n*.15+ripple*.016)*(1.-.976*pool)+.0012*ripple;
        vec2 q=mirror.xy/mirror.w+d*vec2(.72,1.65);
        float blur=mix(.008,.00038,pool)*(.37+rough);
        vec3 ref=texture2D(tDiffuse,q).rgb*.36;
        for(int i=0;i<8;i++){
          float f=float(i)*2.4;
          ref+=.08*texture2D(tDiffuse,q+vec2(cos(f),2.5*sin(f))*blur*sqrt(float(i)+.5)).rgb;
        }
        float factor=mix(.065+.29*fres,.31+.61*fres,pool);
        factor*=mix(.17,1.,wet)*mix(.38+grit*.56,1.,pool);
        vec3 diffuse=base*mix(.67,.23,wet)*vec3(.5,.64,1.)*(1.-.55*rim);
        vec3 spec=vec3(0.);
        for(int i=0;i<${N};++i){
          vec3 toLight=sources[i].xyz-wp;
          float r=length(toLight);
          vec3 L=toLight/r;
          float atten=max(0.,1.-r*r/(radiance[i].w*radiance[i].w));
          vec3 c=radiance[i].rgb;
          diffuse+=base*c*(.17*atten*atten*L.y/(.2+r*r));
          vec3 H=normalize(V+L);
          float width=.032+.065*(1.-wet)+.03*rough;
          vec2 axes=vec2(dot(H.xz,vec2(-V.z,V.x)),dot(H.xz,V.xz));
          axes+=(n*.17+vec2(noise(p*27.),noise(p*51.))*.018-.009)*(1.-.86*pool);
          axes/=vec2(width*.53,width*1.92);
          float broken=mix(.12,1.,smoothstep(.28,.57,h+.14*(noise(p*vec2(73.,104.))-.5)));
          float lobe=broken/pow(1.+dot(axes,axes),2.);
          spec+=c*lobe*(.76+grit*1.4)*(.08+wet*.92)/(1.+r*r)*(.42+fres*3.)*sources[i].w;
        }
        vec3 col=diffuse+ref*factor+spec;
        col=mix(col,vec3(.235,.24,.36),1.-exp(-.00015*dist*dist));
        gl_FragColor=vec4(col,1.);
      }`
  }})
  road.rotation.x=-Math.PI*.5
  const u=road.material.uniforms
  u.albedoMap.value=maps.diff;u.detailMap.value=maps.nor_gl;u.roughMap.value=maps.rough
  u.sources.value=sources
  u.radiance.value=radiance
  scene.add(road)
  return {
    resize(w,h){road.getRenderTarget().setSize(Math.ceil(w*.66),Math.ceil(h*.66))},
    update
  }
}
