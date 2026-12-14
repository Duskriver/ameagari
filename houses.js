import * as THREE from 'three';

// Measurements are in metres. U runs along the facade, D increases into the lot.
export function houses({scene,box,cyl,glow,lots,rng,center}) {
  const pick = a => a[Math.floor(rng()*a.length)];
  const loader = new THREE.TextureLoader();
  function tex(name, data=false) {
    const t = loader.load('./assets/hm-'+name+'.jpg');
    if (!data) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy=8;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    return t;
  }
  function paint(w,h,fn) {
    const el=document.createElement('canvas');
    el.width=w; el.height=h;
    fn(el.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(el);
    t.colorSpace=THREE.SRGBColorSpace;
    t.anisotropy=8;
    return t;
  }
  const material=(color,opt={})=>new THREE.MeshStandardMaterial({color,roughness:.83,...opt});
  const basic=(r,g,b,map=null)=>new THREE.MeshBasicMaterial({color:new THREE.Color(r,g,b),map});
  const stucco=tex('mortar'), cedar=tex('cedar');
  const plaster=[0xd9cbb5,0xc7c5bf,0xadaba2,0xe2d8bf,0xbfaa90,0xb7b8a2].map(c=>material(c,{map:stucco}));
  const boards=[0xb39f88,0xd2c4ab,0x968e88,0x7f766a].map(c=>material(c,{map:cedar}));
  const block=[0,1].map(i=>material(i?0xc1bdb1:0xaca999,{map:tex('block'+i),bumpMap:tex('relief'+i,true),bumpScale:.012,roughness:.77}));
  const cement=material(0xbab8b0,{map:tex('stone')});
  const trims=[0x403129,0x534639,0x3f3c38,0x655347,0x7a7568].map(c=>material(c));
  const tile=[0x353d41,0x46474b,0x3e464f,0x654336].map(c=>material(c,{roughness:.32,metalness:.14,side:THREE.DoubleSide}));
  const drain=[0x483b34,0x73746d,0x342f2c].map(c=>material(c,{roughness:.55}));
  const metal=material(0x4e4b46,{metalness:.32,roughness:.45}), iron=material(0x292625,{roughness:.43});
  const sink=material(0x191a1a), chalk=material(0xb3ada0);
  const glass=material(0x45515b,{metalness:.36,roughness:.14,envMapIntensity:1.1});
  const rooms=[0,1,2,3].map(i=>tex('room'+i));
  const lit=[basic(2.4,1.08,.37,rooms[0]),basic(1.42,.77,.39,rooms[1]),basic(1.12,.92,.68,rooms[2]),basic(2.5,1.35,.58,rooms[3])];
  const dim=[basic(.32,.197,.102,rooms[1]),basic(.49,.249,.12,rooms[2])];
  const lamp=basic(5.2,2.15,.56), milk=basic(1.27,.59,.217,rooms[3]);
  const fan=material(0xf8f4df,{map:paint(512,512,(c,w,h)=>{
    c.fillStyle='#cccabf'; c.fillRect(0,0,w,h); c.translate(256,256);
    function disk(r,col,fill=true,width=4) {
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);
      if(fill){c.fillStyle=col;c.fill()}
      else{c.lineWidth=width;c.strokeStyle=col;c.stroke()}
    }
    disk(253,'#e5e3d2');disk(247,'#7f7b71');disk(242,'#171914');
    for(let k=0;k<3;k++) {
      c.beginPath();c.moveTo(0,-20);c.bezierCurveTo(-150,-58,-211,-155,-114,-202);
      c.bezierCurveTo(-45,-233,82,-232,45,-169);
      c.bezierCurveTo(3,-90,21,-36,0,-20); c.fillStyle='#46463f';c.fill();c.rotate(2*Math.PI/3);
    }
    for(let k=0;k<12;k++){c.fillStyle='#9b998f';c.fillRect(-3,0,6,244);c.rotate(Math.PI/6)}
    for(let r=48;r<244;r+=12)disk(r,'#a9a799',false,5);
    disk(44,'#b0ac9d');disk(36,'#939285',false,3);
  })});
  const vent=material(0xd0cbc0,{map:paint(384,192,c=>{
    c.fillStyle='#a6a399';c.fillRect(0,0,384,192);c.translate(192,96);
    for(let j=0;j<4;j++){
      for(let k=0;k<2;k++){
        c.beginPath();c.moveTo(7,5);c.quadraticCurveTo(8,87,80,76);c.quadraticCurveTo(89,18,7,5);
        c.fillStyle=k?'#181b1a':'#dfd7c4';c.fill();c.translate(0,-4);
      }
      c.translate(0,8);c.rotate(Math.PI/2);
    }
    c.fillStyle='#212523';c.fillRect(-169,-64,58,128);c.fillRect(111,-64,58,128);
  })});
  const surname=['藤田','大森','松本','山田','中村','村上','斎藤','小林','渡辺','髙橋','井上','中川'];
  const plates=surname.map((n,i)=>material(0xe0dfd5,{map:paint(256,384,(c,w,h)=>{
    c.textAlign='center'; c.fillStyle=i%2?'#3a3835':'#ded5b9'; c.fillRect(0,0,w,195);
    c.fillStyle=i%2?'#eee1c8':'#302a21';c.font='bold 95px serif';c.fillText(n,128,107);
    c.font='31px serif';c.fillText(['FUJITA','OMORI','MATSUMOTO','YAMADA','NAKAMURA','MURAKAMI','SAITO','KOBAYASHI','WATANABE','TAKAHASHI','INOUE','NAKAGAWA'][i],128,159);
    c.fillStyle='#1c554b';c.fillRect(0,195,w,189);c.strokeStyle='#ddd9bb';c.lineWidth=4;c.strokeRect(8,202,w-16,174);
    c.fillStyle='#fffceb';c.font='bold 40px sans-serif';c.fillText('桜町三丁目',128,254);
    c.font='bold 83px sans-serif';c.fillText('8-'+(i+6),128,343);
  })}));
  const PI=Math.PI, axisY=new THREE.Vector3(0,1,0);
  const shade=paint(64,64,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'rgba(8,8,14,.83)');g.addColorStop(.36,'rgba(8,8,14,.33)');g.addColorStop(1,'rgba(8,8,14,0)');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const contact=new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
  const groundShade=new THREE.PlaneGeometry();
  for (const {x,z,side:s,w,i} of lots) {
    const near=i<8, fine=i<6;
    const angle=-s*PI/2;
    const P=(u,y,d)=>new THREE.Vector3(x+s*d,y,z+s*u);
    function B(u,y,d,a,b,c,m,rx=0,rz=0) {
      const mesh=box(x+s*d,y,z+s*u,a,b,c,m);
      mesh.rotation.set(rx,angle,rz,'YXZ');
      return mesh;
    }
    function tube(a,b,r,m,k=8) {
      const p=P(...a),q=P(...b);
      const mid=p.clone().lerp(q,.5),axis=q.sub(p);
      const mesh=cyl(mid.x,mid.y,mid.z,r,r,axis.length(),m,k);
      mesh.quaternion.setFromUnitVectors(axisY,axis.normalize());
    }
    // Avoid changing the shared box UVs. Fit 400 mm masonry units to each span.
    function wall(u,d,length,rows,m,yaw) {
      const b=B(u,rows*.1,d,length,rows*.2,.155,m);
      b.rotation.y+=yaw;
      const geo=b.geometry=b.geometry.clone();
      const uv=geo.attributes.uv,normal=geo.attributes.normal;
      const start=Math.floor(rng()*9)/16;
      for(let k=0;k<uv.count;k++) {
        const width=Math.abs(normal.getZ(k))>.9?length:.155;
        uv.setXY(k,start+uv.getX(k)*width/6.4,uv.getY(k)*rows/6);
      }
    }
    function light(u,y,d,color,power,range,type) {
      glow(x+s*d,y,z+s*u,color,power,range,type);
    }
    // Gable orientation, overhangs, floor projection, wood stain and frontage vary independently.
    const F=w-(.98+rng()*.76), A=F/2;
    const f=i===2?(s<0?4.45:5.05):3.96+rng()*1.75;
    const H=5.43+rng()*.82, depth=6.3+rng()*1.21;
    const e=2.94+rng()*.23;
    const old=(s<0&&i===2)||rng()<.44;
    const wood=pick(boards), facade=pick(plaster), frame=old?pick(trims.slice(0,3)):pick(trims);
    const roof=pick(tile), pipe=pick(drain), plank=old?wood:facade;
    const setback=(old||rng()<.5)?0:.24+rng()*.48;
    const upper=f+setback;
    B(0,.12,f+depth/2,F+.12,.28,depth+.1,cement);
    B(0,(e+.21)/2,f+depth/2,F,e-.21,depth,plank);
    B(0,(H+e)/2,upper+depth/2,F,H-e,depth,facade);
    B(0,e-.075,f+depth/2,F+.07,.15,depth+.09,frame);
    // Posts and weatherboards.
    if (old) {
      for(let k=-A;k<A-.1;k+=.9) B(k,1.59,f-.027,.046,2.69,.054,frame);
      for (const sign of [-1,1]) {
        B(sign*(A-.032),H*.5,f-.018,.105,H,.09,frame);
        B(sign*(A-.05),H-.31,upper-.04,.125,.6,.09,frame);
      }
      B(0,H-.47,upper-.022,F,.069,.08,frame);
    }
    // Construct a pitched roof along either axis, with sculpted ceramic rolls, fascia and ridge caps.
    const across=(i===2?s>0:rng()<.48);
    const pitch=.305+rng()*.169, halfSpan=(across?F:depth)*.5;
    const span=halfSpan+(across?.37:.72), len=(across?depth+1.48:F+.73);
    const c=upper+depth/2, ridge=H+halfSpan*pitch+.06;
    const R=(a,y,b)=>across?[a,y,c+b]:[b,y,c+a];
    const faces=[],uv=[];
    function face(...coords) {
      const order=coords.length===3?[0,1,2]:[0,1,2,0,2,3];
      for(const j of order){faces.push(...P(...coords[j]).toArray());uv.push(j===1||j===2?1:0,j>1?1:0)}
    }
    function flush(m) {
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(faces,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geo.computeVertexNormals();
      scene.add(new THREE.Mesh(geo,m));faces.length=0;uv.length=0;
    }
    const gable=facade;gable.side=THREE.DoubleSide;
    for(const h of [-1,1]) {
      const b=h*(across?depth:F)/2;
      face(R(-halfSpan,H-.015,b),R(0,ridge,b),R(halfSpan,H-.015,b));
      for(let k=-2;k<=2;k++) {
        const pos=halfSpan*k*.332, rise=(halfSpan-Math.abs(pos))*pitch;
        const mid=R(pos,H+rise/2,b+h*.012);
        B(...mid,across?.075:.065,rise+.04,across?.065:.075,frame);
      }
    }
    flush(gable);
    for(const h of [-1,1]) {
      const a=h*span, y=ridge-span*pitch, L=len/2;
      const slope=Math.atan(pitch)*h;
      const mid=R(a/2,(ridge+y)/2,0);
      const width=span*Math.hypot(1,pitch);
      B(...mid,across?width:len,.128,across?len:width,roof,across?0:-slope,across?-slope:0);
      B(...R(a,y-.048,0),across?.083:len,.152,across?len:.083,frame);
      for(const direction of [-1,1]) {
        B(...R(a/2,(ridge+y)/2-.045,direction*L),across?width:.118,.195,across?.118:width,frame,across?0:-slope,across?-slope:0);
        tube(R(0,ridge+.102,direction*L),R(a,y+.102,direction*L),.085,roof);
      }
      if(near){
        const count=Math.round(len/.287);
        for(let j=0;j<count;j++){
          const u=-L+(j+.5)*len/count;
          for(let m=-1;m<=0;m++) {
            const b1=u+m*.084,b2=u+(m+1)*.084;
            const oy1=.136-Math.abs(m)*.08, oy2=.136-Math.abs(m+1)*.08;
            face(R(0,ridge+oy1,b1),R(0,ridge+oy2,b2),R(a*1.015,y+oy2-.014,b2),R(a*1.015,y+oy1-.014,b1));
          }
          face(R(a*1.015,y+.04,u-.084),R(a*1.015,y+.122,u),R(a*1.015,y+.04,u+.084));
        }
        for(let j=.31;j<span;j+=.31) B(...R(h*j,ridge-j*pitch+.072,0),across?.046:len,.018,across?len:.046,roof);
      }
    }
    tube(R(0,ridge+.151,-len/2-.12),R(0,ridge+.151,len/2+.12),.137,roof,10);
    if(near) flush(roof);
    // Slim roof aerials and side-view vents punctuate the skyline.
    if ((i*3+s+10)%5<2) {
      const mast=R(0,ridge+.1,-len*.26);
      const [u,base,d]=mast;
      const apex=base+1.37+Math.sin(i*2)*.34;
      tube(mast,[u,apex+.034,d],.022,metal);
      tube([u-.75,apex,d],[u+.69,apex,d],.014,metal,5);
      for(let j=0;j<8;j++){
        const w=.342-j*.02;
        B(u-.676+j*.186,apex+.01,d,.017,.017,w*2,metal);
      }
      for(const h of [-1,1]) tube([u,apex-.42,d],R(h*1.016,base-pitch,-len*.26),.007,iron,4);
    }
    const sidePipe=(rng()<.5?-1:1)*(A-.11);
    const gutterY=across?H-.19:ridge-span*pitch-.09;
    if(across) {
      for (const h of [-1,1]) {
        tube([h*span,gutterY,c-len/2],[h*span,gutterY,c+len/2],.071,pipe);
      }
    } else tube([-len/2,gutterY,upper-.78],[len/2,gutterY,upper-.78],.071,pipe);
    const inlet=across?[Math.sign(sidePipe)*span,gutterY,c-len/2+.1]:[sidePipe,gutterY,upper-.78];
    const bends=[inlet,[sidePipe,gutterY-.32,upper-.13],[sidePipe,e+.32,upper-.13],[sidePipe,e-.19,f-.16],[sidePipe,.23,f-.16],[sidePipe,.06,f-.29]];
    for(let j=1;j<bends.length;j++) tube(bends[j-1],bends[j],.052,pipe);
    if(near) for(const y of [.51,1.79,2.74,3.86,4.85]) B(sidePipe,y,(y>e?upper-.13:f-.16)+.038,.133,.043,.209,metal);
    // Sliding panes sit behind projecting timber jambs. Mixed views through curtains,
    // frosted transoms, and closed shutters keep light coverage irregular.
    function windowBay(u,y,d,width,height,bright,upstairs) {
      const casing=old?frame:metal, sub=old?frame:iron;
      const half=width/2;
      const panes=bright?pick(lit):rng()<.21?pick(dim):glass;
      B(u,y,d-.052,width+.116,height+.116,.131,casing);
      B(u,y,d-.126,width,height,.021,panes);
      const n=width>2.42?4:2;
      for(let k=0;k<=n;k++) B(u-half+k*width/n,y,d-.159,k===n/2?.055:.032,height+.069,.05,sub);
      B(u,y-height/2-.042,d-.132,width+.21,.088,.222,casing);
      B(u,y+height/2+.044,d-.105,width+.18,.088,.167,casing);
      if(old||rng()<.36) B(u,y+height*.288,d-.16,width,.039,.045,sub);
      if(bright) light(u,y-.12,d-.66,0xffb362,upstairs?3.3:4.6,4.25,'window');
      if(near && !upstairs && (old||rng()<.42)) {
        B(u,y-.35,d-.235,width+.142,.045,.12,frame);
        for(let j=0;j<width;j+=.128) B(u-half+j,y,d-.21,.021,height+.122,.038,frame);
      }
      if(near&&upstairs&&!bright&&rng()<.54) {
        const w=width*(rng()<.5?.42:.98), left=u-half+w*.5;
        B(left,y,d-.204,w,height,.064,frame);
        for(let j=0;j<height;j+=.089) B(left,y-height/2+j,d-.233,w,.018,.042,metal);
      }
    }
    if (near) {
      // Meters, service lines, ceramic insulators, and the rain shield over the outlet.
      const h=-Math.sign(sidePipe), u=h*(A-.18);
      const q=h*(A-.69);
      B(u,1.615,f-.118,.25,.379,.153,metal);
      B(u,1.62,f-.209,.201,.297,.083,chalk);
      B(u,1.647,f-.256,.151,.073,.017,sink);
      B(u,1.645,f-.269,.095,.038,.012,cement);
      B(u,1.822,f-.171,.288,.054,.254,metal);
      for(const t of [-.054,.054]) {
        const D=f-.137;
        tube([u+t,.301,D],[u+t,1.542,D],.014,metal,5);
        tube([u+t,1.794,D],[u+t,2.735,D],.013,iron,5);
        tube([u+t,2.695,D],[u+t,e+.36,upper-.116],.013,iron,5);
        tube([u+t,e+.36,upper-.116],[u+t,H-.55,upper-.116],.013,iron,5);
        B(u+t,H-.535,upper-.098,.042,.081,.207,chalk);
      }
      if (i%2===1) {
        B(q,H-.358,upper-.108,.296,.253,.235,metal);
        B(q,H-.46,upper-.17,.272,.045,.265,sink);
        B(q,H-.317,upper-.182,.322,.067,.417,pipe,.48);
      }
    }
    const balcony=!old&&rng()<.58;
    const upperLight=pick([-1,1,0,0]);
    for(const h of [-1,1]) {
      const u=h*(A*.59), wid=Math.min(2.76,A*(.49+.23*rng()));
      const ht=.94+rng()*.44;
      const bright=(i===2&&h===s)||rng()<.46;
      windowBay(u,2.34-ht*.5,f,wid,ht,bright,false);
      const uh=balcony?1.81:1.14+rng()*.37;
      windowBay(h*A*.502,e+1.98-uh*.5,upper,Math.min(A*.82,1.6+rng()*1.38),uh,upperLight===h,true);
      if(near){
        // Small opalescent bathroom windows along the gable returns.
        for(let k=0;k<2;k++){
          const y=1.77+k*e, d=(k?upper:f)+1.54;
          B(h*(A+.02),y,d,.097,.82,1.35,frame);
          B(h*(A+.075),y,d,.027,.70,1.24,k?glass:dim[0]);
          B(h*(A+.1),y,d,.082,.78,.05,frame);
          B(h*(A+.097),y+.42,d,.34,.068,1.55,metal);
        }
      }
    }
    if(balcony){
      const W=F*.79,d=upper-1.096;
      B(0,e+.018,d+.535,W+.08,.177,1.16,cement);
      B(0,e+.174,d,W,.16,.096,frame);
      B(0,e+1.101,d,W+.053,.062,.083,metal);
      B(0,e+.28,d,W,.034,.046,metal);
      const n=Math.ceil(W/.137);
      for(let j=0;j<=n;j++) B(-W/2+j*W/n,e+.669,d,j%6===0?.052:.022,.862,.038,metal);
      for(const h of [-1,1]) {
        B(h*W/2,e+1.101,d+.54,.068,.058,1.084,metal);
        if(near){
          B(h*W/2,e+.32,d+.54,.052,.045,1.08,metal);
          for(let k=1;k<=8;k++) B(h*W/2,e+.698,d+k*.13,.04,.817,.027,metal);
        }
        B(h*W/2,e/2,d+.056,.087,e,.082,frame);
      }
      if(near&&rng()<.46) {
        tube([-W/2-.14,e+1.7,d+.18],[W/2+.1,e+1.7,d+.18],.021,metal);
        for (const h of [-1,1]) B(h*W*.42,e+1.09,d+.18,.037,1.272,.046,iron);
      }
    } else {
      const extension=old?.946:.578;
      B(0,e-.214,f-extension*.41,F+.396,.108,extension+.4,roof,.235);
      B(0,e-.348,f-extension,F+.436,.112,.157,frame);
      if(near) {
        for(let a=-A;a<A;a+=.283) B(a,e-.151,f-extension*.41,.061,.046,extension+.4,roof,.235);
        for(let a=-A;a<A;a+=.418) B(a,e-.282,f-extension*.41,.064,.078,extension+.14,frame,.235);
      }
    }
    // Recessed genkan with narrow vertical battens and a warm exterior sconce.
    const glowDoor=(i===2||rng()<.572);
    const doorW=old?1.702:1.366, doorFrame=pick(trims);
    B(0,.089,f-.628,doorW+.51,.18,1.272,cement);
    B(0,.223,f-.475,doorW+.31,.118,.975,cement);
    B(0,1.346,f-.063,doorW+.14,2.204,.183,doorFrame);
    B(0,1.36,f-.162,doorW,2.034,.043,wood);
    B(0,2.229,f-.195,doorW-.05,.212,.042,glowDoor?milk:glass);
    if(old) {
      B(0,1.441,f-.193,doorW-.103,1.205,.04,glowDoor?pick(dim):glass);
      for(let j=-7;j<=7;j++) B(j*doorW/16,1.441,f-.231,j===0?.061:.023,1.267,.042,doorFrame);
      B(0,.732,f-.211,.067,.868,.08,doorFrame);
      for(const y of [.79,1.28,2.084]) B(0,y,f-.231,doorW,.057,.063,doorFrame);
    }else{
      B(-.478,1.21,f-.203,.289,1.622,.044,glowDoor?milk:glass);
      B(-.288,1.21,f-.218,.082,1.82,.044,doorFrame);
      for(let j=1;j<8;j++) B(-.474,.393+j*.202,f-.23,.325,.022,.04,metal);
    }
    B(old?.084:-.159,1.117,f-.266,.036,.34,.068,chalk);
    if(!old) B(0,2.545,f-.553,1.996,.134,1.22,frame);
    B(.957,2.052,f-.079,.146,.384,.183,iron);
    B(.957,2.052,f-.184,.134,.303,.159,glowDoor?lamp:chalk);
    for(const h of [-1,1]) B(.957,2.052+.17*h,f-.174,.182,.047,.226,metal);
    if(glowDoor)light(.957,2.052,f-.423,0xffab57,6.3,4.54,'door');
    // Heat pump outdoor unit, two mounting feet, grille and lineset.
    if(near) {
      const h=sidePipe>0?-1:1,u=h*(A-.939),d=f-.391;
      if((i*3+s+7)%4===0 && !balcony) {
        const high=e+.478, q=upper-.372;
        for(const j of [-1,1]){
          B(u+j*.288,high-.324,q,.061,.081,.58,metal);
          B(u+j*.288,high-.324,upper-.075,.064,.43,.18,metal);
        }
        B(u,high,q,.882,.586,.334,chalk);
        B(u,high+.29,q,.91,.042,.374,cement);
        B(u-.123,high,q-.177,.558,.558,.024,fan);
        B(u+.291,high,q-.18,.196,.524,.031,cement);
        B(u+.291,high+.115,q-.207,.126,.069,.012,glass);
        tube([u+.41,high-.085,q],[u+.53,high-.085,q+.052],.027,chalk);
        tube([u+.53,high-.085,q+.052],[u+.53,high+.034,upper],.027,chalk);
      }
      for(const k of [-1,1]) B(u+.292*k,.071,d,.102,.141,.422,cement);
      B(u,.436,d,.882,.592,.337,chalk);
      B(u,.736,d,.91,.035,.362,cement);
      B(u-.123,.436,d-.177,.558,.558,.024,fan);
      B(u+.291,.421,d-.18,.196,.524,.031,cement);
      B(u+.291,.566,d-.207,.126,.069,.012,glass);
      if(fine)for(let j=0;j<10;j++) B(u+.291,.226+j*.025,d-.199,.135,.008,.017,metal);
      const u1=u+h*.541;
      tube([u,.253,d],[u1,.253,d],.033,cement);
      tube([u1,.253,d],[u1,.513,f-.132],.033,cement);
      tube([u1,.513,f-.132],[u1,2.56,f-.132],.033,cement);
      B(u1,2.43,f-.072,.128,.241,.156,chalk);
    }
    // The enclosure follows the local tangent of the road, whilst the house is square
    // to its lot. This also keeps the planters clear on the inside of the bend.
    const entrance=.737+rng()*.346;
    const setbackAt=u=>2.898+s*(center(z+s*u)-x);
    const style=i===2?(s<0?0:1):pick([0,0,1,2,2,3,4,5]);
    const full=style===0||style===3, rail=style===2, open=style===4;
    const rowCount=full?6:rail?3:open?1:2;
    const brick=pick(block);
    const gateMat=style===1?frame:metal;
    const postTop=full||style===1?1.57:1.321;
    for(const h of [-1,1]) {
      const a=h*entrance,b=h*w*.5;
      const d0=setbackAt(a),d1=setbackAt(b);
      const yaw=Math.atan((d1-d0)/(b-a));
      const len=Math.hypot(b-a,d1-d0);
      const G=(t,y,off,width,height,depth,m)=>{
        const mesh=B(a+t*h*Math.cos(yaw)-off*Math.sin(yaw),y,d0+t*h*Math.sin(yaw)+off*Math.cos(yaw),width,height,depth,m);
        mesh.rotation.y+=yaw;
        return mesh;
      };
      if(!open||h<0) {
        wall((a+b)/2,(d0+d1)/2,len,rowCount,brick,yaw);
        const top=rowCount*.2;
        const shadow=new THREE.Mesh(groundShade,contact);
        shadow.position.copy(P((a+b)*.5+.16*Math.sin(yaw),.006,(d0+d1)*.5-.16*Math.cos(yaw)));
        shadow.scale.set(len,.34,1);
        shadow.rotation.set(-PI/2,angle+yaw,0,'YXZ');
        scene.add(shadow);
        G(len/2,top+.024,0,len+.038,.065,.21,full?frame:cement);
        if(full && near){
          const n=Math.floor(len/.8);
          for(let j=0;j<n;j++){
            const pos=.47+j*.8;
            if(style===0)G(pos,top-.30,-.079,.389,.187,.012,vent);
            if(fine)for(let k=0;k<4;k++) G(pos-.048+k*.026,.116,-.079,.013,.063,.012,sink);
          }
        }
        if(rail||style===5) {
          const rise=style===5?.864:.708;
          G(len/2,top+rise,0,len,.052,.081,gateMat);
          G(len/2,top+.138,0,len,.043,.062,gateMat);
          const n=Math.ceil(len/.118);
          for(let j=1;j<=n;j++)
            G(j*len/n,top+rise*.5+.064,0,j%6===0?.052:.024,rise-.087,.04,gateMat);
        } else if(style===1) {
          G(len/2,1.507,0,len,.072,.136,frame);
          G(len/2,.561,0,len,.088,.081,frame);
          G(len/2,1.345,0,len,.088,.081,frame);
          const n=Math.floor(len/.101);
          for(let j=1;j<=n;j++) G((j-.5)*len/n,.977,-.057,len/n-.017,1.015,.046,pick(trims.slice(0,4)));
        }
        G(len-.066,(top+.04)*.5,.043,.123,top+.047,.177,cement);
      }
      if(!open||h<0) {
        G(0,postTop/2,0,.306,postTop,.292,full||rail||open?cement:frame);
        for(let t=.278;t<postTop-.413;t+=.28)G(0,t,0,.309,.008,.294,full||rail||open?metal:iron);
        G(0,postTop+.034,0,.355,.077,.336,metal);
      }
      if(h===-1){
        const number=(2*i+(s>0?1:0))%plates.length;
        G(0,postTop-.226,-.155,.179,.263,.028,plates[number]);
        G(0,postTop-.475,-.166,.093,.156,.057,metal);
        G(0,postTop-.469,-.201,.059,.059,.014,sink);
        if(!open) {
          const colour=(i+s*2)%3===0?0x973f2d:iron;
          G(.434,.874,-.122,.384,.314,.153,colour);
          G(.434,.784,-.034,.135,.546,.072,metal);
          G(.434,.934,-.206,.28,.032,.018,sink);
          G(.434,1.022,-.151,.405,.047,.187,metal);
          G(.434,.857,-.205,.122,.037,.013,chalk);
        }
        if((i===2&&s===1)||rng()<.24) {
          G(0,postTop+.107,0,.119,.157,.12,metal);
          G(0,postTop+.168,0,.212,.054,.21,iron);
          G(0,postTop+.287,0,.172,.222,.168,lamp);
          for(const v of [-1,1]) G(.081*v,postTop+.287,-.085,.019,.226,.019,iron);
          G(0,postTop+.403,0,.245,.05,.241,iron);
          G(0,postTop+.443,0,.148,.049,.148,metal);
          light(a,postTop+.29,d0-.221,0xffb063,4.34,3.66,'door');
        }
      }
      if(rail||style===5||style===3) {
        const span=entrance-.191;
        for(const y of [.142,1.021])G(-span*.5-.158,y,.03,span,.066,.073,gateMat);
        const n=Math.floor(span/.095);
        for(let j=0;j<=n;j++)G(-j*span/n-.158,.588,.03,j===n?.048:.022,.914,.037,gateMat);
        G(-span-.133,.838,.008,.157,.044,.055,metal);
      }
    }
    const path=f-2.985;
    const count=Math.ceil(path/.37);
    for(let j=0;j<count;j++) B(0,.024,2.776+(j+.5)*path/count,1.305,.052,path/count-.012,cement);
  }
}
