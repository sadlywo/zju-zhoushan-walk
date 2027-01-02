import * as T from 'three'
import { createAngling, baits } from './angling.js'
import { fishSpecies } from './fishSpecies.js'
import { createFishModel } from './fishModel.js'
import { fishingRig } from './fishingRig.js'
import { turntable } from './fishTurntable.js'
import sites from './lakeSites.json' with { type: 'json' }
import './fishing.css'

const mass = kg => kg < 1 ? Math.round(kg * 1000) + ' g' : kg.toFixed(2) + ' kg'
const idle = p => p==='ready' || p==='lost'
const liftSeconds = 1.24
const buttons = items => items.map((name,i)=>'<button data-i="'+i+'">'+name+'</button>').join('')
const icon = '<svg viewBox="0 0 36 26" width="34" height="25" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M3 5l8 6Q22 -3 33 13Q21 28 11 15L3 21l2-8Z"/><circle cx="26" cy="11" r="1"/><path d="M21 6q-5 6 0 14"/></svg>'

// Use a separate small viewing tank only when a fish is being inspected.
// No additional renderer is allocated during free roaming or paddling.
function makeTank(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha:true, antialias:true })
  const scene = new T.Scene()
  const key = new T.DirectionalLight(0xfff3df,2.1)
  key.position.set(2,4,3)
  const rim = new T.DirectionalLight(0xc7fff0,1.5)
  rim.position.set(-2,1,-2)
  scene.add(key,rim,new T.HemisphereLight(0xf2ffff,0xc3dbff,1.32))
  const camera = new T.PerspectiveCamera(32,1,.01,12)
  let model, previous, view, last, trophy, swimTime
  const controls = canvas.parentNode.querySelector('.fishOrbit')
  const toggle = controls.querySelector('[data-view="spin"]')
  const degrees = controls.querySelector('output')
  const points = new Map()
  const gap = () => {
    const [a,b] = points.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  controls.onclick = e => {
    const op = e.target.closest('button')?.dataset.view
    if (op === 'spin') view.toggle()
    if (op === 'head') view.detail(.33)
    if (op === 'tail') view.detail(-.33)
    if (op === 'all') view.detail(0)
  }
  canvas.onwheel = e => {
    e.preventDefault()
    view.magnify(Math.exp(-e.deltaY*.002))
  }
  const silhouette = new T.Box3()
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId, {x:e.clientX,y:e.clientY})
  }
  canvas.onlostpointercapture = e => points.delete(e.pointerId)
  canvas.onpointermove = e => {
    const p = points.get(e.pointerId)
    if (!p) return
    const old = points.size === 2 ? gap() : 0
    if (!old) view.drag(e.clientX-p.x,e.clientY-p.y)
    p.x = e.clientX
    p.y = e.clientY
    if (old) view.magnify(gap()/old)
  }
  return {
    show(species, landed) {
      trophy=landed
      view=turntable(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      points.clear()
      last=null
      swimTime=0
      if (previous===species) return
      if (model) {
        scene.remove(model)
        model.userData.dispose()
      }
      previous=species
      model=createFishModel(species)
      silhouette.setFromObject(model, true)
      scene.add(model)
    },
    draw(time) {
      const w=canvas.clientWidth, h=canvas.clientHeight
      if (!w || !h) return
      const ratio = Math.min(2, 2048/w)
      if (canvas.width!==Math.floor(w*ratio) || canvas.height!==Math.floor(h*ratio) || last===null) {
        renderer.setSize(w*ratio,h*ratio,false)
        camera.aspect=w/h
        // A longer lens keeps deep-bodied fish and the tail in frame when
        // turned end-on. Leave room for the ticks and the drag hint.
        const height = silhouette.max.y - silhouette.min.y
        const halfHeight = Math.max(.59/camera.aspect, height*.69, .24)
        camera.fov=trophy ? 16 : 32
        camera.position.z=trophy ? halfHeight/Math.tan(T.MathUtils.degToRad(camera.fov/2)) : Math.max(1.16,2.24/camera.aspect)
        camera.updateProjectionMatrix()
      }
      const dt = time - (last ?? time)
      last=time
      const { angle, pitch, zoom, focus } = view.step(dt)
      const degree = Math.round(T.MathUtils.euclideanModulo(angle*180/Math.PI,360))%360+'°'
      if (degrees.textContent !== degree) degrees.textContent=degree
      const caption = view.playing ? '暂停' : '旋转'
      if (toggle.textContent!==caption) toggle.textContent=caption
      if (view.playing) swimTime+=dt
      model.rotation.set(pitch,angle,0,'XYZ')
      model.position.y = -.5*(silhouette.min.y+silhouette.max.y)
      model.userData.swim(swimTime*3,.42)
      camera.position.x=focus*Math.cos(angle)
      if (camera.zoom!==zoom) {
        camera.zoom=zoom
        camera.updateProjectionMatrix()
      }
      renderer.render(scene,camera)
    },
  }
}

