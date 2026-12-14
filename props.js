// Street furniture, overhead distribution and a parked kei car. All dimensions in metres.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function props(ctx) {
  const {scene, box, cyl, mat, glow, rng, center} = ctx
  const pi = Math.PI, tau = pi*2
  const V = (x,y,z)=>new THREE.Vector3(x,y,z)
  const up = V(0,1,0)
  function mesh(geom,m,x=0,y=0,z=0) {
    const obj=new THREE.Mesh(geom, typeof m==='number'?mat(m):m)
    obj.position.set(x,y,z)
    scene.add(obj)
    return obj
  }
  function rounded(x,y,z,w,h,d,m,r=.025) {
    return mesh(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
  }
  function rod(a,b,r,m,n=7) {
    const c=V(...a), d=V(...b), p=c.clone().lerp(d,.5)
    const o=cyl(p.x,p.y,p.z,r,r,c.distanceTo(d),m,n)
    o.quaternion.setFromUnitVectors(up,d.sub(c).normalize())
    return o
  }
  function tube(pts,r,m,n=12,edges=5) {
    const origin=V(...pts[Math.floor(pts.length/2)])
    const path=new THREE.CatmullRomCurve3(pts.map(p=>V(...p).sub(origin)))
    return mesh(new THREE.TubeGeometry(path,n,r,edges,false),m,origin.x,origin.y,origin.z)
  }
  function slack(a,b,sag,r,m,bow=0) {
    const p=t=>[a[0]+t*(b[0]-a[0])+bow*4*t*(1-t),a[1]+t*(b[1]-a[1])-sag*4*t*(1-t),a[2]+t*(b[2]-a[2])]
    tube([a,p(.25),p(.5),p(.75),b],r,m,Math.max(5,Math.ceil(Math.abs(a[2]-b[2])*.5)),4)
    return p
  }
  function painted(w,h,draw,noise=0) {
    const canvas=document.createElement('canvas')
    canvas.width=w; canvas.height=h
    const g=canvas.getContext('2d')
    draw(g,w,h)
    if(noise){
      const d=g.getImageData(0,0,w,h)
      let seed=91
      for(let i=0;i<d.data.length;i+=4) {
        seed=(Math.imul(1664525,seed)+1013904223)>>>0
        const v=(seed/4294967296-.5)*noise
        for(let c=0;c<3;c++)d.data[i+c]+=v
      }
      g.putImageData(d,0,0)
    }
    const map=new THREE.CanvasTexture(canvas)
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const metal=mat(0x595953,{metalness:.6,roughness:.54})
  const alloy=mat(0x96958b,{metalness:.49,roughness:.41})
  const chrome=mat(0xbdbdb6,{metalness:.79,roughness:.26})
  const dark=mat(0x202420,{metalness:.46,roughness:.51})
  const cable=mat(0x19181a,{roughness:.75})
  const ceramic=mat(0xb9c1b0,{roughness:.28})
  const rust=mat(0x6e4631)
  const enamel=mat(0x395956,{roughness:.35,metalness:.32})
  const luminous=(r,g,b)=>new THREE.MeshBasicMaterial({color:new THREE.Color(r,g,b)})
  const bulb=luminous(7.8,3.2,1.02), rim=luminous(2.3,.81,.16)
  const concreteMap=painted(384,2048,(g,w,h)=>{
    g.fillStyle='#a29d90';g.fillRect(0,0,w,h)
    for(let i=0;i<4300;i++){
      g.fillStyle=rng()>.5?'#312d230a':'#e1e3d30d'
      g.fillRect(rng()*w,rng()*h,rng()*5+1,rng()*210)
    }
    for(let i=0;i<16000;i++){
      g.fillStyle=rng()>.4?'#29201c38':'#faede633'
      g.beginPath();g.arc(rng()*w,rng()*h,rng()**3*1.9,0,tau);g.fill()
    }
    for(let i=1;i<6;i++){
      g.fillStyle='#3933246e';g.fillRect(0,h*i/6,w,1.6)
      g.fillStyle='#f4ead64a';g.fillRect(0,h*i/6+2,w,1)
    }
    for(let i=0;i<380;i++){
      g.fillStyle='#2e2a2410'
      g.fillRect(rng()*w,h,1+rng()*18,-250*rng()**3)
    }
  },43)
  const concrete=new THREE.MeshStandardMaterial({map:concreteMap,bumpMap:concreteMap,bumpScale:.003,roughness:.9})
  const stripes=new THREE.MeshStandardMaterial({map:painted(512,512,(g,w,h)=>{
    g.fillStyle='#24221c';g.fillRect(0,0,w,h)
    g.fillStyle='#e2aa2c'
    for(let i=-1;i<3;i++) {
      g.beginPath()
      for(let j=0;j<=w;j++){
        const y=83*Math.cos(tau*j/w)+i*256
        g.lineTo(j,y)
      }
      for(let j=w;j>=0;j--){
        const y=83*Math.cos(tau*j/w)+i*256+97
        g.lineTo(j,y)
      }
      g.closePath();g.fill()
    }
    for(let i=0;i<w;i+=5){
      g.fillStyle='#00000055';g.fillRect(i,0,1.5,h)
      g.fillStyle='#ffffff22';g.fillRect(i+2,0,1,h)
    }
    g.fillStyle='#171715';g.fillRect(0,0,w,12);g.fillRect(0,h-12,w,12)
    for(let i=0;i<350;i++){
      g.fillStyle='#372d2733';g.fillRect(w*rng(),h*rng(),rng()*5,rng()*40)
    }
  },30),roughness:.72})
  const font='system-ui, "Hiragino Kaku Gothic ProN", sans-serif'
  function placard(bg,fg,heading,number) {
    const map=painted(256,384,(g,w,h)=>{
      g.textAlign='center'
      g.fillStyle=bg;g.fillRect(0,0,w,h)
      g.strokeStyle=fg;g.lineWidth=5;g.strokeRect(8,8,w-16,h-16)
      g.fillStyle=fg;g.font='bold 42px '+font
      g.fillText(heading,128,64)
      g.fillRect(8,87,w-16,4)
      g.font='bold 102px '+font;g.fillText(number,128,223)
      g.font='30px '+font;g.fillText('世田谷区',128,310)
      g.font='16px '+font;g.fillText('S E T A G A Y A',128,349)
    },18)
    return new THREE.MeshStandardMaterial({map})
  }
  const plate1=placard('#136463','#e6eadb','桜 町 三','8')
  const plate2=placard('#d6d2ba','#282926','東 電','294')
  function cap(x,y,z,r,m) {
    const o=mesh(new THREE.SphereGeometry(r,14,8),m,x,y,z)
    return o
  }
  function fixture(x,z,s,y) {
    const a=x-s*1.05
    // Bent enamel bracket, tension brace and pressed metal shade.
    tube([[x-s*.15,y-.87,z],[x-s*.16,y-.38,z],[x-s*.35,y+.01,z],
      [x-s*.77,y+.18,z],[a,y+.15,z],[a,y,z]],.032,enamel,16,8)
    rod([x-s*.14,y-.57,z],[x-s*.70,y+.15,z],.013,enamel)
    for(const h of [y-.8,y-.45]){
      cyl(x,h,z,.175,.175,.048,metal,14)
      box(x-s*.162,h,z,.095,.086,.094,enamel)
    }
    cyl(a,y,z,.085,.088,.17,enamel)
    cyl(a,y-.11,z,.095,.302,.122,enamel,26)
    cyl(a,y-.18,z,.302,.306,.039,dark,26)
    cyl(a,y-.202,z,.29,.29,.013,rim,26)
    cyl(a,y-.24,z,.177,.115,.103,bulb,24)
    cap(a,y-.28,z,.114,bulb).scale.y=.64
    for(let j=0;j<4;j++) {
      const t=j*pi/2
      rod([a+.18*Math.cos(t),y-.20,z+.18*Math.sin(t)],[a+.09*Math.cos(t),y-.34,z+.09*Math.sin(t)],.007,dark)
    }
    cyl(a,y-.345,z,.10,.079,.018,dark,16)
    glow(a,y-.41,z,0xffac56,43,11,'lamp')
  }

  function transformer(x,z,s,y) {
    const a=x-s*.404
    for(const h of [y-.30,y+.27]){
      box(a+s*.085,h,z,.47,.072,.075,metal)
      cyl(x,h,z,.174,.174,.049,metal,14)
    }
    cyl(a,y,z,.238,.238,.75,alloy,18)
    for(const h of [y-.38,y+.33,y+.39])cyl(a,h,z,.259,.26,.037,metal,18)
    for(let i=0;i<18;i++) {
      const t=i*tau/18
      box(a+.247*Math.sin(t),y-.01,z+.247*Math.cos(t),.02,.55,.05,alloy,0,t)
    }
    box(a,y+.14,z+.248,.16,.077,.008,dark)
    for(const dz of [-.105,.105]){
      cyl(a,y+.47,z+dz,.04,.055,.14,dark)
      for(let k=0;k<3;k++)cyl(a,y+.45+k*.034,z+dz,.061,.061,.017,ceramic)
      tube([[a,y+.52,z+dz],[a-s*.1,y+.78,z+dz],[x-s*.22,y+1.03,z+dz],[x-s*.20,y+1.38,z+dz]],.019,cable)
    }
    tube([[a,y-.26,z+.24],[a,y-.55,z+.36],[x-s*.17,y-.81,z+.33],[x-s*.08,y-.65,z+.1]],.022,cable)
  }
  function pole(x,z,s,i) {
    const h=s<0?10.3:8.15
    cyl(x,h*.5,z,.117,.183,h,concrete,22)
    cyl(x,.087,z,.202,.21,.174,metal,18)
    if(i%3!==2)cyl(x,.687,z,.186,.192,1.01,stripes,26,0,-s*.47)
    for(let j=0;j<4;j++) {
      const h=[1.24,2.15,2.77,3.67][j]
      cyl(x,h,z,.19-h*.005,.19-h*.005,.026,metal,18)
    }
    for(const [angle,height,material] of [[-s*.52,1.76,i%2?plate1:plate2],[-s*.77,2.55,plate2]]){
      if(i%2===0 && height>2)continue
      const width=height>2?.128:.172
      mesh(new THREE.CylinderGeometry(.182,.182,width*1.5,10,1,true,angle-width/.364,width/.182),material,x,height,z)
    }
    // Connection box and service conduit on the pole.
    box(x+s*.194,2.43,z,.134,.393,.236,metal)
    box(x+s*.194,2.46,z+.119,.092,.154,.012,ceramic)
    rod([x+s*.203,2.53,z],[x+s*.158,5.64,z],.026,dark)
    for(let j=0;j<13;j++){
      const dir=j%2?1:-1, y=3.08+j*.42
      if(y>h-.25)break
      cyl(x,y,z+dir*.20,.013,.013,.17,metal,6,pi/2)
      cyl(x,y,z+dir*.28,.022,.022,.02,metal,6,pi/2)
    }
    if(s<0) {
      box(x,9.88,z,2.04,.106,.10,metal)
      for(const dx of [-.89,-.27,.87]){
        cyl(x+dx,10.055,z,.041,.058,.25,ceramic)
        for(let n=0;n<3;n++)cyl(x+dx,9.984+n*.055,z,.075,.075,.033,ceramic)
        cyl(x+dx,10.174,z,.034,.034,.053,dark)
      }
      for(const sign of [-1,1])rod([x,9.22,z],[x+.78*sign,9.86,z],.027,metal)
      if(i%3!==0)transformer(x,z,s,8.1)
    }
    for(const y of [7.49,6.59,5.85]){
      cyl(x,y,z,.166,.166,.06,metal,15)
      box(x-s*.14,y,z,.78,.073,.077,dark)
      for(const d of [.17,.44])cyl(x-s*d,y+.073,z,.04,.043,.102,metal)
    }
    // Coiled service slack below the crossarm.
    for(let j=0;j<2;j++){
      const a=x-s*(.29+.055*j)
      mesh(new THREE.TorusGeometry(.281+.019*j,.016,5,18),cable,a,5.59,z-.23).rotation.y=pi*.38
      tube([[a,5.88,z-.23],[x-s*.25,5.94,z],[x-s*.2,6.43,z+.2],[x-s*.40,6.74,z]],.018,cable)
    }
    tube([[x+s*.155,5.69,z],[x+s*.03,6,z+.26],[x-s*.20,6.4,z+.36],
      [x-s*.17,7.18,z+.26],[x-s*.27,7.5,z]],.028,cable)
    box(x-s*.24,6.03,z+.35,.14,.24,.50,dark)
    if(i<5||s<0)fixture(x,z,s,4.88+(.2*rng()))
  }
  const rows=[[-1,[19,-3,-26,-48,-69,-91]],[1,[10,-14,-37,-56,-79,-99]]]
  function px(z,side){ return center(z)+side*2.29 }
  for(const [s,zs] of rows) {
    zs.forEach((z,i)=>{
      const x=px(z,s)
      pole(x,z,s,i)
      if(!i)return
      const z0=zs[i-1], x0=px(z0,s)
      if(s<0)for(const d of [-.89,-.27,.87])slack([x0+d,10.18,z0],[x+d,10.18,z],.54+rng()*.23,.016,cable)
      const lines=[[.17,7.59,.52,.022],[.44,7.59,.60,.017],[.44,6.71,.75,.022],
        [.17,6.71,.61,.013],[.18,5.95,.42,.024],[.44,5.95,.38,.013],[.25,5.95,.39,.011]]
      for(const [offset,h,drop,r] of lines){
        if(s>0 && h>7 && offset>.35)continue
        const p=slack([x0-s*offset,h,z0],[x-s*offset,h,z],drop+rng()*.135,r,cable)
        if(r===.024){
          // Separate cable ties and an inline splice canister.
          for(let k=1;k<17;k++)rod(p(k/17-.0017),p(k/17+.0017),.041,dark,6)
          rod(p(.88),p(.918),.065,dark,8)
          for(const t of [.883,.915])rod(p(t-.0007),p(t+.0007),.069,metal)
        }
      }
    })
  }
  for(const [i,z] of rows[0][1].entries()) {
    const other=rows[1][1][i]
    const x=px(z,-1), b=px(other,1)
    for(let j=0;j<2;j++)slack([x+.17,6.70-.12*j,z],[b-.17,6.70-.12*j,other],.49+.09*j,.014-j*.003,cable)
    if(i===0)continue
    const zp=rows[1][1][i-1]
    slack([x+.3,7.58,z],[px(zp,1)-.17,7.58,zp],.78,.016,cable,.11)
  }
  for(const lot of ctx.lots) {
    const {side:s,z,x,w}=lot
    const zs=rows[s<0?0:1][1]
    const p=zs.reduce((a,b)=>Math.abs(a-z)<Math.abs(b-z)?a:b)
    const a=px(p,s), t=z+w*(rng()-.5)*.61
    const dest=[x+s*6.60,4.2+rng()*.58,t]
    slack([a-s*.17,5.95,p],dest,.53,.013,cable,.1)
    if(rng()>.36)slack([a-s*.44,6.70,p],[dest[0],dest[1]+.28,t+.36],.52,.011,cable,-.135)
  }
  // Softly rounded, tapering shell. Each section describes the silhouette in plan.
  function shell(x,z,sections,material){
    const p=[],uv=[],indices=[], steps=5, stride=4*(steps+1)
    for(const [j,[y,w,back,front,r]] of sections.entries()){
      for(let i=0;i<4;i++){
        const cx=(i===0||i===3)?w-r:r-w, cz=i<2?front-r:back+r
        for(let k=0;k<=steps;k++){
          const a=(i+k/steps)*pi*.5, n=p.length/3
          p.push(cx+r*Math.cos(a),y,cz+r*Math.sin(a))
          uv.push((i+k/steps)*.25,j/(sections.length-1))
          const b=n+1-(n%stride===stride-1?stride:0)
          if(j)indices.push(n-stride,n,b-stride,b-stride,n,b)
        }
      }
    }
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    mesh(g,material,x,0,z)
  }
  function vehicle(x,z){
    const paint=mat(0xb8c6c2,{roughness:.25,metalness:.36})
    const glass=new THREE.MeshStandardMaterial({color:0x253248,roughness:.075,metalness:.68})
    glass.userData.probe='car' 
    const rubber=mat(0x101014,{roughness:.78})
    const rear=mat(0x890b0b,{emissive:0xb61404,emissiveIntensity:.6,roughness:.23})
    const lamp=luminous(27,21.7,16.6)
    const edge=luminous(6.2,4.29,2.7)
    const plateTex=painted(256,128,(g,w,h)=>{
      g.fillStyle='#dca73a';g.fillRect(0,0,w,h);g.textAlign='center'
      g.fillStyle='#232423';g.font='bold 32px '+font;g.fillText('杉並  580',128,39)
      g.font='bold 64px '+font;g.fillText('58-23',144,105)
      g.font='bold 32px '+font;g.fillText('そ',30,96)
    },16)
    const plate=new THREE.MeshStandardMaterial({map:plateTex,metalness:.25})
    rounded(x,.31,z,1.24,.28,3.18,rubber,.09)
    rounded(x,.392,z,1.47,.40,1.55,paint,.044)
    rounded(x,.415,z+1.45,1.435,.36,.405,paint,.073)
    rounded(x,.403,z-1.47,1.435,.36,.398,paint,.07)
    shell(x,z,[
      [.53,.732,-1.65,1.64,.145],[.60,.744,-1.67,1.65,.172],
      [.717,.735,-1.67,1.636,.17],[.786,.727,-1.66,1.603,.198],
      [.813,.714,-1.65,1.48,.18],[.925,.687,-1.62,.964,.12],[.944,.68,-1.6,.939,.109]
    ],paint)
    shell(x,z,[[.94,.676,-1.60,.938,.112],[1.44,.62,-1.534,.52,.114],[1.48,.61,-1.51,.445,.12]],glass)
    shell(x,z,[[1.46,.624,-1.53,.50,.105],[1.51,.615,-1.50,.462,.13],[1.544,.58,-1.466,.414,.18],[1.567,.39,-1.37,.31,.19],[1.57,.005,-.51,-.50,.002]],paint)
    rounded(x,1.444,z-1.477,1.245,.05,.215,paint)
    // Rear hatch glass, defroster, latch, stop light and wiper.
    box(x,1.439,z-1.55,.346,.029,.034,rear)
    for(let j=0;j<7;j++) box(x,.999+j*.058,z-1.601+j*.00775,1.183,.0022,.006,rust)
    rounded(x,.766,z-1.679,.289,.055,.037,chrome,.016)
    box(x,.762,z-1.704,.173,.018,.028,dark)
    cyl(x,.864,z-1.653,.044,.044,.025,chrome,16,pi/2)
    rod([x+.122,.945,z-1.626],[x-.224,1.009,z-1.609],.012,dark)
    rod([x-.454,1.007,z-1.61],[x-.01,1.007,z-1.61],.009,dark)
    rounded(x,.68,z+1.641,.887,.166,.041,dark)
    rounded(x,.41,z+1.647,.875,.17,.022,cable)
    for(let j=0;j<4;j++) {
      box(x,.62+j*.038,z+1.663,.85,.009,.009,chrome)
      box(x,.352+j*.036,z+1.659,.806,.009,.009,metal)
    }
    cyl(x,.685,z+1.68,.046,.046,.017,chrome,16,pi/2)
    cyl(x,.685,z+1.691,.037,.037,.012,dark,16,pi/2)
    for(const s of [-1,1]){
      // Windshield pillars, side glass frames, bump strips, mirrors and wipers.
      rod([x+s*.632,.934,z+.921],[x+s*.565,1.492,z+.464],.038,paint)
      rod([x+s*.652,.937,z-1.552],[x+s*.563,1.47,z-1.467],.069,paint)
      for(const dz of [-.284,-1.025]){
        box(x+s*.645,1.206,z+dz,.027,.54,.094,dark,0,0,s*.103)
        const gap=[[.25,.736],[.53,.736],[.603,.747],[.722,.738],[.79,.729],[.816,.717],[.926,.69],[.946,.682]]
        for(let k=1;k<gap.length;k++){
          rod([x+s*gap[k-1][1],gap[k-1][0],z+dz],[x+s*gap[k][1],gap[k][0],z+dz],.004,dark)
        }
      }
      box(x+s*.685,.942,z-.345,.022,.026,2.286,dark)
      box(x+s*.619,1.454,z-.498,.022,.026,1.81,dark)
      box(x+s*.743,.65,z,.015,.012,2.919,metal)
      rod([x+s*.579,.926,z+.96],[x+s*.579,.816,z+1.481],.004,metal)
      rod([x+s*.654,.932,z+.875],[x+s*.654,.53,z+.847],.007,dark)
      box(x+s*.75,.262,z,.025,.041,1.53,dark)
      for(const dz of [-.868,-.11]){
        rounded(x+s*.73,.819,z+dz,.039,.042,.148,chrome,.017)
      }
      rod([x+s*.666,.942,z+.745],[x+s*.823,1.011,z+.709],.025,dark)
      rounded(x+s*.833,1.036,z+.708,.174,.096,.134,paint,.042)
      rounded(x+s*.833,1.036,z+.644,.146,.078,.016,glass,.014)
      rod([x+s*.34,.957,z+.938],[x+s*.34-.263,.998,z+.902],.01,dark)
      rod([x+s*.34,.995,z+.908],[x+s*.34-.45,.999,z+.899],.012,dark)
      const hx=x+s*.551
      rounded(hx,.693,z+1.599,.291,.165,.095,chrome,.036).rotation.y=.192*s
      rounded(hx,.694,z+1.622,.265,.136,.074,edge,.03).rotation.y=.192*s
      cyl(hx,.697,z+1.656,.059,.056,.019,lamp,18,pi/2)
      rounded(x+s*.674,.695,z+1.607,.052,.101,.049,rim,.013)
      glow(hx,.677,z+1.843,0xffe2b9,9,7,'car')
      rounded(hx,.393,z+1.639,.134,.105,.033,dark)
      cyl(hx,.393,z+1.655,.038,.038,.011,chrome,14,pi/2)
      rounded(x+s*.612,.728,z-1.634,.153,.38,.082,rear,.034)
      box(x+s*.612,.751,z-1.682,.139,.063,.016,ceramic)
      const plateObj=mesh(new THREE.PlaneGeometry(.341,.169),plate,x,.465,z+s*1.685)
      if(s<0)plateObj.rotation.y=pi
      for(const dz of [-1.076,1.09]) {
        const a=x+s*.647,b=z+dz
        cyl(a,.30,b,.321,.321,.199,dark,30,0,0,pi/2)
        cyl(a,.297,b,.293,.293,.178,rubber,30,0,0,pi/2)
        mesh(new THREE.TorusGeometry(.249,.049,8,28),rubber,a+s*.048,.298,b).rotation.y=pi/2
        cyl(a+s*.095,.298,b,.189,.189,.022,alloy,28,0,0,pi/2)
        cyl(a+s*.108,.298,b,.147,.147,.013,dark,24,0,0,pi/2)
        for(let n=0;n<6;n++){
          const t=n*pi/6
          box(a+s*.117,.298,b,.014,.033,.312,chrome,t)
        }
        cyl(a+s*.125,.298,b,.056,.056,.02,alloy,16,0,0,pi/2)
        const trim=[]
        for(let j=0;j<=16;j++){
          const t=j*pi/16
          trim.push([x+s*.733,.30+.324*Math.sin(t),b+.329*Math.cos(t)])
        }
        tube(trim,.023,dark,18)
      }
    }
  }
  vehicle(center(-31)-.55,-31)
  const contactMap=painted(256,256,(g,w,h)=>{
    const d=g.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2)
    d.addColorStop(0,'rgba(0,0,0,.96)')
    d.addColorStop(.5,'rgba(0,0,0,.83)')
    d.addColorStop(.76,'rgba(0,0,0,.35)')
    d.addColorStop(1,'rgba(0,0,0,0)')
    g.fillStyle=d;g.fillRect(0,0,w,h)
  })
  const contact=new THREE.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  function shadow(x,z,w,d){mesh(new THREE.PlaneGeometry(w,d),contact,x,.007,z).rotation.x=-pi/2}
  shadow(center(-31)-.55,-31,2.59,5.21)
  for(const dx of [-.65,.65])for(const dz of [-1.076,1.09])shadow(center(-31)-.55+dx,-31+dz,.49,.75)
  function bicycle(x,z,s){
    const begin=scene.children.length
    const paint=mat(0x754439,{roughness:.29,metalness:.38})
    const leather=mat(0x41251b,{roughness:.5})
    const tire=mat(0x211d1d)
    const pt=(y,d,a=0)=>[a,y,d]
    const link=(a,b,r,m=paint,n=7)=>rod(a,b,r,m,n)
    for(const dz of [-.53,.53]){
      const torus=(radius,r,m)=>mesh(new THREE.TorusGeometry(radius,r,7,40),m,0,.33,dz).rotation.y=pi/2
      torus(.307,.023,tire);torus(.287,.012,alloy)
      cyl(0,.33,dz,.023,.023,.14,metal,12,0,0,pi/2)
      for(let k=0;k<32;k++){
        const t=k*tau/32
        link(pt(.33,dz,(k%2?1:-1)*.036),pt(.33+.28*Math.cos(t),dz+.28*Math.sin(t)),.0028,alloy,4)
      }
      const mudguard=[]
      for(let i=0;i<=18;i++) {
        const t=(dz>0?.88:-.1)+i*(dz>0?2.36:2.63)/18
        mudguard.push(pt(.33+.35*Math.sin(t),dz+.35*Math.cos(t)))
      }
      tube(mudguard,.023,alloy,20,6)
    }
    for(const h of [-.053,.053]){
      link(pt(.33,-.53,h),pt(.295,-.075,h),.013)
      link(pt(.33,-.53,h),pt(.655,-.165,h),.012)
      tube([pt(.33,.53,h),pt(.47,.46,h),pt(.65,.41,h),pt(.686,.409,0)],.015,paint,7)
      link(pt(.33,-.53,h),pt(.72,-.62,h),.007,alloy)
      link(pt(.33,.53,h),pt(.75,.65,h),.006,alloy)
      link(pt(.33,-.53,h),pt(.385,-.874,h*.38),.005,alloy)
      link(pt(.33,.53,h),pt(.354,.188,h*.29),.005,alloy)
    }
    link(pt(.295,-.075),pt(.764,-.198),.024)
    link(pt(.63,-.155),pt(.858,-.215),.015,chrome)
    link(pt(.65,.408),pt(.81,.368),.026)
    link(pt(.79,.38),pt(.988,.335),.017,chrome)
    tube([pt(.295,-.075),pt(.348,.133),pt(.536,.295),pt(.68,.411)],.023,paint)
    tube([pt(.442,-.111),pt(.465,.134),pt(.632,.295),pt(.78,.375)],.018,paint)
    cap(0,.86,-.225,.107,leather).scale.set(.89,.36,1.25)
    cap(0,.85,-.123,.085,leather).scale.set(.59,.31,.88)
    cyl(0,.295,-.075,.089,.089,.15,metal,24,0,0,pi/2)
    rounded(.064,.305,-.29,.038,.118,.55,alloy,.02)
    for(const h of [-1,1]){
      link(pt(.295,-.075,h*.075),pt(.295+h*.14,-.075,h*.075),.013,chrome)
      box(h*.114,.295+h*.14,-.075,.095,.019,.067,tire)
      // Swept-back handlebars, grips, levers and brake lines.
      tube([pt(.988,.335),pt(.99,.338,h*.096),pt(1.06,.305,h*.187),pt(1.084,.144,h*.256)],.013,chrome,10)
      link(pt(1.082,.182,h*.24),pt(1.094,.066,h*.275),.018,leather,8)
      link(pt(1.062,.212,h*.232),pt(1.034,.112,h*.217),.008,alloy)
      tube([pt(1.062,.212,h*.232),pt(.95,.267,h*.182),pt(.85,.289,-h*.08),pt(.68,.4)],.005,cable)
    }
    cap(.214,1.11,.222,.033,chrome).scale.y=.62
    rounded(0,.718,-.543,.149,.025,.451,alloy,.01)
    for(const dx of [-.068,.068])link(pt(.733,-.75,dx),pt(.733,-.318,dx),.008,chrome)
    cap(0,.529,-.837,.032,0x9b1708)
    link(pt(.341,-.50,-.061),pt(-.012,-.61,-.218),.01,metal)
    link(pt(.76,.37),pt(.75,.54),.013,alloy)
    cyl(0,.674,.677,.035,.048,.078,metal,12,pi/2)
    cyl(0,.674,.72,.034,.034,.015,ceramic,12,pi/2)
    // Welded wire basket.
    const corner=(u,v,t)=>[u*(.135+.052*t),.75+.255*t,.615+v*(.099+.039*t)]
    for(let k=0;k<6;k++){
      const h=k/5
      for(const d of [-1,1]){
        link(corner(-1,d,h),corner(1,d,h),k===5?.007:.003,dark,5)
        link(corner(d,-1,h),corner(d,1,h),k===5?.007:.003,dark,5)
      }
    }
    for(let k=-5;k<=5;k++)for(const d of [-1,1]) {
      link(corner(k/5,d,0),corner(k/5,d,1),.003,dark,4)
      link(corner(d,k/5,0),corner(d,k/5,1),.003,dark,4)
    }
    box(0,.75,.615,.27,.012,.20,dark)
    const turn=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.atan((center(z+1)-center(z-1))*.5)+(s<0?pi:0),-.073,'YXZ'))
    for(const obj of scene.children.slice(begin)){
      obj.quaternion.premultiply(turn)
      obj.position.applyQuaternion(turn).add(V(x,.004,z))
    }
    for(const d of [-.53,.53]){
      const local=V(0,0,d).applyQuaternion(turn)
      shadow(x+local.x,z+local.z,.19,.34)
    }
  }
  bicycle(center(-.9)+2.366,-.9,1)
  bicycle(center(-22)-2.365,-22,-1)
  function cornerMirror(z,s) {
    const x=px(z,s)+s*.24, a=x-s*.119, y=2.624
    const orange=mat(0xd6581c,{roughness:.47})
    cyl(x,1.38,z,.039,.045,2.76,orange)
    cyl(x,.063,z,.084,.105,.126,concrete,15)
    for(const h of [.44,.72])cyl(x,h,z,.048,.048,.13,ceramic)
    rod([x,y-.08,z],[a,y-.08,z-.056],.029,metal)
    const t=-s*.49
    const rear=cyl(a,y,z,.367,.367,.097,orange,36,pi/2,0,-t)
    rear.rotation.set(pi/2,t,0,'YXZ')
    mesh(new THREE.TorusGeometry(.337,.019,8,32),dark,a+.051*Math.sin(t),y,z+.051*Math.cos(t)).rotation.y=t
    const mirror=new THREE.MeshStandardMaterial({color:0xe2ebf1,roughness:.071,metalness:.92})
    mirror.userData.probe='corner' 
    const face=cap(a+.053*Math.sin(t),y,z+.053*Math.cos(t),.336,mirror)
    face.scale.z=.14;face.rotation.y=t
    box(x,1.635,z+.047,.179,.48,.04,orange)
    const notice=painted(128,384,(g,w,h)=>{
      g.fillStyle='#f7e9cb';g.fillRect(0,0,w,h);g.textAlign='center'
      g.fillStyle='#e24417';g.beginPath();g.moveTo(64,12);g.lineTo(118,121);g.lineTo(10,121);g.fill()
      g.fillStyle='#ffffff';g.font='bold 73px '+font;g.fillText('!',64,106)
      g.fillStyle='#302725';g.font='bold 96px '+font;g.fillText('注',64,230);g.fillText('意',64,344)
    },18)
    mesh(new THREE.PlaneGeometry(.163,.461),new THREE.MeshStandardMaterial({map:notice}),x,1.635,z+.069)
  }
  cornerMirror(-8,1)
  // Cast-iron cherry blossom drain covers. Relief affects normals as well as albedo.
  const iron=painted(768,768,(g,w,h)=>{
    g.translate(w*.5,h*.5)
    function ring(r,width,color) {
      g.strokeStyle=color;g.lineWidth=width
      g.beginPath();g.arc(0,0,r,0,tau);g.stroke()
    }
    g.fillStyle='#302d29';g.fillRect(-384,-384,768,768)
    for(const radius of [74,107,291,311,347,366])ring(radius,7,'#706b5d')
    for(const [r,count] of [[91,20],[328,62]]){
      for(let i=0;i<count;i++){
        g.rotate(tau/count)
        g.fillStyle='#6e6a62';g.fillRect(-8,r-8,16,16)
      }
    }
    for(let j=0;j<5;j++) {
      g.rotate(tau/5)
      g.strokeStyle='#827865';g.lineWidth=8
      g.beginPath();g.moveTo(0,114)
      g.bezierCurveTo(-80,144,-111,227,-24,278)
      g.lineTo(0,250);g.lineTo(24,278)
      g.bezierCurveTo(111,227,80,144,0,114)
      g.stroke()
      for(let i=-1;i<=1;i++) {
        g.beginPath();g.moveTo(0,119);g.lineTo(i*38,206);g.stroke()
        g.beginPath();g.arc(i*38,206,8,0,tau);g.stroke()
      }
      g.save();g.rotate(pi/5)
      for(let y=163;y<=256;y+=32) {
        g.fillStyle='#615e55';g.fillRect(-12,y,24,18)
      }
      g.restore()
    }
    g.fillStyle='#857c69';g.font='bold 50px '+font;g.textAlign='center';g.fillText('雨水',0,16)
    for(const s of [-1,1]){
      g.fillStyle='#110f0d';g.fillRect(-39,s*325-15,78,30)
    }
  },44)
  const ironMat=new THREE.MeshStandardMaterial({map:iron,bumpMap:iron,bumpScale:.009,metalness:.31,roughness:.67})
  for(const [z,d] of [[1.26,.74],[-17,.43],[-39,-.13],[-61,.81]]){
    const x=center(z)+d
    cyl(x,.001,z,.34,.34,.006,dark,48)
    mesh(new THREE.CircleGeometry(.331,48),ironMat,x,.005,z).rotation.set(-pi/2,0,rng()*tau)
  }
}
