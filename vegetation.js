import * as THREE from 'three'

// Branchlets are generated once on an atlas, from the petiole out to the veins.
// Their lower midpoint is the point where the twig attaches in the 3D model.
const TAU = 2 * Math.PI
const {sin,cos,min,max} = Math
const v = (x,y,z) => new THREE.Vector3(x,y,z)
const polar = (a,r,h=0) => v(r*cos(a),h,r*sin(a))
const rgb = (x,f=1) => new THREE.Color(x).multiplyScalar(f)
function botanicalAtlas(rand) {
  const canvas = document.createElement('canvas')
  canvas.width=2048
  canvas.height=1024
  const c=canvas.getContext('2d')
  const gray=l=>'rgb('+l+','+l+','+l+')'
  function stem(x,y,u,w,r,color) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,w)
    c.strokeStyle=color
    c.lineWidth=r
    c.stroke()
  }
  function blade(x,y,a,l,w,tone,bend=0) {
    c.save()
    c.translate(x,y)
    c.rotate(a)
    const path=(side)=>{
      c.beginPath()
      c.moveTo(0,0)
      c.bezierCurveTo(side*w*.63,-l*.04,side*w+bend*.58,-l*.45,bend,-l)
      c.quadraticCurveTo(bend*.16,-l*.55,0,0)
      c.closePath()
    }
    for(const s of [-1,1]){
      path(s)
      c.fillStyle=gray(Math.round(tone*(s===-1?.86:1)))
      c.fill()
    }
    if(w>9){
      c.beginPath()
      c.moveTo(0,0)
      c.quadraticCurveTo(bend*.16,-l*.55,bend,-l)
      c.lineWidth=1.2
      c.strokeStyle='rgba(255,255,210,.48)'
      c.stroke()
    }
    c.restore()
  }
  function spray(x,y,a,l,depth,type){
    const bend=rand(-.3,.3)
    const X=x+sin(a)*l, Y=y-cos(a)*l
    stem(x,y,X,Y,depth*1.9+1.3,'#776153')
    if(depth>0) {
      for (let i=0;i<3;i++){
        const p=i===2?1:rand(.44,.91)
        spray(x+(X-x)*p,y+(Y-y)*p,
          a+bend+(i-1)*rand(.45,1.06),l*rand(.61,.76),depth-1,type)
      }
    } else if(type===1) {
      for(let i=0;i<4;i++){
        const u=X+rand(-13,13),w=Y+rand(-6,5)
        stem(X,Y,u,w,2,'#6c6953')
        for(let j=0;j<38;j++){
          const b=rand(-1.1,1.1)+a*.26, h=rand(23,57)
          stem(u,w,u+sin(b)*h,w-cos(b)*h,rand(.85,2.1),gray(Math.round(rand(100,255))))
        }
      }
    } else {
      for(let j=0;j<(type===2?6:9);j++){
        const p=j===0?1:rand(.01,.97)
        const angle=a+(j===0?0:(j%2?1:-1)*rand(.56,1.6))
        const len=type===2?rand(31,57):rand(16,34)
        blade(x+p*(X-x),y+p*(Y-y),angle,len,len*rand(.22,.45),rand(108,250),len*rand(-.25,.25))
      }
    }
  }
  for(let tile=0;tile<8;tile++){
    c.save()
    c.translate(512*(tile%4),512*(tile>>2))
    c.beginPath()
    c.rect(4,4,504,504)
    c.clip()
    if(tile<=2){
      spray(256,502,rand(-.12,.12),146,3,tile)
      if(tile!==2) for(let s of [-1,1])spray(256,502,s*.48,132,2,tile)
    }
    if(tile===3){
      // Feather fern
      for(let j=0;j<3;j++){
        const a=(j-1)*.54
        const h=j===1?460:352
        stem(256,502,256+sin(a)*h,502-cos(a)*h,4,'#a2a38a')
        for(let k=0;k<22;k++){
          const t=(k+3)/25
          for(const s of [-1,1]) {
            blade(256+sin(a)*h*t,502-cos(a)*h*t,a+s*(1.31-.7*t),
              (1-t**3)*h*.28+8,rand(6,11),rand(155,243),-s*rand(4,19))
          }
        }
      }
    }
    if(tile===4) for(let j=0;j<36;j++){
      blade(rand(188,326),503,rand(-.49,.49),rand(169,461),rand(3,13),rand(120,255),rand(-84,84))
    }
    if(tile===5) for(let j=0;j<5;j++){
      const x=rand(67,450), y=rand(73,243)
      stem(256,504,x,y,4,'#293f1c')
      for(let k=0;k<18;k++)
        blade(x,y,k*TAU/18,rand(30,52),rand(8,15),rand(162,255),rand(-6,6))
      c.fillStyle='#ffb737'
      c.beginPath()
      c.arc(x,y,12,0,TAU)
      c.fill()
    }
    if(tile===6) {
      // Large, variegated hosta leaf
      blade(256,504,0,489,205,221,18)
      c.lineWidth=2
      c.strokeStyle='rgba(246,255,213,.52)'
      for(let s of [-1,1])for(let k=0;k<10;k++){
        c.beginPath()
        const y=464-33*k
        c.moveTo(263-k*.5,y)
        c.quadraticCurveTo(255+s*(125-6*k),y-45,258+s*(120-7*k),y-104)
        c.stroke()
      }
    }
    if(tile===7) {
      // Lanceolate leaves
      for(let i=0;i<29;i++){
        const a=(i%2?-1:1)*rand(.3,1.1)
        blade(256,489-i*12,a,rand(120,224),rand(14,26),rand(106,245),a*rand(8,83))
      }
      stem(256,503,256,130,6,'#bdc2a4')
    }
    c.restore()
  }
  const tex=new THREE.CanvasTexture(canvas)
  tex.colorSpace=THREE.SRGBColorSpace
  tex.anisotropy=2
  return tex
}