export function createFishing(scene, move, leave, onCatch) {
  const game = createAngling()
  const { state: s, records }=game
  const rig = fishingRig(scene)
  const ui=document.createElement('section')
  ui.id='fishUI'
  ui.hidden=true
  ui.setAttribute('aria-label','启真湖垂钓')
  ui.innerHTML=`
    <div class="fishTop">
      <div class="fishBrand">${icon}<div>启真湖垂钓<small>QIZHEN LAKE</small></div></div>
      <div id="zones" class="fishTabs">${buttons(sites.map(v=>v.zone))}</div>
      <div class="fishTools"><button id="fishBook"></button><button id="fishRank" hidden>排行榜</button><button id="leaveFish">离开 <kbd>E</kbd></button></div>
    </div>
    <div id="fishCentre"><b id="fishCue"></b><span id="fishRange"></span></div>
    <div class="fishBottom">
      <div id="fishBait"><div class="fishTabs">${buttons(baits)}</div><small></small></div>
      <div class="fishPanel">
        <div id="fishHint" role="status"></div>
        <div id="fishPower" hidden><i></i></div>
        <div id="fightBars" hidden>
          <label>线张力 <span class="dragBar"><i></i></span><b></b></label>
          <label>鱼体力 <span class="lifeBar"><i></i></span><b></b></label>
        </div>
        <div class="fishActions"><button id="reel"><span></span><kbd>空格</kbd></button><button id="pullBack">收竿</button></div>
      </div>
    </div>
    <div id="fishModal" hidden role="dialog" aria-modal="true" aria-labelledby="fishTitle">
      <div class="fishSheet">
        <div class="fishHeading">
          <b id="fishTitle"></b><span id="catchBadge" hidden></span>
          <button id="closeBook" aria-label="关闭">×</button>
        </div>
        <div class="fishContent">
          <div id="fishKinds"></div>
          <div class="fishInfo">
            <div class="fishStage">
              <canvas id="fishTank" aria-label="可拖动旋转的三维鱼模型"></canvas>
              <div class="fishOrbit">
                <output>0°</output>
                <button data-view="spin">暂停</button>
                <button data-view="head">鱼头</button>
                <button data-view="tail">尾鳍</button>
                <button data-view="all">全身</button>
              </div>
              <small>360° 观鱼 · 拖动翻转 · 滚轮或双指缩放</small>
            </div>
            <div class="fishDetails">
              <div id="fishName"></div><div id="fishNumbers"></div>
              <div id="catchStats" hidden>
                <div>体长<b id="catchLength"></b></div>
                <div>重量<b id="catchMass"></b></div>
                <div>抛距<b id="catchRange"></b></div>
              </div>
              <div><span id="fishRecord"></span><button id="prizeRank" hidden>查看排名</button></div>
              <button id="nextCast">放流 · 继续垂钓 <kbd>Enter</kbd></button>
            </div>
          </div>
        </div>
      </div>
    </div>`
  document.body.append(ui)
  const $ = q => ui.querySelector(q)
  const reel=$('#reel'), modal=$('#fishModal'), tabs=$('#zones')
  const text = (q,v) => {
    const target=$(q)
    if (target.textContent!==v) target.textContent=v
  }
  let tank, site, phase, input, openRanking, landedFor=0
  const bookCount = () => Object.keys(records).length + ' / ' + fishSpecies.length
  function info(species, caught) {
    tank ??= makeTank($('#fishTank'))
    tank.show(species, caught)
    const r=records[species.id]
    const stars = document.createElement('span')
    stars.textContent='★'.repeat(species.difficulty)+'☆'.repeat(5-species.difficulty)
    stars.setAttribute('aria-label','难度 '+species.difficulty+' 星')
    $('#fishName').replaceChildren(species.name,stars)
    text('#fishNumbers',caught ? site.name+' · '+s.zone+' · '+s.bait :
      species.zone+'　·　'+species.bait+'　·　'+species.length.join('–')+' cm')
    if (caught) {
      text('#catchBadge',s.first ? '首次钓获' : s.record ? '刷新重量纪录' : '成功上鱼')
      text('#catchLength',s.fish.length.toFixed(1)+' cm')
      text('#catchMass',mass(s.fish.weight))
      text('#catchRange',s.castDistance.toFixed(1)+' m')
    }
    text('#fishRecord',r ? '累计 '+r.count+' 尾　最重 '+mass(r.weight)+' / '+r.length+' cm' : '尚未钓获')
    for (const el of $('#fishKinds').children)
      el.setAttribute('aria-pressed',el.dataset.id===species.id)
  }
  function book(caught) {
    if (!modal.hidden || (caught ? s.phase!=='caught' : !idle(s.phase))) return
    $('.fishTop').inert=$('.fishBottom').inert=true
    modal.hidden=false
    modal.classList.toggle('trophy',caught)
    $('#fishKinds').hidden=$('#closeBook').hidden=caught
    $('#catchBadge').hidden=$('#catchStats').hidden=$('#nextCast').hidden=!caught
    $('#prizeRank').hidden=!openRanking||!caught
    text('#fishTitle', caught ? '本次鱼获' : '鱼类图鉴　'+bookCount())
    if (!caught) {
      $('#fishKinds').replaceChildren(...fishSpecies.map(f=>{
        const button=document.createElement('button')
        button.dataset.id=f.id
        button.textContent=(records[f.id] ? '✓ ' : '· ')+f.name
        button.onclick=()=>info(f,false)
        return button
      }))
      $('#fishKinds').scrollTop=0
    }
    info(caught ? s.fish.species : fishSpecies.find(f=>f.zone===s.zone && f.bait===s.bait),caught)
    $('.fishSheet').scrollTop=0
    $(caught?'#nextCast':'#closeBook').focus({preventScroll:true})
  }
  function closeBook() {
    modal.hidden=true
    $('.fishTop').inert=$('.fishBottom').inert=false
  }
  function releaseCatch() {
    if (modal.hidden || !game.releaseCatch()) return
    closeBook()
    drawHud()
  }
  function refreshTabs() {
    for (const el of tabs.children) el.setAttribute('aria-pressed',sites[el.dataset.i]===site)
    for (const el of $('#fishBait .fishTabs').children) el.setAttribute('aria-pressed',el.textContent===s.bait)
    const names=fishSpecies.filter(f=>f.zone===s.zone && f.bait===s.bait).map(f=>f.name)
    text('#fishBait small','偏好这款饵　'+names.join('、'))
    text('#fishBook','图鉴 '+bookCount())
  }
  function start(where=sites[0]) {
    site=where
    game.reset(site.zone)
    move(site)
    input=phase=null
    ui.hidden=false
    document.body.classList.add('angling')
    rig.place(site)
    refreshTabs()
    drawHud()
  }
  function stop() {
    if (ui.hidden) return
    closeBook()
    rig.hide()
    game.reset()
    ui.hidden=true
    document.body.classList.remove('angling')
    leave(site)
  }
  function down(id) {
    if (input!=null || !modal.hidden || s.phase==='caught') return
    input=id
    game.press()
  }
  function up(id) {
    if (input!==id) return
    input=null
    game.release()
  }
  reel.onpointerdown=e=>{
    if (e.button!==0) return
    reel.setPointerCapture(e.pointerId)
    down(e.pointerId)
  }
  reel.onlostpointercapture=e=>up(e.pointerId)
  reel.onpointerup=e=>up(e.pointerId)
  $('#leaveFish').onclick=stop
  $('#fishBook').onclick=()=>book(false)
  $('#closeBook').onclick=closeBook
  $('#nextCast').onclick=releaseCatch
  $('#pullBack').onclick=()=>{ game.reset(); input=null }
  tabs.onclick=e=>{
    if (idle(s.phase) && e.target.dataset.i) start(sites[e.target.dataset.i])
  }
  $('#fishBait').onclick=e=>{
    if (game.select(e.target.textContent)) refreshTabs()
  }
  function keyboard(e) {
    if (ui.hidden || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('#fishingClub[open]')) return
    e.stopImmediatePropagation()
    if (e.code==='Space') e.preventDefault()
    if (s.phase==='caught') {
      // The last reel input (including repeats and its eventual key-up)
      // must never dismiss the catch or charge another cast.
      e.preventDefault()
      if (e.type==='keydown' && !e.repeat && ['Enter','NumpadEnter'].includes(e.code)) releaseCatch()
      return
    }
    if (e.type==='keyup') {
      if (e.code==='Space') up('key')
      return
    }
    if (e.repeat) return
    if (!modal.hidden) {
      if (['Escape','KeyE','Space'].includes(e.code)) closeBook()
    } else if (e.code==='KeyE' || e.code==='Escape') stop()
    else if (e.code==='KeyI') book(false)
    else if (e.code==='Space') down('key')
  }
  window.addEventListener('keydown',keyboard,true)
  window.addEventListener('keyup',keyboard,true)
  window.addEventListener('blur',()=>up(input))
  function drawHud() {
    const p=s.phase, fight=p==='fight', waiting=p==='wait' || p==='nibble'
    const percent=Math.round(s.tension*100)
    if (phase!==p) {
      phase=p
      ui.dataset.phase=p
      tabs.hidden=$('#fishBait').hidden=!idle(p)
      $('#fishBook').disabled=!idle(p)
      $('#fishRank').hidden=!openRanking||!idle(p)
      $('#pullBack').hidden=idle(p) || p==='charge'
      $('#fightBars').hidden=!fight
      $('#fishPower').hidden=p!=='charge' && p!=='bite'
      $('#fishCentre').hidden=!(fight || waiting || p==='bite')
      if (p==='caught') {
        input=null
        landedFor=0
        refreshTabs()
        onCatch?.(s.fish, site)
      }
      text('#fishCue',fight ? '遛鱼' : p==='bite' ? '黑漂！' : p==='nibble' ? '试探咬饵' : '等候咬口')
    }
    const action = {ready:'按住蓄力', charge:'松开抛竿',cast:'抛竿中',wait:'提竿',nibble:'提竿',
      bite:'立即提竿',fight:s.held?'松开卸力':'按住收线',lost:'按住再抛',caught:'成功上鱼'}
    const hint = {
      ready:'按住空格或下方按钮蓄力，松开抛竿',
      charge:'预计落点 '+(4.5+10.5*s.power).toFixed(1)+' 米',
      cast:'鱼饵入水后，留意红色浮漂',
      wait:'等浮漂完全沉下再提竿', nibble:'鱼在试饵，先别提竿',
      bite:'浮漂沉没！立即按住提竿',
      fight: s.tension>.8 ? '快断线了！松手卸力' : s.slack>.1 ? '线太松了，立即收线' :
        s.surge && s.tension>.6 ? '鱼在冲刺，松手卸力' : '保持绿色张力，按住收线，松手卸力',
      lost:s.reason, caught:'已记录鱼获',
    }
    text('#fishHint',hint[p])
    text('#reel span',action[p])
    text('#fishRange',s.distance.toFixed(1)+' m')
    $('#fishPower i').style.width=100*(p==='bite' ? Math.max(0,1-s.age/s.window) : s.power)+'%'
    if (fight) {
      text('#fishCue',s.surge?'鱼在冲刺':'遛鱼')
      for (const [k,n] of [['.dragBar',percent],['.lifeBar',Math.round(s.stamina*100)]]) {
        $(k+' i').style.left=n+'%'
        text(k+' + b',n+'%')
      }
      ui.classList.toggle('risk',s.tension>.8 || s.slack>.1)
    }
    reel.classList.toggle('held',s.held)
  }
  return {
    start, stop,
    ranking(open) {
      openRanking=open
      $('#fishRank').onclick=$('#prizeRank').onclick=()=>openRanking()
      $('#fishRank').hidden=!openRanking||!idle(s.phase)
    },
    get site(){return ui.hidden ? null : site},
    get active() { return !ui.hidden },
    update(dt,time,camera) {
      if (ui.hidden) return
      if (modal.hidden && s.phase!=='caught') game.update(dt)
      drawHud()
      if (s.phase==='caught' && modal.hidden) {
        landedFor+=dt
        if (landedFor>=liftSeconds) book(true)
      }
      rig.update(s,dt,time,camera,landedFor)
      if (!modal.hidden) tank.draw(time)
    },
  }
}
