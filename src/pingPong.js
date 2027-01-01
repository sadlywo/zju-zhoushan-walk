import { levels, pingMatch } from './pingPongMatch.js'
import { pingPongRig, tablePositions } from './pingPongModel.js'
import { duelControls } from './duelControls.js'
import './pingPong.css'

const key='zju.table-tennis.difficulty.1'
const hints={easy:'慢速来球，自动辅助移拍',normal:'留心边线，左右移动接球',hard:'快速变线，贴边进攻'}
const spinName=['搓下旋','平挡','拉上旋']

function savedLevel() {
  try { return localStorage.getItem(key) } catch { return 'normal' }
}

// Short, non-musical contact transients. The thin blade is less resonant
// than the hollow table, with pitch jitter to avoid repeating a single click.
function impacts() {
  let audio
  function activate() {
    if (!window.AudioContext) return
    audio??=new AudioContext()
    if (audio.state==='suspended') audio.resume().catch(()=>{})
  }
  function play(kind) {
    if (audio?.state!=='running') return
    const t=audio.currentTime, gain=audio.createGain(), pulse=audio.createOscillator()
    const f=(kind==='bat'?1170:kind==='net'?275:748)*(.95+.1*Math.random())
    pulse.frequency.setValueAtTime(f,t)
    pulse.frequency.exponentialRampToValueAtTime(f*.64,t+.024)
    gain.gain.setValueAtTime(.095,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.046)
    pulse.connect(gain).connect(audio.destination)
    pulse.start(t)
    pulse.stop(t+.05)
  }
  return {activate,play}
}

function prompt(s) {
  if (s.stage==='point'||s.stage==='final')
    return (s.winner ? (s.winner===1 ? '你得分' : '对手得分')+' · ' : '')+s.result
  if (s.stage==='ready') return s.server===1 ? '你发球 · 左右瞄准黄圈' : '对手发球 · 准备接球'
  if (s.stage==='toss') return s.server===1 ? '抛球中' : '留意落点'
  if (s.ball.from===1) return '对手接球中'
  if (s.cue) return '挥拍！'
  const dx=s.receiveX-s.playerX
  if (Math.abs(dx)>.34) return dx<0 ? '← 向左接球' : '向右接球 →'
  return '按住挥拍 · 迎球轻按快攻'
}

