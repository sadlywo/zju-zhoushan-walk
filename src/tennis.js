import { createMatch, tennisCourt, tennisLevels, win } from './tennisMatch.js'
import { tennisRig } from './tennisRig.js'
import { duelControls } from './duelControls.js'
import './tennis.css'

const result = s => s.stage === 'point' || s.stage === 'final'
const levelKey = 'zju.tennis.difficulty.1'
const descriptions = {
  easy: '慢速对拉，陪练更容易漏接',
  normal: '左右调动陪练，找空当得分',
  hard: '回球更快，注意防守边线',
}

function savedLevel() {
  try {
    const id = localStorage.getItem(levelKey)
    if (tennisLevels.some(level => level.id === id)) return id
  } catch { /* Storage is optional for local play. */ }
  return 'normal'
}
function prompt(s) {
  if (result(s)) return (s.winner===1 ? '你得分' : '对手得分') + ' · ' + s.reason
  if (s.stage==='ready') return s.server===1 ? '轮到你发球 · 斜线发球' : '对手发球 · 准备接球'
  if (s.stage==='toss') return s.server===1 ? '抛球中' : '留意发球落点'
  if (s.ball.side===1) return '对手接球中 · 回到中路'
  if (s.cue) return '现在挥拍！'
  const gap = s.ball.xGoal - s.player.x
  if (Math.abs(gap)>1.15 && !s.ball.bounces) return gap<0 ? '← 往左移动' : '往右移动 →'
  return '按住挥拍 · 接住来球'
}