// Separate UV bands for fissured bark and weathered ceramics. Both repeat
// vertically so that a single draw can hold long trunks as well as small bowls.
function finishMap() {
  const n=512, texels=new Uint8Array(n*n*4)
  let seed=18924
  const hash=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const table=Float32Array.from({length:65536},hash)
  const value=(x,y)=>table[(x&255)+256*(y&255)]
  function noise(x,y,frequency) {
    const a=Math.floor(x),b=Math.floor(y)
    const j=b%frequency,k=(b+1)%frequency
    const u=x-a,w=y-b
    return (1-w)*((1-u)*value(a,j)+u*value(a+1,j))+w*((1-u)*value(a,k)+u*value(a+1,k))
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+y*n),u=x/n,w=y/n
    const broad=noise(u*10,w*9,9)
    const split=noise(u*39+2*broad,w*10,10)
    const crack=noise(u*97+split*1.6,w*24,24)
    const grain=noise(u*129,w*141,141)
    const bark=138+68*grain+45*broad+19*hash()-(crack<.32?63:0)-56*Math.exp(-Math.abs(split-.41)*26)
    const clay=220+18*grain+17*hash()-77*Math.max(0,broad-.57)
    const tone=x<n/2?bark:clay
    texels[i]=texels[i+1]=texels[i+2]=Math.min(255,tone)
    texels[i+3]=255
  }
  const texture=new THREE.DataTexture(texels,n,n)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.generateMipmaps=true
  texture.wrapT=THREE.RepeatWrapping
  texture.minFilter=THREE.LinearMipMapLinearFilter
  texture.magFilter=THREE.LinearFilter
  texture.needsUpdate=true
  return texture
}

class Patch {
  constructor() {
    this.positions=[]
    this.normals=[]
    this.colors=[]
    this.uv=[]
    this.indices=[]
  }
  pt(p,n,tint,u=0,w=0) {
    this.positions.push(p.x,p.y,p.z)
    this.normals.push(n.x,n.y,n.z)
    this.colors.push(tint.r,tint.g,tint.b)
    this.uv.push(u,w)
  }
  addTo(scene,material) {
    if(!this.indices.length)return
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.indices)
    const m=new THREE.Mesh(g,material)
    m.userData.batched=true
    m.receiveShadow=true
    m.castShadow=true
    m.name='庭木'
    scene.add(m)
  }
}

