import { MathUtils } from 'three'
import { CHOIR } from './locations.js'
import { ensemble } from './choirStage.js'
import { rehearsal } from './choirScore.js'
import './choir.css'

export { choirStage } from './choirStage.js'

export function createChoir({scene,walker,surfaceHeight,onExit}) {
  const sing = ensemble(scene,walker,surfaceHeight)
  const view = document.createElement('section')
  view.hidden = true
  view.id = 'choir'
  view.innerHTML = `
    <header><div><small>浙 江 大 学  /  启 真 湖</small><h2>湖畔校歌合唱</h2></div>
    <button id="choirExit">离开 <kbd>E</kbd></button></header>
    <div id="choirActions">
      <section id="choirSetup">
        <h3>跟随指挥，唱出你的声部</h3>
        <p id="songTitle">默认清唱练习，无伴奏。也可选择你有权使用的校歌音频，仅在本机播放。</p>
        <input id="choirFile" type="file" accept="audio/*" hidden>
        <div class="songControl">
          <button id="chooseSong">选择本地校歌</button><button id="removeSong" hidden>移除</button>
          <label>速度 <input id="songSpeed" type="range" min="60" max="120" step="2" value="84"><output>84 BPM</output></label>
        </div>
        <div class="songControl"><button id="choirMic" aria-pressed="false">启用麦克风</button>
          <button id="choirBegin">开始合唱</button></div>
        <p id="micHint">音条进入金线时按住空格或屏幕按钮，唱到尾端松开。</p>
      </section>
      <section id="choirLive" hidden>
        <div id="vocalScore"><b></b><output></output><span></span></div>
        <div id="phrases"></div>
        <div id="choirLane"><i></i></div>
        <button id="holdVoice">按住合唱 <kbd>空格</kbd></button>
      </section>
    </div>`
  document.body.append(view)
  const $ = q => view.querySelector(q)
  const speed=$('#songSpeed'), file=$('#choirFile'), audio=new Audio(), micButton=$('#choirMic')
  const micHint=$('#micHint'), songTitle=$('#songTitle')
  const silent=songTitle.textContent, manual=micHint.textContent
  let session, bars, steps, clock, url, hold=false, elapsed=0, noticeUntil=0
  let mic, lastVoice=0, generation=0, pauseAt, started=false
  const lane=$('#choirLane'), pad=$('#holdVoice')
  speed.oninput=()=>$('.songControl output').textContent=speed.value+' BPM'
  $('#choirExit').onclick=onExit
  $('#chooseSong').onclick=()=>file.click()
  function removeSong() {
    if (!url) return
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    URL.revokeObjectURL(url)
    url=null
    file.value=''
    songTitle.textContent=silent
    $('#removeSong').hidden=true
  }
  $('#removeSong').onclick=removeSong
  file.onchange=()=>{
    const track=file.files[0]
    if (!track) return
    removeSong()
    url=URL.createObjectURL(track)
    audio.src=url
    songTitle.textContent='本地伴奏 · '+track.name
    $('#removeSong').hidden=false
  }
  audio.onerror=()=>{
    if (!url) return
    removeSong()
    songTitle.textContent='无法播放该文件，已切换为清唱练习。'
  }
  function releaseMic() {
    generation++
    mic?.input.getTracks().forEach(track=>track.stop())
    mic?.context.close()
    mic=null
    micButton.setAttribute('aria-pressed','false')
    micButton.textContent='启用麦克风'
    micButton.disabled=false
    micHint.textContent=manual
  }
  micButton.onclick=async()=>{
    if (mic) return releaseMic()
    const request=++generation
    micButton.disabled=true
    micHint.textContent='只在本机检测发声时长，不录音、不上传。请佩戴耳机。'
    let input,context
    try {
      input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true}})
      if (request!==generation || session) {input.getTracks().forEach(t=>t.stop());return}
      context=new AudioContext()
      const analyser=context.createAnalyser()
      analyser.fftSize=1024
      context.createMediaStreamSource(input).connect(analyser)
      mic={input,context,analyser,levels:new Float32Array(analyser.fftSize)}
      micButton.textContent='关闭麦克风'
      micButton.setAttribute('aria-pressed','true')
      micHint.textContent='唱出声音即可得分，只检测节奏和时长。也可按住空格。'
    } catch {
      input?.getTracks().forEach(t=>t.stop())
      context?.close()
      if (request===generation) micHint.textContent='麦克风不可用。'+manual
    } finally {micButton.disabled=false}
  }
  function sounding(now) {
    if (!mic) return false
    mic.analyser.getFloatTimeDomainData(mic.levels)
    let power=0
    for (const value of mic.levels) power+=value*value
    if (power/mic.levels.length>.0006) lastVoice=now
    return now-lastVoice<.105
  }
  const make=(parent,tag)=>{
    const items=session.cues.map(()=>document.createElement(tag))
    parent.replaceChildren(...items)
    return items
  }
  function begin() {
    if (session || view.hidden) return
    session=rehearsal(+speed.value,url ? audio.duration : 0)
    mic?.context.resume().catch(releaseMic)
    hold=false
    pauseAt=null
    noticeUntil=lastVoice=-1
    bars=make(lane,'i')
    steps=make($('#phrases'),'i')
    $('#choirLive').hidden=false
    $('#choirSetup').hidden=true
    // The same clock drives the notes and the performance, regardless of frame rate.
    clock=performance.now()/1000
    started=false
    if (url) {
      audio.currentTime=0
      audio.play().catch(()=>{ if(session) songTitle.textContent='伴奏播放失败，已使用清唱模式。' })
    }
  }
  $('#choirBegin').onclick=begin
  function finish() {
    audio.pause()
    const {score,best,hits,cues}=session
    session=null
    $('#choirLive').hidden=true
    $('#choirSetup').hidden=false
    let record=score
    try {
      const key='zhoushan.choir.best'
      record=Math.max(score,Math.min(100,+localStorage.getItem(key)||0))
      localStorage.setItem(key,record)
    } catch {}
    $('#choirSetup h3').textContent=score+' 分 · 合拍 '+hits+'/'+cues.length+' · 最佳连击 '+best+' · 纪录 '+record
    $('#choirBegin').textContent='再唱一次'
    releaseMic()
  }
  pad.onpointerdown=e=>{
    e.preventDefault()
    pad.setPointerCapture(e.pointerId)
    hold=true
  }
  pad.onlostpointercapture=()=>{hold=false}
  window.addEventListener('keydown',e=>{
    if (view.hidden || e.code!=='Space' || e.altKey || e.metaKey || e.ctrlKey) return
    if (!session && e.target.closest('button,input')) return
    e.preventDefault()
    if (e.repeat) return
    if (session) hold=true
    else begin()
  })
  window.addEventListener('keyup',e=>{if(e.code==='Space') hold=false})
  window.addEventListener('blur',()=>{hold=false})
  document.addEventListener('visibilitychange',()=>{
    if (!session) return
    if (document.hidden) {
      pauseAt=performance.now()/1000
      audio.pause()
      hold=false
    } else if (pauseAt!=null) {
      clock+=performance.now()/1000-pauseAt
      pauseAt=null
      if (url && !audio.ended) audio.play().catch(()=>{})
    }
  })
  function play() {
    let now=performance.now()/1000-clock
    if (url && !audio.paused && audio.currentTime>0) {
      // Rebase on the selected track. If it ends early the drill continues silently.
      if (started || now<.5) {
        now=audio.currentTime
        clock=performance.now()/1000-now
        started=true
      }
    }
    const down=hold||sounding(now)
    const result=session.advance(now,down)
    const message=$('#vocalScore output')
    if (result) {
      noticeUntil=now+.46
      message.textContent=result
    }
    if (session.done) return finish()
    const cue=session.current
    if (now>noticeUntil) message.textContent=session.singing ?
      (down?'保持 · '+Math.ceil((cue.to-now)/session.beat)+' 拍':'开口唱') :
      '准备 · '+Math.ceil((cue.from-now)/session.beat)
    lane.classList.toggle('sounding',down)
    pad.classList.toggle('sounding',down)
    $('#vocalScore b').textContent=session.score+' 分'
    $('#vocalScore span').textContent=session.chain+' 连击'
    for (let i=0;i<bars.length;i++) {
      const c=session.cues[i]
      const x=19+(c.from-now)*16/session.beat
      const visible = x < 100 && x + c.beats*16 > 0
      if (bars[i].hidden === visible) bars[i].hidden = !visible
      if (visible) {
        bars[i].style.left=x+'%'
        bars[i].style.width=(c.beats*16)+'%'
        bars[i].className=c===cue ? 'lead' : ''
      }
      if (now>=c.to && !steps[i].className) steps[i].className=c.mark>=62?'hit':'miss'
    }
  }
  return {
    start() {
      view.hidden=false
      elapsed=0
      $('#choirLive').hidden=true
      $('#choirSetup').hidden=false
    },
    stop() {
      session=null
      view.hidden=true
      releaseMic()
      removeSong()
      hold=false
    },
    idle(dt,pos) { sing(dt,Math.hypot(pos.x-CHOIR.x,pos.z-CHOIR.z)<42) },
    update(dt,camera) {
      elapsed+=dt
      if (session) play()
      sing(dt,true,session?.singing,session && session.time/session.beat*Math.PI)
      const portrait=camera.aspect<1
      const fov=portrait?58:43
      if (camera.fov!==fov) {camera.fov=fov;camera.updateProjectionMatrix()}
      const d=Math.max(5.35,2.95/camera.aspect/Math.tan(MathUtils.degToRad(fov/2)))
      const z=CHOIR.z-3.1
      const y=surfaceHeight(CHOIR.x,z)
      const pan=.32*Math.sin(elapsed*.32)
      camera.position.set(CHOIR.x+pan,y+1.61,z+d)
      camera.lookAt(CHOIR.x,y+1.15-(portrait ? .15 : .082)*d,z)
    },
    get active() {return !view.hidden}
  }
}
