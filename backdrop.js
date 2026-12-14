import * as T from 'three'
import {houses} from './houses.js'

// Houses across the two T junctions close the sight lines in both directions.
export function backdrop(ctx,asphalt) {
  const {scene,lights,center,box,cyl,rng}=ctx
  const lots=[]
  for(const side of [-1,1])for(let i=0;i<5;i++)lots.push({x:0,z:(i-2)*8.95,side,w:8.95,i:i+3})
  const first=scene.children.length,firstLight=lights.length
  houses({...ctx,lots,center:()=>0})
  const rotate=(p,dir=Math.sign(p.x))=>{
    p.set(-p.z+1.6,p.y,p.x+(dir>0?22.8:-104.2))
  }
  for(const o of scene.children.slice(first)){
    // Roof facets store absolute coordinates in the vertex buffer.
    const side=Math.sign(o.position.x||o.geometry.attributes.position.getX(0))
    rotate(o.position,side);o.rotateOnWorldAxis(new T.Vector3(0,1,0),-Math.PI/2)
  }
  for(const l of lights.slice(firstLight))rotate(l.position)
  const t=asphalt.clone();t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.set(9,2);t.needsUpdate=true
  const surface=new T.MeshStandardMaterial({map:t,color:0x92959e,roughness:.26})
  for(const z of [23.4,-102.5]){
    box(0,-.057,z,49,.1,9.2,surface)
    const side=Math.sign(z)
    box(0,-.02,z+side*1.88,49,.068,.33,0x777875)
    for(let i=-3;i<=3;i++){
      const x=7*i,h=7+rng()*4.6
      box(x,h*.5,z+side*16,6.94,h,6,0x60554f)
      box(x,h,z+side*16,7.1,.2,6.25,0x353843)
      for(let j=-1;j<=1;j++)box(x+j*1.83,h-1.46,z+side*12.96,1.23,1.48,.13,0x2f333c)
    }
    const x=center(z)
    for(const d of [-1,1]){
      const face=z-side*1.21
      cyl(x+d*.97,.414,face,.049,.059,.83,0x575b5a)
      cyl(x+d*.97,.706,face,.053,.053,.082,0xe5bd76)
    }
  }
}

// Small wet leaves collect near the drains. The folded midrib catches light.
export function litter({scene,center,rng}){
  const pos=[],colors=[]
  const leafPalette=[0x514020,0x584823,0x967143,0x6f4a28,0x9f6b31,0x4e5723,0x576128]
  for(let i=0;i<1300;i++){
    const z=rng()*111-94,side=rng()>.5?1:-1
    const offset=2.48-Math.pow(rng(),3.9)*2.41
    const x=center(z)+side*offset,y=offset>2.165?.014:.003
    const a=rng()*6.28,cs=Math.cos(a),sn=Math.sin(a),s=.014+.049*rng()
    const pts=[[0,.06,0],[0,0,-1],[-.31,.1,-.33],[-.38,.02,.19],[0,.21,1],[.31,0,.2],[.28,.12,-.41]]
    const c=new T.Color(leafPalette[Math.floor(rng()*leafPalette.length)])
    for(let j=1;j<7;j++)for(const p of [pts[0],pts[j],pts[j%6+1]]){
      const [u,v,w]=p
      pos.push(x+s*(u*cs+w*sn),y+v*s,z+s*(w*cs-u*sn))
      const k=p===pts[0]?.54:1
      colors.push(c.r*k,c.g*k,c.b*k)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const leaves=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.47}))
  leaves.userData.batched=true;scene.add(leaves)
}