export function vegetation({scene,lots,center}) {
  // Local seed keeps the shapes independent of unrelated changes in architecture.
  let seed=700173
  function rand(lo=0,hi=1) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return lo+(hi-lo)*seed*2.3283064365386963e-10
  }
  const one=arr=>arr[Math.floor(rand(0,arr.length))]
  const greens=[0x86aa46,0x689b4f,0x69944a,0x789a3c,0x477857,0xa2af56]
  const up=v(0,1,0)
  const twigMat=new THREE.MeshStandardMaterial({
    map:botanicalAtlas(rand),vertexColors:true,roughness:.64,side:THREE.DoubleSide,alphaTest:.29,
    shadowSide:THREE.DoubleSide
  })
  // Simulate diffuse transmission by retaining a small portion of the
  // underside irradiance. Bend normals round the clump to hide planar seams.
  twigMat.customProgramCacheKey=()=>'leaf-transmission-v1'
  twigMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      vec3 skyNormal = mat3(viewMatrix) * vec3(0.,1.,0.);
      normal = normalize(normal * .63 + skyNormal * .76);
    `).replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      material.specularColor *= 0.31;
      material.specularF90 *= 0.19;
    `)
  }
  const surface=finishMap()
  const barkMat=new THREE.MeshStandardMaterial({map:surface,bumpMap:surface,bumpScale:.002,
    vertexColors:true,roughness:.76,side:THREE.DoubleSide})
  let twigs,solid
  const contacts=new Patch()

  // Closed strips share a ring at each bend. The radii describe either a
  // tree branch or the revolved profile of a planter.
  function tube(points,radii,n,color,ceramic=false) {
    const start=solid.positions.length/3
    const grain=Array.from({length:n},()=>rand(.68,1.24))
    let u=v(1,0,0),height=0
    for(let i=0;i<points.length;i++){
      const p=points[i]
      const next=points[min(i+1,points.length-1)],prev=points[max(0,i-1)]
      height+=p.distanceTo(prev)
      const axis=ceramic?up:next.clone().sub(prev).normalize()
      const w=axis.clone().cross(u).normalize()
      u=w.clone().cross(axis)
      const slope=ceramic?(radii[max(0,i-1)]-radii[min(i+1,points.length-1)])/
        max(.001,Math.abs(next.y-prev.y)):0
      for(let j=0;j<n;j++) {
        const a=j*TAU/n
        const normal=u.clone().multiplyScalar(cos(a)).addScaledVector(w,sin(a))
        const q=p.clone().addScaledVector(normal,radii[i]*(ceramic?1:rand(.91,1.09)))
        const ao=ceramic?[.27,.82,.93,.55,1,1.17,.35,.08,.06][i]:
          (.7+.34*i/points.length)*grain[j]*rand(.9,1.11)
        const U=(ceramic?.51:.01)+.48*(1-Math.abs(j/n*2-1))
        solid.pt(q,normal.addScaledVector(axis,slope).normalize(),rgb(color,ao*1.18),U,
          height*(ceramic?1.6:.91))
        if(i){
          const a0=start+(i-1)*n+j,b0=start+(i-1)*n+(j+1)%n
          solid.indices.push(a0,b0,a0+n,a0+n,b0,b0+n)
        }
      }
    }
  }
  function sprig(p,angle,pitch,h,width,color,tile,shade=1,roll=rand(-1,1),fold=0) {
    const dir=polar(angle,cos(pitch),sin(pitch))
    const u=polar(angle+Math.PI/2,1).applyAxisAngle(dir,roll)
    const n=u.clone().cross(dir).normalize()
    const i=twigs.positions.length/3
    const x=tile%4, y=1-(tile>>2)
    const steps=fold?4:1
    for(let j=0;j<=steps;j++){
      const t=j/steps
      const q=p.clone().addScaledVector(dir,h*t)
      q.y-=fold*h*t*t
      const nor=u.clone().cross(dir.clone().addScaledVector(up,-2*fold*t)).normalize()
      const tint=rgb(color,shade*(.47+t*1.12))
      for(let k=0;k<2;k++)
        twigs.pt(q.clone().addScaledVector(u,(k-.5)*width),fold?nor:n,tint,
          (x+.004+.992*k)/4,(y+.004+.992*t)/2)
      const b=i+2*j
      if(j)twigs.indices.push(b-2,b-1,b,b,b-1,b+1)
    }
  }

  function limb(a,b,r,R,arch=0,steps=4) {
    const points=[a],radii=[r]
    const len=a.distanceTo(b)
    for(let i=1;i<steps;i++){
      const t=i/steps
      const p=a.clone().lerp(b,t).add(polar(rand(0,TAU),len*rand(.012,.052),len*rand(-.04,.04)))
      p.y+=arch*4*t*(1-t)
      points.push(p)
      radii.push(r+(R-r)*t)
    }
    points.push(b)
    radii.push(R)
    tube(points,radii,r>.073?8:r>.026?5:4,0x675344)
    return points
  }
  function canopy(p,size,color,type,count) {
    for(let i=0;i<count;i++){
      const a=i*2.39997+rand(-.3,.3)
      const pitch=rand(type===1?.08:-.55,1.7)
      const h=size*rand(.66,1.28)
      sprig(p,a,pitch,h,h*rand(.75,1.3),color,type,rand(.86,1.33))
    }
  }
  function tree(x,z,side,pine,h,trim=1) {
    const toward=side<0?0:Math.PI
    const root=v(x,-.06,z)
    const top=root.clone().add(polar(toward+rand(-1.06,1.06),rand(.27,.91),h))
    const points=[root],radii=[.27]
    for(let i=1;i<=14;i++) {
      const t=i/14
      points.push(root.clone().lerp(top,t).add(v(.29*sin(11*t)+rand(-.1,.1),0,
        .25*sin(8*t)+rand(-.12,.12))))
      radii.push(.167*(1-t)**.79+.021)
    }
    tube(points,radii,11,0x695249)
    const color=pine?0x4c7445:one([0x6a943e,0x789448,0x4c7c45])
    const len=(pine?2.16:1.88)*trim
    for(let k=0;k<12;k++) {
      const j=5+Math.floor(k*.81)
      const a=toward+k*2.39996+rand(-.27,.27)
      const reach=len*rand(.67,1.27)*(1-.66*(k/12)**3)
      const from=points[j]
      const q=from.clone().add(polar(a,reach,pine?rand(-.42,.36):rand(.3,1.52)))
      const branch=limb(from,q,radii[j]*.71,.018,pine?-.19:.04,5)
      for(let f=0;f<6;f++){
        const start=branch[2+Math.floor(.66*f)]
        const b=a+(f%2?1:-1)*rand(.22,1.28)
        const tip=start.clone().add(polar(b,rand(.23,.75),pine?rand(.02,.32):rand(-.38,.77)))
        const fork=limb(start,tip,.023,.009,pine?-.08:.08,3)
        const size=pine?rand(.38,.56):rand(.65,.98)
        if(pine)for(let t=0;t<3;t++){
          const bud=fork[2+t%2].clone().add(polar(b+t*2.09,.21,rand(.06,.21)))
          limb(fork[2+t%2],bud,.01,.005,0,1)
          canopy(bud,size,color,1,5)
        }
        else canopy(tip,size,color,0,10)
      }
    }
    canopy(points[14],pine?.87:1.26,color,pine?1:0,17)
  }

  // Soft contact shadow over the concrete lip below each pot.
  function contact(x,z,r) {
    const start=contacts.positions.length/3
    for (let i=0;i<4;i++) for(let j=0;j<16;j++){
      const q=v(x,.009,z).add(polar(j*TAU/16,r*[0,.64,.97,1.62][i]))
      contacts.pt(q,up,rgb(0))
      contacts.colors.push([.92,.81,.36,0][i])
      if(i){
        const a=start+16*(i-1)+j,b=start+16*(i-1)+(j+1)%16
        contacts.indices.push(a,b,a+16,b,b+16,a+16)
      }
    }
  }
  function pot(x,z,r,style,tone) {
    const h=r*rand(1.21,2.21)
    const base=rand(.57,.86)
    const profile=[base-.05,base, .934,.94,1,.992,.89,.87,0]
    tube([-.02,.08,.70,.74,.78,1,.99,.83,.83].map(y=>v(x,h*y,z)),
      profile.map(k=>k*r),16,tone,true)
    contact(x,z,r)
    const p=v(x,h*.84,z)
    const green=one(greens)
    const height=r*rand(1.73,2.53)
    if(style===0) {
      // Hosta leaves bend down under the weight of raindrops.
      for(let j=0;j<22;j++){
        const t=j/22
        const a=j*2.39996
        sprig(p.clone().add(polar(a,r*.19)),a,.64+t*.86,height*rand(.68,1.28),
          r*rand(.68,1.42),green,6,rand(.79,1.36),rand(-.6,.6),.67-t*.35)
      }
    } else if(style===1){
      const top=p.clone().add(polar(rand(0,TAU),.12,height*2.53))
      const stem=limb(p,top,.019,.006,0,7)
      for(let j=0;j<7;j++)
        sprig(p,j*2.4,.47+j*.13,height*.48,height*.4,green,3,.94,j-3)
      for(let j=2;j<=7;j++){
        const q=stem[j].clone().add(polar(j*2.3999,r*rand(.5,1.36),.08))
        limb(stem[j],q,.009,.003,0,2)
        canopy(q,height*1.09,green,2,7)
      }
    } else if(style===2) {
      const petal=one([0xffdf46,0xff8bc0,0xff5056,0xf6f1e4,0xffdfb0])
      for(let j=0;j<12;j++){
        sprig(p.clone().add(polar(j*2.4,r*.58)),j*2.4,rand(.8,1.48),height*.63,
          height*.68,green,2)
        if(j%2===0) sprig(p.clone().add(polar(j*2.4,r*.47)),j*2.4,rand(.95,1.63),
          height*rand(.87,1.27),r*1.43,petal,5,1.4,j*.91)
      }
    } else {
      const species=one([3,4,7,2])
      for(let j=0;j<13;j++) {
        const a=j*2.39996
        sprig(p.clone().add(polar(a,r*.41)),a,rand(.68,1.56),
          height*rand(.61,1.41),height*.8,green,species,rand(.86,1.34),rand(-.78,.78),.29)
      }
    }
  }
  function shrub(x,z,h) {
    const p=v(x,0,z)
    const color=one(greens)
    for(let i=0;i<9;i++){
      const tip=p.clone().add(polar(i*2.4,rand(.1,.55),h*rand(.57,.96)))
      limb(p,tip,.021,.01,.08,3)
      canopy(tip,h*rand(.21,.36),color,2,8)
    }
  }
  const blocked={
    '-1':[19,-3,-26,-48,-69,-91],
    1:[10,-14,-37,-56,-79,-99,-8]
  }
  // Culling cells along the street are independent of its lateral bends.
  const cells=new Map()
  for(const lot of lots) {
    const index=Math.floor(lot.i/2)
    if(!cells.has(index))cells.set(index,[new Patch(),new Patch()])
    ;[twigs,solid]=cells.get(index)
    const {side,z,w,i}=lot
    const edge=z+w*.5
    const landmark=(i===2&&side===1)||(i===3&&side===-1)||(i===4&&side===1)
    if(landmark || (i!==2&&i!==3&&i!==4&&rand()<.69)){
      const pine=landmark?side===-1:rand()<.44
      tree(center(edge)+side*3.73,edge,side,pine,landmark?(pine?7.86:8.65):rand(5.1,9.4))
    }
    const count=Math.floor(rand(2,6))
    for(let j=0;j<count;j++) {
      const u=rand(-.5,.5)*w
      if(Math.abs(u)>1.2)shrub(center(z+u)+side*rand(3.31,3.59),z+u,rand(1.26,2.47))
    }
    for(const sign of [-1,1]){
      if(rand()<.38 && i!==1)continue
      const length=rand(.8,3.35)
      let d=rand(1.33,2.37)
      const until=min(w*.5-.12,d+length)
      const theme=one([0x935b42,0xc87c56,0xc2bab1,0x785042,0xb18064,0x597578])
      while(d<until){
        const r=rand(.108,.221)
        const p=z+sign*(d+r)
        d+=r*2+rand(.09,.19)
        if(blocked[side].some(a=>Math.abs(a-p)<.57)||
          (side===1&&Math.abs(p+.9)<1.31))continue
        const xx=center(p)+side*(2.628-r+rand(-.081,.043))
        const variety=one([0,1,2,3,3]),glaze=rand()<.62?theme:one([0xb06644,0x85513f,0x384f6b,0xb5aca3])
        pot(xx,p,r,variety,glaze)
      }
    }
    for(let j=0;j<19;j++) {
      const dz=w*rand(-.5,.5)
      if(Math.abs(dz)<1.15)continue
      const p=v(rand()<.29?center(z+dz)+side*2.53:center(z+dz)+side*2.71,0,z+dz)
      const h=rand(.035,.206)
      for(let k=0;k<6;k++) {
        const a=k*2.39996
        sprig(p.clone().add(polar(a,.024)),a,rand(.42,1.56),h*rand(.73,1.26),
          h*.83,one(greens),one([4,4,4,7]),.83)
      }
    }
  }
  ;[twigs,solid]=cells.get(1)
  const left=lots.find(l=>l.i===2&&l.side===-1)
  if(left){
    const p=left.z+left.w*.5-.61
    tree(center(p)-3.8,p,-1,false,6.92,.72)
    pot(center(p)-2.4,p,.203,1,0x885f48)
    pot(center(p)+2.4,p,.19,2,0xb79161)
    pot(center(p+.47)+2.42,p+.47,.161,0,0x517673)
    pot(center(p+.93)+2.43,p+.93,.152,1,0x9c6752)
    for(let j=0;j<6;j++){
      const q=-5.1-j*.45
      pot(center(q)-2.4,q,rand(.128,.211),one([0,1,2,3]),one([0xa5775b,0x8e573a,0xd1c7b7]))
    }
  }
  for(const [leaves,wood] of cells.values()) {
    leaves.addTo(scene,twigMat)
    wood.addTo(scene,barkMat)
  }
  if(contacts.indices.length){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(contacts.positions,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(contacts.colors,4))
    g.setIndex(contacts.indices)
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,side:THREE.FrontSide
    }))
    m.userData.batched=true
    scene.add(m)
  }
}
