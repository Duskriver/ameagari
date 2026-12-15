import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const {SHOTS='ref',WALK,EXPECT,NO_GPU,BENCH,UNCAPPED}=process.env
const url=new URL(process.argv[2]||pathToFileURL('../雨上がり.html').href)
if(BENCH||UNCAPPED)url.searchParams.set('quality','high')
await mkdir(SHOTS,{recursive:true})
const args=['--enable-gpu','--disable-background-timer-throttling']
if(UNCAPPED)args.push('--disable-frame-rate-limit','--disable-gpu-vsync')
const b=await chromium.launch({channel:'chrome',headless:true,args})
try{
  const p=await b.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{
    if(m.type()!=='debug')console.log(m.text().slice(0,500))
    if(m.type()==='error')errors.push(m.text().slice(0,200))
  })
  if(NO_GPU)await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}))
  await p.goto(url.href,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>document.querySelector('#boot').style.opacity==='0',null,{timeout:60000})
  const check=async()=>{
    assert.deepEqual(errors,[])
    if(EXPECT)assert.equal(await p.evaluate(()=>document.documentElement.dataset.renderer),EXPECT)
    assert.equal(await p.locator('canvas').count(),1)
  }
  await p.evaluate(()=>document.querySelector('#tip').style.display='none')
  async function shot(name){
    await p.waitForTimeout(1100)
    await p.screenshot({path:join(SHOTS,name+'.jpg'),quality:95})
    await check()
  }
  async function drag(dx,dy){
    await p.mouse.move(640,440);await p.mouse.down()
    await p.mouse.move(640+dx,440+dy,{steps:10});await p.mouse.up()
  }
  await shot('start')
  if(BENCH||UNCAPPED)await p.keyboard.down('w')
  console.log(await p.evaluate(async limit=>{
    const canvas=document.querySelector('canvas')
    const next=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now())))
    const intervals=[]
    const start=await next()
    let last=start
    while(limit?intervals.length<limit:last-start<5000){
      const t=await next()
      intervals.push(t-last);last=t
    }
    const frames=intervals.length
    intervals.sort((a,b)=>a-b)
    return {width:canvas.width,height:canvas.height,frames,
      fps:(1000*frames/intervals.reduce((a,b)=>a+b)).toFixed(1),
      p95ms:intervals[Math.ceil(frames*.95)-1].toFixed(1)}
  },UNCAPPED?0:BENCH?300:60))
  if(BENCH||UNCAPPED){await p.keyboard.up('w');await shot('bench');await p.keyboard.press('r')}
  if(WALK){
    await p.keyboard.down('w');await p.waitForTimeout(3400);await p.keyboard.up('w');await shot('step')
    await drag(-300,100);await shot('wall')
    await drag(380,-160);await shot('look')
    await p.keyboard.press('r');await drag(430,-225);await shot('sky')
    await p.keyboard.press('r');await drag(8,0)
    await p.keyboard.down('ShiftLeft');await p.keyboard.down('w');await p.waitForTimeout(13100)
    await p.keyboard.up('w');await p.keyboard.up('ShiftLeft')
    await drag(-39,208);await shot('hood')
    await p.keyboard.press('r');await p.keyboard.press('Space');await p.waitForTimeout(14500)
    await p.keyboard.press('Space');await shot('walk')
    await p.setViewportSize({width:430,height:880});await shot('portrait')
  }
  await check()
}finally{await b.close()}
