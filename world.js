import * as T from 'three'

export function makeWorld(scene) {
  let seed=127048
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const materials=new Map(), cylinders=new Map(), cube=new T.BoxGeometry()
  function mat(color,params={}){
    if(Object.values(params).some(v=>typeof v==='object'))return new T.MeshStandardMaterial({color,...params})
    const key=color+JSON.stringify(params)
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:.79,...params}))
    return materials.get(key)
  }
  function mesh(g,m,x,y,z,rx,ry,rz){
    const a=new T.Mesh(g,m?.isMaterial?m:mat(m))
    a.position.set(x,y,z);a.rotation.set(rx,ry,rz);scene.add(a);return a
  }
  function box(x,y,z,w,h,d,m,rx=0,ry=0,rz=0){
    const a=mesh(cube,m,x,y,z,rx,ry,rz);a.scale.set(w,h,d);return a
  }
  function cyl(x,y,z,r,R,h,m,n=10,rx=0,ry=0,rz=0){
    const key=[r,R,h,n].join()
    if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(r,R,h,n))
    return mesh(cylinders.get(key),m,x,y,z,rx,ry,rz)
  }
  const lights=[]
  function glow(x,y,z,color,power,range,type='lamp'){
    lights.push({position:new T.Vector3(x,y,z),color:new T.Color(color),power,range,type})
  }
  const center=z=>1.25*Math.sin(z*.078)+.76*Math.sin(.127*z+.3)+.044*Math.max(0,-z-36)
  const lots=[]
  for(const side of [-1,1]){
    let edge=19+side*.85
    for(let i=0;i<13;i++){
      const w=7.75+2.65*rng(),z=edge-w*.5
      lots.push({x:center(z),z,side,w,i});edge-=w
    }
  }
  return {scene,mat,box,cyl,glow,lights,rng,center,lots}
}

// Bake static transforms and group compatible draws, keeping street sections cullable.
export function batch(scene,instances) {
  scene.updateMatrixWorld()
  const groups=new Map(), drop=[],boxes=new Map()
  scene.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.userData.batched||!o.visible)return
    const m=o.material,g=o.geometry
    if(!m||m.transparent||!(m.isMeshStandardMaterial||m.isMeshBasicMaterial)||!g.attributes.normal||o.children.length)return
    const tinted=!m.userData.probe && !m.vertexColors && !m.map && !m.alphaMap && !m.normalMap && !m.bumpMap && !m.roughnessMap && !m.envMap && !m.emissive?.getHex() && !m.isMeshPhysicalMaterial
    const key=(tinted?[m.type,m.side,Math.round((m.roughness??0)*10),Math.round((m.metalness??0)*10),m.fog,m.polygonOffset,m.depthWrite].join(':'):m.uuid)
    if(instances&&tinted&&m.isMeshStandardMaterial&&g.type==='BoxGeometry'&&o.matrixWorld.determinant()>0){
      if(!boxes.has(key))boxes.set(key,[])
      boxes.get(key).push(o)
      drop.push(o)
      return
    }
    collect(o,key,tinted);drop.push(o)
  })
  for(const [key,items] of boxes){
    if(items.length>=128)instances.push(items)
    else for(const o of items)collect(o,key,true)
  }
  function collect(o,materialKey,tinted){
    const m=o.material,g=o.geometry,key=materialKey+'/'+Math.round(o.matrixWorld.elements[14]/28)
    if(!groups.has(key))groups.set(key,{m,tinted,items:[],nv:0,ni:0})
    const row=groups.get(key)
    row.nv+=g.attributes.position.count;row.ni+=g.index?.count??g.attributes.position.count
    row.items.push(o)
  }
  for(const o of drop)o.removeFromParent()
  const v=new T.Vector3(),normal=new T.Matrix3()
  for(const {m,tinted,items,nv,ni} of groups.values()){
    const pos=new Float32Array(nv*3),norm=new Float32Array(nv*3),uv=new Float32Array(nv*2),color=(tinted||m.vertexColors)?new Float32Array(nv*3):null
    const ix=nv>65535?new Uint32Array(ni):new Uint16Array(ni)
    let k=0,p=0
    for(const o of items){
      const g=o.geometry,a=g.attributes,c=o.material.color
      normal.getNormalMatrix(o.matrixWorld)
      for(let j=0;j<(g.index?.count??a.position.count);j++)ix[p++]=k+(g.index?g.index.getX(j):j)
      for(let j=0;j<a.position.count;j++,k++){
        v.fromBufferAttribute(a.position,j).applyMatrix4(o.matrixWorld).toArray(pos,k*3)
        v.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal).toArray(norm,k*3)
        if(a.uv){uv[k*2]=a.uv.getX(j);uv[k*2+1]=a.uv.getY(j)}
        if(tinted)c.toArray(color,k*3)
        else if(color && a.color)v.fromBufferAttribute(a.color,j).toArray(color,k*3)
      }
    }
    const geo=new T.BufferGeometry(),material=tinted?m.clone():m
    if(tinted){material.color.set(0xffffff);material.vertexColors=true}
    for(const [name,arr,n] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',color,3]])if(arr)geo.setAttribute(name,new T.BufferAttribute(arr,n))
    geo.setIndex(new T.BufferAttribute(ix,1))
    const part=new T.Mesh(geo,material);part.castShadow=part.receiveShadow=true
    scene.add(part)
  }
}