export function createPingPong({scene,entry,walker,onExit}) {
  const rig=pingPongRig(scene,entry,walker)
  const sound=impacts()
  const ui=document.createElement('section')
  ui.id='pingPong'
  ui.hidden=true
  ui.setAttribute('aria-label','校园乒乓球单打')
  ui.innerHTML=`
    <div class="ppBoard">
      <div class="ppTitle"><i></i>乒乓球单打<b></b></div>
      <div class="ppRow" data-side="1"><i></i>你<strong></strong></div>
      <div class="ppRow" data-side="-1"><i></i><span class="duelOpponent">陪练</span><span id="ppDifficulty"></span><strong></strong></div>
    </div>
    <div class="ppStatus"><b></b><span role="status"></span></div>
    <button id="ppExit">退出 <kbd>E</kbd></button>
    <div id="ppLevel" role="group" aria-label="比赛难度">
      <div>${levels.map(({id,name},i)=>`<button data-level="${id}"><kbd>${i+1}</kbd>${name}</button>`).join('')}</div>
      <span></span>
    </div>
    <div class="ppControls">
      <div class="ppAim">
        <div id="ppSpins">${spinName.map((name,i)=>`<button data-spin="${i-1}">${name}</button>`).join('')}</div>
        <div id="ppMove"><button data-axis="-1" aria-label="向左移拍">←</button><button data-axis="1" aria-label="向右移拍">→</button></div>
      </div>
      <div class="ppHint"><b>A / D　移动与瞄准　　 W / S　上旋与下旋</b><span>按住空格连续挡球，迎球时轻按快攻</span></div>
      <button id="ppBat"><span></span><kbd>空格</kbd></button>
    </div>
    <div id="ppEnd" hidden><span></span><strong></strong><small></small><button>再来一局</button></div>`
  document.body.append(ui)
  const $=q=>ui.querySelector(q), bat=$('#ppBat'), choice=$('#ppLevel'), end=$('#ppEnd')
  const keys=new Set()
  let selected=savedLevel(), game, duel, solo, slot, touch=false, direction=0, spin=0, handlers
  function setDuels(net){
    duel=duelControls(ui,net,{
      sport:'pingpong',slot:()=>slot,sound:sound.play,
      begin(table,look,reverse){
        reset()
        solo=game
        const at=tablePositions[table]===undefined ? slot : table
        rig.opponent(tablePositions[at],look,reverse)
        show('.ppTitle b','0'+(at+1)+' 台')
        game=pingMatch('normal',Math.random,sound.play,true)
        return game
      },
      stop(){
        reset()
        rig.opponent(tablePositions[slot])
        show('.ppTitle b','0'+(slot+1)+' 台')
        game=solo
        solo=null
      },
    })
  }
  function reset() { keys.clear(); touch=false; direction=0 }
  function strike() {
    sound.activate()
    if (duel?.active)duel.press(controls())
    else if (!duel?.waiting)game.press()
    refresh()
  }
  function change(id) {
    if (choice.hidden || !game.change(id)) return
    selected=id
    try { localStorage.setItem(key,id) } catch { /* File mode can disable persistent storage. */ }
    refresh()
  }
  function keyboard(e) {
    if (ui.hidden || e.ctrlKey || e.altKey || e.metaKey || ['Escape','KeyE'].includes(e.code) || document.querySelector('dialog[open]')) return
    e.stopImmediatePropagation()
    if (e.code==='Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.type==='keyup') { keys.delete(e.code); return }
    if (e.repeat) return
    keys.add(e.code)
    const digit=/^(?:Digit|Numpad)([123])$/.exec(e.code)
    if (digit) change(levels[Number(digit[1])-1].id)
    if (e.code==='Space') strike()
  }
  function start(x=-10) {
    if (!ui.hidden) return
    if (!tablePositions.includes(x)) x=-10
    slot=tablePositions.indexOf(x)
    game=pingMatch(selected,Math.random,sound.play)
    reset()
    spin=0
    rig.start(x)
    ui.hidden=false
    $('.ppTitle b').textContent='0'+(tablePositions.indexOf(x)+1)+' 台'
    handlers=new AbortController()
    const {signal}=handlers
    for (const type of ['keydown','keyup']) window.addEventListener(type,keyboard,{capture:true,signal})
    window.addEventListener('blur',reset,{signal})
    document.addEventListener('visibilitychange',reset,{signal})
    refresh()
  }
  function stop() {
    handlers?.abort()
    duel?.leave()
    ui.hidden=true
    rig.stop()
    reset()
  }
  $('#ppExit').onclick=()=>onExit ? onExit() : stop()
  $('#ppEnd button').onclick=strike
  choice.onclick=e=>{
    const item=e.target.closest('[data-level]')
    if (item) change(item.dataset.level)
  }
  $('#ppSpins').onclick=e=>{
    if (e.target.dataset.spin) spin=Number(e.target.dataset.spin)
  }
  bat.onpointerdown=e=>{
    if (e.button!==0) return
    e.preventDefault()
    bat.setPointerCapture(e.pointerId)
    touch=true
    strike()
  }
  bat.onlostpointercapture=bat.onpointerup=()=>{touch=false}
  for(const item of ui.querySelectorAll('[data-axis]')) {
    item.onpointerdown=e=>{
      e.preventDefault()
      item.setPointerCapture(e.pointerId)
      direction=Number(item.dataset.axis)
    }
    item.onlostpointercapture=item.onpointerup=()=>{
      if (direction===Number(item.dataset.axis)) direction=0
    }
  }
  function show(q,text) {
    const node=$(q)
    if (node.textContent!==text) node.textContent=text
  }
  function select(q,attr,val) {
    for (const button of ui.querySelectorAll(q)) {
      const pressed=String(button.dataset[attr]===String(val))
      if (button.getAttribute('aria-pressed')!==pressed) button.setAttribute('aria-pressed',pressed)
    }
  }
  const held=()=>touch || keys.has('Space')
  const axis=(key,arrow)=>Number(keys.has('Key'+key)||keys.has('Arrow'+arrow))
  const controls=()=>[axis('D','Right')-axis('A','Left') || direction,axis('W','Up')-axis('S','Down') || spin,held()]
  function refresh() {
    const s=game.state
    const online=duel?.active, waiting=duel?.waiting
    duel?.draw(s.stage)
    const ready=s.stage==='ready', point=s.stage==='point'
    if (ui.dataset.phase!==s.stage)ui.dataset.phase=s.stage
    choice.hidden=!!(online || waiting || !ready && !point)
    end.hidden=!!waiting || s.stage!=='final'
    if (ui.dataset.server!==String(s.server)) ui.dataset.server=s.server
    show('[data-side="1"] strong',String(s.points))
    show('[data-side="-1"] strong',String(s.opponent))
    show('.duelOpponent', online ? duel.name : '陪练')
    show('#ppDifficulty',online ? '联机' : levels.find(v=>v.id===s.level).name)
    show('.ppStatus span',waiting ? '等待队友进入对战' : prompt(s))
    show('.ppStatus b',ready ? '11 分制' : s.rally+' 拍')
    show('#ppBat span',ready ? (s.server===1 ? '发球' : online ? '接发' : '准备') : point ? '下一分' : '挥拍')
    ui.classList.toggle('ppHit',s.cue && s.ball.from===-1)
    bat.classList.toggle('ppHeld',held())
    select('[data-spin]','spin',s.spin)
    if (!choice.hidden) {
      select('[data-level]','level',s.level)
      show('#ppLevel span',s.points>=10 && s.opponent>=10 ? '每球换发 · 领先两分获胜' : hints[s.level])
    }
    if (!end.hidden) {
      show('#ppEnd span',s.winner===1 ? '单打获胜' : (online ? duel.name : '陪练')+'获胜')
      show('#ppEnd strong',s.points+'  :  '+s.opponent)
      show('#ppEnd small','最长回合 '+s.best+' 拍')
    }
  }
  function update(dt,camera) {
    if (ui.hidden) return
    const input=controls()
    duel?.tick(dt,input)
    if (!duel?.active && !duel?.waiting) {
      game.state.spin=input[1]
      game.step(dt,input[0],input[2])
    }
    rig.render(game.state,dt,camera)
    refresh()
  }
  return {start,stop,update,setDuels,get rally(){return !ui.hidden && game.state.stage==='live'},get active(){return !ui.hidden}}
}
