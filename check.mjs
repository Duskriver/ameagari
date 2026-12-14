import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
try{
const p=await b.newPage({viewport:{width:1440,height:900}})
p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,3000))})
let errors=[]
p.on('pageerror',err=>errors.push(err.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
await p.goto(process.argv[2]||pathToFileURL('../雨上がり.html').href)
await p.waitForFunction(()=>document.querySelector('#boot').style.opacity==='0',null,{timeout:40000})
await p.evaluate(()=>document.querySelector('#tip').removeAttribute('style'))
const shot=async(name)=>{await p.waitForTimeout(1100);await p.screenshot({path:'ref/'+name+'.jpg',quality:95})}
await shot('start')
if(errors.length)throw Error(errors.join('\n'))
console.log(await p.evaluate(async()=>{let t=performance.now();for(let i=0;i<18;i++)await new Promise(r=>requestAnimationFrame(r));return [18000/(performance.now()-t),window.ame?.camera.position.toArray()]}))
if(process.env.WALK){
await p.keyboard.down('w');await p.waitForTimeout(3400);await p.keyboard.up('w');await shot('step')
await p.mouse.move(840,440);await p.mouse.down();await p.mouse.move(540,540,{steps:8});await p.mouse.up();await shot('wall')
await p.mouse.move(600,480);await p.mouse.down();await p.mouse.move(980,320,{steps:8});await p.mouse.up();await shot('look')
await p.keyboard.press('r');await p.keyboard.press('Space');await p.waitForTimeout(14500);await p.keyboard.press('Space');await shot('walk')
if(errors.length)throw Error(errors.join('\n'))
}
} finally {await b.close()}
