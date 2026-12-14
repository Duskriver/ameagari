import * as T from 'three'

export function film(renderer,scene,camera){
  const target=(depth=false)=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:depth})
  const src=target(true),small=target(),soft=target()
  src.samples=4;src.depthTexture=new T.DepthTexture(1,1)
  const meter=[target(),target()]
  const camera2d=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2))
  const shader=(frag,inputs)=>new T.ShaderMaterial({
    uniforms:Object.fromEntries(Object.entries(inputs).map(([k,value])=>[k,{value}])),
    depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 v;\n'+frag
  })
  const reduce=shader(`
    uniform sampler2D src;
    void main(){
      vec2 px=1./vec2(textureSize(src,0));vec3 c=vec3(0.);
      for(int i=0;i<4;i++)c+=texture2D(src,v+vec2((i&1)*2-1,(i&2)-1)*px).rgb*.25;
      float l=dot(c,vec3(.22,.68,.1));
      gl_FragColor=vec4(min(c,vec3(8.))*smoothstep(.32,1.38,l),log(max(.008,l)));
    }`,{src:src.texture})
  const blur=shader(`
    uniform sampler2D src;
    void main(){
      vec2 px=1./vec2(textureSize(src,0));vec4 c=vec4(0.);
      for(int i=0;i<16;i++){
        float a=float(i)*2.4;
        c+=texture2D(src,v+vec2(cos(a),sin(a))*sqrt(float(i)+.2)*px*1.8)/16.;
      }
      gl_FragColor=c;
    }`,{src:small.texture})
  const adapt=shader(`
    uniform sampler2D prev,src;uniform float dt;
    void main(){
      float avg=0.;
      for(int i=0;i<64;i++)avg+=texture2D(src,(vec2(i%8,i/8)+.5)/8.).a/64.;
      float e=clamp(.9*pow(.128/exp(avg),.44),.61,1.77);
      float old=texture2D(prev,vec2(.5)).r;
      gl_FragColor=vec4(vec3(old<.01?e:mix(old,e,1.-exp(-dt*1.55))),1.);
    }`,{src:soft.texture,prev:null,dt:0})
  const finish=shader(`
    uniform sampler2D src,depthMap,bloom,narrow,exposure;
    uniform float clock;uniform vec2 scale,clipPlanes;
    // Reconstruct the ray through the centre of the texel that supplied Z.
    vec3 point(ivec2 pixel,vec2 px){
      float raw=texelFetch(depthMap,pixel,0).r;
      float depth=clipPlanes.x/mix(1.,clipPlanes.x/clipPlanes.y,raw);
      vec2 uv=(vec2(pixel)+.5)*px;
      return vec3((uv*2.-1.)*scale,-1.)*depth;
    }
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    float ao(vec2 uv,vec2 px,float rand){
      ivec2 size=textureSize(depthMap,0);
      ivec2 pixel=ivec2(uv*vec2(size));
      if(any(lessThan(pixel,ivec2(1)))||any(greaterThanEqual(pixel,size-1)))return 1.;
      vec3 p=point(pixel,px);
      if(p.z < -40.)return 1.;
      // Screen derivatives after lens distortion can reuse or skip a depth
      // texel. Use one-texel differences and avoid crossing silhouettes.
      vec3 left=p-point(pixel-ivec2(1,0),px);
      vec3 right=point(pixel+ivec2(1,0),px)-p;
      vec3 down=p-point(pixel-ivec2(0,1),px);
      vec3 up=point(pixel+ivec2(0,1),px)-p;
      vec3 dx=abs(left.z)<abs(right.z)?left:right;
      vec3 dy=abs(down.z)<abs(up.z)?down:up;
      vec3 n=normalize(cross(dx,dy));
      vec2 radius=min(.105,-.21/p.z)*vec2(size)/scale;
      float occ=0.;
      for(int i=0;i<12;i++){
        float a=float(i)*2.4+rand*6.283;
        vec2 off=vec2(cos(a),sin(a))*(.12+float(i))*.083;
        ivec2 samplePixel=pixel+ivec2(round(off*radius));
        if(any(lessThan(samplePixel,ivec2(0)))||any(greaterThanEqual(samplePixel,size)))continue;
        vec3 d=point(samplePixel,px)-p;
        float r=length(d);
        occ+=max(0.,(dot(n,d)-.0011)/(r+.0005)-.09)*(1.-smoothstep(.02,.53,r));
      }
      return clamp(1.-occ*.145,.44,1.);
    }
    vec3 curve(vec3 c){
      return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
    }
    void main(){
      vec2 p=v*2.-1.;float r=dot(p,p);
      vec2 uv=.5+.5*p*(.954+.023*r);
      vec2 px=1./vec2(textureSize(src,0));
      vec3 col=texture2D(src,uv).rgb;
      float shade=ao(uv,px,hash(gl_FragCoord.xy));
      float fr=.34*r;
      col.r=mix(col.r,texture2D(src,uv+px*p*.82).r,fr);
      col.b=mix(col.b,texture2D(src,uv-px*p*.82).b,fr);
      col*=shade;
      vec3 glow=texture2D(narrow,uv).rgb*.07+texture2D(bloom,uv).rgb*.21;
      for(int i=0;i<8;i++){
        float a=6.283*float(i)/8.;
        glow+=texture2D(bloom,uv+vec2(cos(a),sin(a))*px*31.).rgb*.013;
      }
      col+=glow;
      col*=texture2D(exposure,vec2(.5)).r*(1.-.148*r);
      col=curve(col*.84);
      col=pow(col,vec3(.4545));
      col=col*vec3(.968,.991,1.024)+vec3(.011,.014,.026);
      float grain=hash(gl_FragCoord.xy+fract(clock)*207.)-.5;
      gl_FragColor=vec4(col+grain*.031,1.);
    }`,{src:src.texture,depthMap:src.depthTexture,bloom:soft.texture,narrow:small.texture,exposure:null,clock:0,scale:new T.Vector2(),clipPlanes:new T.Vector2(camera.near,camera.far)})
  function pass(m,t){quad.material=m;renderer.setRenderTarget(t);renderer.render(quad,camera2d)}
  return {
    resize(w,h){
      src.setSize(w,h);for(const t of [small,soft])t.setSize(Math.ceil(w/4),Math.ceil(h/4))
      const f=Math.tan(camera.fov*Math.PI/360);finish.uniforms.scale.value.set(f*camera.aspect,f)
    },
    render(t,dt){
      renderer.setRenderTarget(src);renderer.render(scene,camera)
      pass(reduce,small);pass(blur,soft)
      adapt.uniforms.prev.value=meter[0].texture;adapt.uniforms.dt.value=dt
      pass(adapt,meter[1]);meter.reverse()
      finish.uniforms.exposure.value=meter[0].texture;finish.uniforms.clock.value=t
      pass(finish,null)
    }
  }
}
