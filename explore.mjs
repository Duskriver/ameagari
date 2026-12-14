import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1280,height:800}})
 p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,600))})
 await p.goto(process.argv[2]?pathToFileURL(process.argv[2]).href:'http://localhost:5173')
 await p.waitForFunction(()=>document.querySelector('#boot').style.opacity==='0',null,{timeout:40000})
 await p.waitForTimeout(1100)
 await p.evaluate(()=>{let now=performance.now();performance.now=()=>now+=80;document.querySelector('#tip').style.opacity=0})
 const skip=n=>p.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));return window.ame?.camera.position.toArray()},n)
 const snap=async (name,n)=>{console.log(name,await skip(n));await p.screenshot({path:'ref/'+name+'.jpg',quality:90})}
 await p.keyboard.press('Space')
 await snap('close',300)
 await snap('beyond',121)
 await snap('end',373)
 await p.keyboard.press('r')
 await p.mouse.move(992,400);await p.mouse.down();await p.mouse.move(119,400);await p.mouse.up()
 await snap('reverse',13)
 await p.keyboard.down('w')
 await snap('rear',69)
}finally{await b.close()}
