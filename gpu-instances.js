import * as G from 'three/webgpu'
import {Fn, If, atomicAdd, atomicStore, instanceIndex, storage, uint, uniformArray, vec3} from 'three/tsl'

// Keep a single visible list for both the eye and its reflection in the road.
// Shadow maps and local probes use the complete list at startup.
export function gpuInstances(scene,renderer,groups){
  const planes=Array.from({length:6},()=>new G.Vector4())
  const clipping=uniformArray(planes,'vec4')
  const frustum=new G.Frustum(),vp=new G.Matrix4()
  const passes=[],batches=[]
  for(const boxes of groups){
    const n=boxes.length
    const matrices=new Float32Array(n*16),colors=new Float32Array(n*4),bounds=new Float32Array(n*4)
    boxes.forEach(({matrixWorld,material},i)=>{
      matrixWorld.toArray(matrices,16*i)
      material.color.toArray(colors,4*i);colors[4*i+3]=1
      const a=matrixWorld.elements
      bounds.set([a[12],a[13],a[14],.12+.5*Math.hypot(...a.slice(0,11))],4*i)
    })
    const material=boxes[0].material.clone()
    material.vertexColors=true;material.color.set(0xffffff)
    const geometry=new G.BoxGeometry()
    const mesh=new G.InstancedMesh(geometry,material,n)
    mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
    mesh.instanceMatrix=new G.StorageInstancedBufferAttribute(n,16)
    const tint=new G.StorageInstancedBufferAttribute(n,4)
    geometry.setAttribute('color',tint)
    const draw=new G.IndirectStorageBufferAttribute(new Uint32Array([geometry.index.count,n,0,0,0]),1)
    geometry.setIndirect(draw)
    scene.add(mesh)
    const input=(data,size,type)=>storage(new G.StorageBufferAttribute(data,size),type,n).toReadOnly()
    const spheres=input(bounds,4,'vec4'),transform=input(matrices,16,'mat4'),color=input(colors,4,'vec4')
    const output=storage(mesh.instanceMatrix,'mat4',n),rgba=storage(tint,'vec4',n)
    const command=storage(draw,'uint',5).toAtomic()
    const reset=Fn(()=>{atomicStore(command.element(1),uint(0))})().compute(1)
    const cull=Fn(()=>{
      const sphere=spheres.element(instanceIndex).toVar()
      function visible(p){
        let inside
        for(let i=0;i<6;i++){
          const plane=clipping.element(i)
          const test=p.dot(plane.xyz).add(plane.w).add(sphere.w).greaterThanEqual(0)
          inside=i===0?test:inside.and(test)
        }
        return inside
      }
      If(visible(sphere.xyz).or(visible(sphere.xyz.mul(vec3(1,-1,1)))),()=>{
        const j=atomicAdd(command.element(1),uint(1)).toVar()
        output.element(j).assign(transform.element(instanceIndex))
        rgba.element(j).assign(color.element(instanceIndex))
      })
    })().compute(n)
    passes.push(reset,cull)
    batches.push({n,draw})
  }
  // Zero planes accept all instances while capturing the cube cameras.
  if(passes.length)renderer.compute(passes)
  return {batches,update(camera){
    if(!passes.length)return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    frustum.planes.forEach(({normal,constant},i)=>planes[i].set(normal.x,normal.y,normal.z,constant))
    renderer.compute(passes)
  }}
}