export function createTennis(scene, sports, walker, enter, leave) {
  const courts = sports.filter(c=>c.kind==='tennis').map(tennisCourt)
  const ui=document.createElement('section')
  ui.hidden=true
  ui.id='tennisUI'
  ui.setAttribute('aria-label','校园网球单打')
  ui.innerHTML=`
    <header>
      <div class="tnScore">
        <div class="tnRule"><i></i>网球单打<span>先得 ${win} 分</span></div>
        <div class="tnRow" data-player="1"><i></i>你 <b></b></div>
        <div class="tnRow" data-player="-1"><i></i><span class="duelOpponent">陪练</span><span id="tnLevel"></span><b></b></div>
      </div>
      <div class="tnStatus"><b id="tnRally"></b><span id="tnPrompt" role="status"></span></div>
      <button id="leaveTennis">离场 <kbd>E</kbd></button>
    </header>
    <div id="tnDifficulty" role="group" aria-label="陪练难度">
      <div><b>陪练难度</b>
      ${tennisLevels.map(({id,name},i) =>
        `<button data-level="${id}" title="${descriptions[id]}" aria-keyshortcuts="${i+1}"><kbd>${i+1}</kbd>${name}</button>`).join('')}</div>
      <small></small>
    </div>
    <footer>
      <div id="tnStick" aria-label="移动和瞄准"><i></i></div>
      <div class="tnHelp"><b>W A S D　移动</b><span>左右选落点，按住空格回球，迎球轻按可打快球</span></div>
      <div class="tnTouch">摇杆移动与瞄准<br>按住回球，轻点击快球</div>
      <button id="tnSwing"><span></span><kbd>空格</kbd></button>
    </footer>
    <div id="tnEnd" hidden><span></span><strong></strong><small></small><button>再来一局</button></div>`
  document.body.append(ui)
  const $=selector=>ui.querySelector(selector)
  const stick=$('#tnStick'), swing=$('#tnSwing'), end=$('#tnEnd')
  const levels=$('#tnDifficulty')
  const keys=new Set()
  let selected = savedLevel()
  let court, game, rig, duel, solo, touch=false, sx=0, sz=0
  const axis=(key,arrow)=>Number(keys.has(key) || keys.has(arrow))
  const direction=()=>axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft') || sx
  const depth=()=>axis('KeyS','ArrowDown')-axis('KeyW','ArrowUp') || sz
  const held=()=>touch || keys.has('Space')
  const controls=()=>[direction(),depth(),held()]
  function setDuels(net){
    duel=duelControls(ui,net,{
      sport:'tennis',slot:()=>courts.indexOf(court),
      begin(slot,look,reverse){
        reset()
        solo=game
        const target=courts[slot] ?? court
        rig.opponent(target,look,reverse)
        game=createMatch(target,Math.random,'normal',true)
        return game
      },
      stop(){
        reset()
        rig.opponent(court,walker.root.userData.tennisBuddy)
        game=solo
        solo=null
        updateLevel()
      },
    })
  }
  function strike(){
    if(duel?.active)duel.press(controls())
    else if(!duel?.waiting)game.press(direction())
  }
  function reset() {
    keys.clear()
    touch=false
    sx=sz=0
    stick.firstChild.style.transform=''
    game?.cancel()
  }
  function start(target=courts[0]) {
    if (!target || !ui.hidden) return
    enter()
    court=target
    court.place(walker.root.position,0,.005,court.length-.24)
    game=createMatch(court, Math.random, selected)
    updateLevel()
    rig??=tennisRig(scene,walker)
    rig.start(court)
    rig.opponent(court,walker.root.userData.tennisBuddy)
    reset()
    document.body.classList.add('tennis')
    ui.hidden=false
    refresh()
  }
  function updateLevel() {
    const level=tennisLevels.find(item=>item.id===game.state.difficulty)
    selected=level.id
    for (const btn of levels.querySelectorAll('button'))
      btn.setAttribute('aria-pressed', btn.dataset.level===selected)
    show('#tnLevel',level.name)
    show('#tnDifficulty small',descriptions[selected])
  }
  function changeLevel(id) {
    if (ui.hidden || levels.hidden || !game.setDifficulty(id)) return
    updateLevel()
    try { localStorage.setItem(levelKey, selected) } catch { /* Session-only choice. */ }
  }
  levels.onclick=e=>{
    const btn=e.target.closest('button')
    if (btn) changeLevel(btn.dataset.level)
  }
  function stop() {
    if (ui.hidden) return
    duel?.leave()
    ui.hidden=true
    document.body.classList.remove('tennis')
    reset()
    rig.stop()
    court.place(walker.root.position,0,.005,court.length-.24)
    leave(-court.angle)
  }
  function keyboard(e) {
    if (ui.hidden || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
    e.stopImmediatePropagation()
    if (e.code==='Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.type==='keyup') { keys.delete(e.code); return }
    if (e.repeat) return
    const choice=/^(?:Digit|Numpad)([123])$/.exec(e.code)
    if (choice) return changeLevel(tennisLevels[Number(choice[1])-1].id)
    keys.add(e.code)
    if (e.code==='Escape' || e.code==='KeyE') stop()
    else if (e.code==='Space') strike()
  }
  window.addEventListener('keydown',keyboard,true)
  window.addEventListener('keyup',keyboard,true)
  window.addEventListener('blur',reset)
  document.addEventListener('visibilitychange',reset)
  $('#leaveTennis').onclick=stop
  $('#tnEnd button').onclick=strike
  swing.onpointerdown=e=>{
    if (e.button!==0) return
    e.preventDefault()
    swing.setPointerCapture(e.pointerId)
    touch=true
    strike()
  }
  swing.onlostpointercapture=swing.onpointerup=()=>{touch=false}
  function steer(e) {
    const rect=stick.getBoundingClientRect()
    const x=(e.clientX-rect.left)/rect.width-.5, z=(e.clientY-rect.top)/rect.height-.5
    sx=Math.abs(x)<.11 ? 0 : Math.sign(x)
    sz=Math.abs(z)<.11 ? 0 : Math.sign(z)
    const gain=26/Math.max(.36,Math.hypot(x,z))
    stick.firstChild.style.transform='translate('+x*gain+'px,'+z*gain+'px)'
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)}
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId)) steer(e)}
  stick.onlostpointercapture=()=>{sx=sz=0; stick.firstChild.style.transform=''}
  function show(q,text) {
    const node=$(q)
    if (node.textContent!==text) node.textContent=text
  }
  function refresh() {
    const s=game.state
    const online=duel?.active, waiting=duel?.waiting
    duel?.draw(s.stage)
    if (ui.dataset.phase!==s.stage) ui.dataset.phase=s.stage
    levels.hidden=!!(online || waiting || s.stage!=='ready' && s.stage!=='point')
    const buddy=walker.root.userData.tennisBuddy
    const title=online ? duel.name : buddy?.name ?? '陪练'
    show('.duelOpponent', title)
    if(buddy&&!online&&!waiting&&result(s)&&s.points+s.opponent>0)buddy.onDone()
    if (online)show('#tnLevel','联机')
    if (ui.dataset.server!==String(s.server)) ui.dataset.server=s.server
    show('[data-player="1"] b', String(s.points))
    show('[data-player="-1"] b', String(s.opponent))
    show('#tnRally',s.rally+' 拍')
    show('#tnPrompt',waiting ? '等待队友进入对战' : prompt(s))
    show('#tnSwing span',s.stage==='ready' ? s.server===1 ? '发球' : online ? '接发' : '准备' : result(s) ? '继续' : '挥拍')
    ui.classList.toggle('tnHit',s.cue && s.ball.side===-1)
    swing.classList.toggle('tnHeld',held())
    end.hidden=!!waiting || s.stage!=='final'
    if (!end.hidden) {
      show('#tnEnd span',s.winner===1 ? '单打获胜' : title+'获胜')
      show('#tnEnd strong',s.points+'  :  '+s.opponent)
      show('#tnEnd small',$('#tnLevel').textContent+' · 最长回合 '+s.best+' 拍')
    }
  }
  return {
    start,stop,setDuels,
    near:pos=>courts.find(c=>c.near(pos)),
    get rally(){return !ui.hidden && game.state.stage==='live'},
    get active(){return !ui.hidden},
    update(dt,time,camera){
      if (ui.hidden) return
      duel?.tick(dt,controls())
      if (!duel?.active && !duel?.waiting)game.step(dt,direction(),depth(),held())
      rig.update(game.state,dt,time,camera)
      refresh()
    },
  }
}
