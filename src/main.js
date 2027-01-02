import { below, sameLevel, grade } from './garage.js'
import { inDonghai } from './donghai.js'
import { canBoard, inHarbor, harbor } from './harbor.js'
import { createVoyage } from './voyage.js'
import { teamPlay } from './teamPlay.js'
import { oceanRoute } from './expedition.js'
import { instructor, nearInstructor } from './contacts.js'
import { createBridge, bridgePoints, bridgeRoom, bridgeSpot, booth } from './oceanBridge.js'
import { libraryAt, libraryFloor, libraryStarts, librarySpot } from './libraryLevels.js'
import { zhihaiDoor } from './libraryBase.js'
import { createBoost } from './boost.js'
import { createMissions } from './missions.js'
import { createDisplay, loadCampus } from './display.js'
import './boost.css'
import { createJump } from './jump.js'
import './jump.css'
import * as T from 'three'
import { dress } from './appearance.js'
import { loadPortraits } from './faces.js'
import { encounters, separatePeople } from './encounters.js'
import { createSpawn } from './spawn.js'
import { createTraffic } from './traffic.js'
import { createBikes } from './bikes.js'
import { createKayaking } from './kayakHud.js'
import { loadLake } from './qizhenLake.js'
import { createFishingClub } from './fishingClub.js'
import { createFishing } from './fishing.js'
import sites from './lakeSites.json' with { type: 'json' }
import { transport } from './ride.js'
import { driverSeat } from './drivetrain.js'
import { branchStart, loadCampusCars } from './branches/cars.js'
import { hallViews } from './halls.js'
import { asset } from './assets.js'
import { createPedestrians } from './pedestrians.js'
import { strollMeeting } from './stroll.js'
import osm from './osm.json' with { type: 'json' }
import { buildSpiritStone } from './spiritStone.js'
import { makeKit } from './kit.js'
import { architecture } from './architecture.js'
import { loadLighthouse, createLighthouse } from './lighthouse.js'
import { createCampusFinish } from './campusFinish.js'
import { createCoastalWeather } from './coastalWeather.js'
import { createSocialCampus } from './socialCampus.js'
import { createErrands } from './campusErrands.js'
import { createWardrobe } from './wardrobe.js'
import { createContracts } from './contractsPhone.js'
import { createCloudSave, applyRestore } from './cloudSave.js'
import { ceremony } from './commencement.js'
import { createCampusExpansion } from './campusExpansion.js'
import { activityBooths } from './activityBooths.js'
import { createUniversity } from './university.js'
import { createStudentYear } from './studentYear.js'
import { createBlueWorld,blueDestinations as blueStations } from './blueWorld.js'
import { createRoomFriends } from './roomFriends.js'
import { createMyDorm } from './myDorm.js'
import { createIslandPhone } from './islandPhone.js'
import { createCampusPose } from './campusPose.js'
import { createIslandTime, stamp } from './islandTime.js'
import { updateNature } from './nature.js'
import { createNight } from './night.js'
import { trailStart } from './towerTrail.js'
import { addCampusDetails } from './campusDetails.js'
import { createInteriors } from './interiors.js'
import { pointAt, programs, relative, roomName } from './rooms.js'
import { grounds, ground, inside, northCampusRoutes } from './grounds.js'
import { inNorthPlaza } from './northGate.js'
import { createBasketball } from './basketball.js'
import { createSports } from './sports.js'
import { createTennis } from './tennis.js'
import { gym as gymLayout, gymCourt, gymFloor, gymStart, gymUpstairs } from './gym.js'
import { buildPerimeter } from './perimeter.js'
import { branchPerimeter } from './branchPerimeter.js'
import { createWalker, moveWithCollisions } from './walker.js'
import { starts, stops as homeStops, STONE, CHOIR } from './locations.js'
import { stations, closestStation } from './gymFloor.js'
import { createPingPong } from './pingPong.js'
import { createFieldGames } from './fieldGames.js'
import { createDining } from './dining.js'
import { createStudentCard } from './studentCard.js'
import { createMaxwell } from './maxwell.js'
import { createRoadRace } from './roadRace.js'
import { createGymGames } from './gymGames.js'
import { createServices, serviceStarts } from './services.js'
import { createTraining } from './training.js'
import { createChoir, choirStage } from './choir.js'
import { createSnakes, snakeStart } from './snakes.js'
import { setupMap, $, icon, notify } from './ui.js'

import { chooseCampus } from './branches/campus.js'
import { labelCampus } from './branches/selection.js'
import { xixi } from './branches/xixi.js'
import { huajiachi } from './branches/huajiachi.js'
import { zhijiang } from './branches/zhijiang.js'
import { buildZhijiang, mountainGrounds } from './branches/zhijiangScene.js'
import { loadLandmark, lightLandmark } from './branches/landmarks.js'
import { loadZhoushan, lightZhoushan, coastalMaterials, shadePorticos } from './zhoushan.js'
import { loadCats } from './catModel.js'
import { createCampusLife } from './campusLife.js'
import { dormRooms, dormRoomAt } from './dorms.js'
import { buildDistrict } from './branches/district.js'
import { branchGrounds } from './branches/gardens.js'
import { branchTraffic, campusWalks } from './branches/routes.js'
import { createAdventures } from './branches/adventures.js'

const search = location.search || document.documentElement.dataset.launch || ''
const campus = chooseCampus(search, [xixi, huajiachi, zhijiang])
const data = campus?.data ?? northCampusRoutes(osm)
const stops = campus?.stops ?? homeStops
const frameBounds = campus?.frame ?? { left: -450, right: 860, top: -500, bottom: 1610, x: 64, z: 0 }
const maxDrone = campus ? Math.min(1600, campus.frame.size * 1.07) : 945
if (campus) labelCampus(campus)
const clamp = T.MathUtils.clamp
const canvas = $('#world')
const hud = $('#hud')
const loading = $('#loading')
function failed(message) {
  canvas.inert = hud.inert = true
  document.querySelector('dialog[open]')?.close()
  loading.classList.remove('done')
  loading.querySelector('p').textContent = message
}
async function start() {
  if(!campus)applyRestore()
  const display = createDisplay(canvas)
  const { scene, camera, mobile, sample, render } = display
  const params = new URLSearchParams(search)
  let savedWorld = {}
  if(!campus)try{savedWorld=JSON.parse(localStorage.getItem('zhoushan.world.1'))||{}}catch{}
  const timePresets={day:9.5, dawn:6.08, dusk:18, night:21}
  const clock=campus?null:createIslandTime(savedWorld,{hour:timePresets[params.get('time')],weather:params.get('weather')})
  let quality = [0,1,2,3].includes(savedWorld.quality)? savedWorld.quality : mobile ? 1 : 2
  function saveWorld(){
    if(clock)try{localStorage.setItem('zhoushan.world.1',JSON.stringify({...clock.snapshot(),quality}))}catch{}
  }
  window.addEventListener('pagehide',saveWorld)
  let stopped = false
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    stopped = true
    failed('图形设备已断开，恢复后将重新载入。也可以刷新页面重试。')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const walker = createWalker(scene)
  const model = !campus && loadLighthouse()
  const lakeModel = !campus && loadLake()
  const landmarkReady = campus ? loadLandmark(campus.id, campus.landmarks) : loadZhoushan()
  const catsReady = !campus && loadCats()
  const lightBuildings = campus ? lightLandmark : lightZhoushan
  const carsReady = campus && loadCampusCars(campus)
  let landmark
  const loader = loadCampus(loading, [walker.ready, loadPortraits()])
  const sky = new T.TextureLoader().load(asset('textures/sky.jpg'))
  sky.colorSpace = T.SRGBColorSpace
  sky.mapping = T.EquirectangularReflectionMapping
  const dusk = new T.TextureLoader().load(asset('textures/dusk.jpg'))
  dusk.colorSpace = T.SRGBColorSpace
  dusk.mapping = T.EquirectangularReflectionMapping
  const kit = makeKit(scene, sky)
  if (!campus) coastalMaterials(kit)
  const sun = new T.DirectionalLight(),
    ambient = new T.HemisphereLight()
  sun.castShadow = true
  const resolution = mobile ? 1536 : 3072
  sun.shadow.mapSize.set(resolution, resolution)
  sun.shadow.normalBias = 0.032
  sun.shadow.bias = -0.000075
  const fill = new T.PointLight(0xfff4e9, 0, 2.8)
  scene.add(ambient, sun, sun.target, fill)
  const night = createNight(scene, kit, sun, ambient)
  const skies=campus?null:createCoastalWeather({scene,sky,dusk,sun,ambient,night,display})
  function setQuality(n){
    quality=n
    display.quality(n,sun)
    saveWorld()
  }
  if(clock)display.quality(quality,sun)
  let lighthouse,phase,minute,phone
  let evening = false,
    isNight = false,
    mode = 0
  function light() {
    sun.color.set(evening ? 0xffad6a : 0xfff0da)
    sun.intensity = evening ? 2.5 : 2.84
    ambient.color.set(evening ? 0xffdfd5 : 0xe1efff)
    ambient.groundColor.set(evening ? 0x967970 : 0xaca199)
    ambient.intensity = evening ? 1.28 : data.hillside ? 1.82 : 1.49
    scene.fog = new T.FogExp2(evening ? 0xe9b594 : 0xc3d8e5, evening ? 0.00185 : 0.00146)
    scene.background = evening ? dusk : sky
    kit.glass.envMap = scene.background
    kit.glass.emissive.set(evening ? 0x623411 : 0x000000)
    scene.backgroundRotation.y = evening ? 1.75 : 2.78
    scene.backgroundIntensity = evening ? 1.12 : 1.13
    night.set(isNight)
    lighthouse?.setNight(isNight)
    lightBuildings(landmark, isNight, evening, scene.background)
    const current = isNight ? '夜间' : evening ? '黄昏' : '晴昼'
    const next = isNight ? '晴昼' : evening ? '夜间' : '黄昏'
    $('#time').innerHTML = '<i>' + icon(isNight ? 'moon' : evening ? 'sunset' : 'sun') + '</i><span>' + current + '</span>'
    $('#time').title = '切换至' + next + '（T）'
    $('#time').setAttribute('aria-label', current + '，' + $('#time').title)
  }
  function setNight() {
    if(clock)return changeWorld({hour:21})
    evening = false
    isNight = true
    light()
  }
  function syncTime(){
    const s=clock.s
    if(phase!==s.phase){
      phase=s.phase
      isNight=phase==='night'
      evening=phase==='dawn'||phase==='dusk'
      light()
      minute=''
    }
    if(career?.season==='winter'&&s.rain>.04)s.label=s.key==='storm'?'暴风雪':s.rain>.55?'大雪':'小雪'
    const label=stamp(s.hour)+' '+s.label
    if(minute!==label){
      $('#time span').textContent=label
      $('#time').setAttribute('aria-label',label+' · 切换时段')
      minute=label
    }
  }
  function changeWorld(options){
    clock.set(options)
    syncTime()
    saveWorld()
  }
  $('#time').onclick = () => {
    if(clock)return changeWorld({hour:({dawn:9.5,day:18,dusk:21,night:6.08})[clock.s.phase]})
    if (evening) return setNight()
    evening = !isNight
    isNight = false
    light()
  }
  light()
  await loader.phase(campus ? '正在搭建' + campus.name + '…' : '正在搭建南门和图书馆…')
  const towerModel = await model
  landmark = await landmarkReady
  if (landmark) {
    scene.add(landmark)
    lightBuildings(landmark, isNight, evening, scene.background)
  }
  const entries = campus ? buildDistrict(kit, scene, campus, !!landmark) :
    architecture(kit, data, ground, towerModel, landmark)
  if (data.hillside) buildZhijiang(kit, campus, landmark)
  if (!campus) lighthouse = createLighthouse(scene, towerModel, ground)
  if (!campus) shadePorticos(scene, kit.entryLights)
  const bridge = !campus && createBridge(scene,kit)
  if(bridge)entries.push(bridge.e)
  const library = !campus && entries.find(e=>e.kind==='library')
  const gym = entries.find(e => e.gym)
  const sports = gym ? [...data.sports, gymCourt(gym)] : data.sports
  createSports(scene, sports, kit.colliders, campus ? 0.06 : undefined)
  await loader.phase('正在铺设道路与湖岸…')
  const routes = campus && branchTraffic(campus, await carsReady)
  const terrain = data.hillside ? mountainGrounds(scene, kit, campus, routes) : campus
    ? branchGrounds(scene, kit, campus, entries, routes)
    : grounds(scene, kit, data, await lakeModel)
  const { waterUpdate, surfaceHeight } = terrain
  const streets=campus?null:createCampusFinish(scene,kit,data,surfaceHeight)
  const boundary = campus ? branchPerimeter(campus) : terrain.perimeter
  const nearEdge = campus
    ? buildPerimeter(kit, boundary.paths, boundary.gates, boundary.rails, terrain.fenceHeight)
    : terrain.nearEdge
  const edgeNotice = $('#campusEdge')
  if (!campus) {
    addCampusDetails(scene, kit, data, ground)
    buildSpiritStone(kit)
    choirStage(kit, surfaceHeight)
  }
  await loader.phase('正在准备校园交通…')
  const traffic = createTraffic(scene, kit, data, surfaceHeight, routes)
  const basketball = createBasketball(scene, sports, walker.root.position)
  const leap = createJump()
  const driverEye = new T.Vector3(),
    vertical = new T.Vector3(0, 1, 0)
  const cycles = createBikes(scene, kit, data, surfaceHeight, routes?.bikes)
  const kayaking = campus ? { boats: [], update() {}, draw() {} } : createKayaking(scene)
  const boost = createBoost(scene, surfaceHeight, routes?.boosts)
  const rides = transport(traffic, cycles, kit.colliders, kayaking)
  let social,
    spawn,
    life,
    lastDrag = 0
  kit.finish()
  const interiors = createInteriors(scene, kit, entries, !campus)
  const tower = entries.find((e) => e.kind === 'tower')
  const velocity = new T.Vector2(),
    desired = new T.Vector2()
  let room = null,
    near = null,
    deck = false,
    tight = 0,
    runBlend = 0,
    normalFov = 52,
    actionKey = ''
  const action = $('#action')
  const pos = walker.root.position,
    fly = new T.Vector3(),
    focus = new T.Vector3()
  const keys = new Set(),
    joy = new T.Vector2()
  let yaw = 0,
    pitch = 0,
    distance = 5.65,
    drone = 805,
    bodyAngle = 0,
    walkingYaw = 0
  let showedGateTip = false,
    speed = 0,
    run = false,
    photo = false,
    lastMove = 0
  let selfie = null, sipTime=0, personalPose, posing=false
  const restoreHud=document.createElement('button')
  restoreHud.id='restoreHud'
  restoreHud.hidden=true
  restoreHud.textContent='返回界面'
  document.body.append(restoreHud)
  restoreHud.onclick=()=>{ hud.classList.remove('off');restoreHud.hidden=true }
  function hideHUD(){
    hud.classList.toggle('off')
    restoreHud.hidden=!mobile||!hud.classList.contains('off')
  }
  function endPortrait() {
    if (!selfie) return
    selfie = null
    fill.intensity = 0
    $('#selfie').setAttribute('aria-pressed', 'false')
  }
  $('#selfie').onclick = () => {
    if (leap.airborne) return
    if (selfie) return endPortrait()
    if (basketball.playing) return notify('请先按 E 放球')
    if (rides.vehicle || mode === 2) return notify('请先回到步行状态')
    if (mode !== 0) setMode(0)
    selfie = { orbit: 0.14, tilt: -0.045, height: 0.52 }
    $('#selfie').setAttribute('aria-pressed', 'true')
  }
  function setMode(to) {
    endPortrait()
    if (to === 2 && mode !== 2) {
      basketball.drop()
      social?.cancel()
      walkingYaw = yaw
      if (!campus && pos.z>500) fly.set(pos.x,0,pos.z)
      else fly.set(frameBounds.x, 0, frameBounds.z)
      drone = maxDrone
      yaw = campus ? 0 : 0.11
      pitch = campus ? -1.33 : -1.22
    } else if (to !== 2) {
      if (mode === 2) yaw = walkingYaw
      pitch = to === 0 ? -0.096 : 0
      if (rides.vehicle) {
        lastDrag = 0
        yaw = rides.vehicle.yaw
        const { bike, kayak } = rides.vehicle
        if (kayak) pitch = to === 1 ? -0.28 : -0.285
        else if (bike) pitch = to === 1 ? -0.23 : -0.145
        else pitch = to === 0 ? -0.288 : driverSeat(rides.vehicle) ? -0.17 : -0.13
      }
    }
    mode = to
    const span = mode === 2 ? Math.max(530, (campus?.frame.size ?? 0) / 2) : 81
    Object.assign(sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 1,
      far: mode === 2 ? 2000 : 620,
    })
    sun.shadow.camera.updateProjectionMatrix()
    document
      .querySelectorAll('[data-mode]')
      .forEach((el) => el.setAttribute('aria-pressed', Number(el.dataset.mode) === mode))
    const cockpit = mode === 1 && !!driverSeat(rides.vehicle)
    const paddling = mode === 1 && rides.vehicle?.kayak
    camera.near = mode === 2 ? 1.4 : cockpit || paddling ? 0.042 : 0.19
    normalFov = paddling ? 76 : cockpit ? 73 : mode === 1 ? 69 : mode === 2 ? 56 : 52
    camera.fov = normalFov
    velocity.set(0, 0)
    camera.updateProjectionMatrix()
  }
  function clearTraveller() {
    life?.clear()
    leap.reset()
    basketball.drop()
    social?.cancel()
    rides.leave(true)
    run = false
    $('#run').setAttribute('aria-pressed', 'false')
    keys.clear()
    velocity.set(0, 0)
    speed = 0
    lastDrag = 0
  }
  function travelTo(i) {
    clearTraveller()
    const [name, x, z, a, height] = stops[i]
    keys.clear()
    room = near = null
    deck = false
    tight = 0
    const reading = name === STONE.name
    setMode(reading ? 1 : 0)
    yaw = bodyAngle = a
    if (reading && camera.aspect < 1) {
      // Step back on a tall screen to keep both ends of the inscription in frame.
      pos.set(x - 2.15, surfaceHeight(x - 2.15, z, height) + 0.005, z)
      camera.fov = 88
      camera.updateProjectionMatrix()
    } else {
      pos.set(x, surfaceHeight(x, z, height) + 0.005, z)
    }
    speed = 0
    distance = i === 0 ? 6.55 : 6.15
    pitch = campus ? stops[i][5] ?? -0.08 : [
      -0.064, 0.068, -0.025, -0.255, 0.027, -0.267, 0, 0.04, 0.02, -0.048, -0.112, 0.025, 0.09, -0.09, -0.126,
      0.023, 0.023, -0.09, -0.19, -.15, -.065,
    ][i] ?? -.12
    if (!campus && name===harbor[0]) {
      distance = 10
      pitch = -.18
      camera.fov = camera.aspect<1 ? 77 : 64
      camera.updateProjectionMatrix()
    }
    if (!campus && i === 3 && camera.aspect < 0.85) {
      pitch = -0.23
      camera.fov = 67
      camera.updateProjectionMatrix()
    }
    if (i === 0 && camera.aspect < 0.85) {
      camera.fov = 68
      camera.updateProjectionMatrix()
      distance = 5.3
    }
    normalFov = camera.fov
    map(pos.x, pos.z, yaw, true)
    if (loading.classList.contains('done') && !(campus && i === 0) && name!==harbor[0]) notify('已到达 · ' + name)
  }
  function visit(e, where) {
    if(e.kind==='makers'&&!where?.point){
      if(where==='outside') return setPosition({x:booth.x+2,z:booth.z,yaw:-Math.PI/2,name:'图书馆北侧 · 海创空间'})
      where={point:bridgePoints.center}
    }
    clearTraveller()
    const exit = where === 'outside',
      jumpUp = where === 'deck'
    deck = jumpUp
    const bay = where === 'left' ? -1 : where === 'right' ? 1 : 0
    setMode(jumpUp || (bay && mode === 1) ? 1 : 0)
    yaw = bodyAngle = jumpUp ? -0.76 : -e.rot
    pitch = jumpUp ? -0.19 : bay ? -0.14 : -0.09
    distance = exit ? 4.72 : 5.3
    speed = 0
    if (!campus && !exit && (where?.point || (bay && e.kind==='canteen'))) {
      const [u,v,heading=0] = where.point || (bay<0 ? [-3.6,-3.2,-1.19] : [4.55,-7.7,0])
      setMode(1)
      yaw=bodyAngle=heading-e.rot
      pitch=-.13
      const [x,z]=pointAt(e,u,v)
      pos.set(x,e.base,z)
      room={e,x:u,z:v}
      near=null
      tight=1
      interiors.update(pos,0,false)
      map(x,z,yaw,true,room)
      return
    }
    if (e.gym && (bay || where?.id)) {
      const station = where.id ? where : stations[bay < 0 ? 1 : 3]
      const u = station.x, v = station.stand
      const [x,z] = pointAt(e,u,v)
      pos.set(x, gymFloor(e,u,v), z)
      room = {e, x:u, z:v}
      near = null
      tight = 1
      pitch = -.17
      map(x,z,yaw,true,room)
      return
    }
    if (e.gym && where === 'court') {
      const start = gymStart(e)
      pos.set(start.x, start.y, start.z)
      yaw = bodyAngle = start.yaw
      pitch = -.13
      room = { e, x: start.u, z: start.v }
      near = null
      tight = 1
      map(pos.x, pos.z, yaw, true, room)
      return
    }
    if (e.hall && !exit) {
      const [u, z, heading] = hallViews[e.kind][+(bay > 0)]
      const [x, Z] = pointAt(e, u, z)
      yaw = bodyAngle = heading - e.rot
      pitch = -0.29
      distance = 4.08
      room = { e, x: u, z }
      pos.set(x, e.base, Z)
      near = null
      tight = 1
      map(x, Z, yaw, true, room)
      return
    }
    const u = jumpUp ? Math.sin(yaw) * 2.89 : bay * 6.4
    const z = jumpUp
      ? -4 - Math.cos(yaw) * 2.89
      : exit
        ? e.kind === 'tower'
          ? 2.38
          : 4.62
        : bay
          ? -8.54
          : e.kind === 'tower'
            ? -2.6
            : -2.74
    const [x, Z] = pointAt(e, u, z)
    pos.set(x, deck ? e.base + 24.54 : e.base, Z)
    tight = exit ? 0 : 1
    room = exit ? null : { e, x: u, z }
    $('#toast').classList.remove('show')
    near = exit ? e : null
    map(x, Z, yaw, true, room, deck)
    if (jumpUp) notify('启真塔 · 观景台')
  }
  const findFriends = () => strollMeeting(pedestrians.people.filter(p => p.strollGroup))
  const map = setupMap(data, travelTo, entries, visit, rides.vehicles, (vehicle) => {
    const point = rides.getPoint(vehicle.bike, vehicle)
    if (point) setPosition(point)
    else notify('车旁空间不足，请选择其他车辆')
  }, campus, setPosition, boundary, findFriends)
  function setPosition(p) {
    const saved = libraryAt(library,p)||bridgeRoom(bridge?.e,p)
    if(saved) return visit(saved.e,{point:[saved.x,saved.z,p.yaw+saved.e.rot]})
    clearTraveller()
    room = near = null
    deck = !!p.deck
    setMode(deck || p.indoor ? 1 : 0)
    yaw = bodyAngle = p.yaw
    pitch = p.pitch ?? (deck ? -0.21 : !campus && p.name === stops[3][0] ? -0.29 : -0.1)
    if (!campus && p === trailStart) {
      pitch = 0.16
      // Fit the summit and the first wayfinding lamp in the same shot.
      camera.fov = normalFov = 64
      camera.updateProjectionMatrix()
    }
    tight = p.indoor ? 1 : 0
    distance = p.pitch ? 3.35 : 5.5
    pos.set(p.x, deck ? tower.base + 24.54 : surfaceHeight(p.x, p.z, p.y) + 0.005, p.z)
    if (!deck) moveWithCollisions(pos, 0, 0, kit.colliders)
    notify(p.name)
  }
  function perform(kind) {
    if (leap.airborne) return
    if (basketball.playing) return notify('请先按 E 放球')
    if (mode !== 2 && !rides.vehicle && active()) {
      social.begin(kind, yaw)
      if (kind === 'punch') velocity.multiplyScalar(0.1)
    }
  }
  $('#wave').onclick = () => perform('wave')
  $('#kick').onclick = () => perform('kick')
  $('#punch').onclick = () => perform('punch')
  let vista = null
  const skipVista = $('#skipVista')
  function endVista() {
    vista = null
    hud.classList.remove('vista')
    skipVista.hidden = true
  }
  function showTower() {
    endPortrait()
    keys.clear()
    vista = { time: 0, still: matchMedia('(prefers-reduced-motion: reduce)').matches }
    hud.classList.add('vista')
    skipVista.hidden = false
  }
  skipVista.onclick = endVista
  $('#towerView').onclick = showTower
  $('#descend').onclick = () => visit(tower, 'inside')
  function deckAction() {
    if (lighthouse.lit || (missions.beaconActive && !missions.beaconReady)) return '返回塔内'
    return isNight ? '点亮灯塔' : '切换夜间'
  }
  function useDeck() {
    const label = deckAction()
    if (label === '返回塔内') return visit(tower, 'inside')
    if (label === '切换夜间') return setNight()
    if (missions.beaconActive) {
      if (!missions.ignite()) return
    } else {
      lighthouse.setBeacon(true)
      notify('启真塔已点亮')
    }
    showTower()
  }
  const fishing = !campus && createFishing(scene, (site) => {
    clearTraveller()
    near = room = null
    deck = false
    setMode(1)
    normalFov = camera.fov = camera.aspect < .85 ? 67 : 52
    camera.near = .08
    camera.updateProjectionMatrix()
    pos.set(site.x, surfaceHeight(site.x, site.z) + .005, site.z)
    yaw = bodyAngle = site.yaw
    pitch = -.2
  }, (site) => {
    setMode(0)
    yaw = bodyAngle = site.yaw
    pitch = -.25
    distance = 4.7
    keys.clear()
  }, (fish,site)=>{contracts?.record('catch');league?.catch(fish,site);term?.event("catch")})
  function fishingSpot() {
    if (!campus && !room && !deck && !rides.vehicle && mode !== 2)
      return sites.find(site => Math.hypot(pos.x-site.x,pos.z-site.z) < 2.55)
  }
  const tennis = createTennis(scene, data.sports, walker, () => {
    clearTraveller()
    room = near = null
    setMode(0)
  }, angle => {
    keys.clear()
    setMode(0)
    yaw = bodyAngle = angle
    pitch = -.15
    distance = 5.5
  })
  function tennisSpot() {
    if (!room && !deck && !rides.vehicle && mode !== 2 && !tennis.active) return tennis.near(pos)
  }
  function startPaddling() {
    travelTo(3)
    rides.refresh(pos, 0, false)
    interact()
  }
  let booths,contracts,cloud,graduation,career,wardrobe,expansion,term,blue,league,friends,errands,myDorm,socialCampus,activity, pingPong, training, choir, snakes, voyage, team, field, dining, services, card, roadRace, gymGames, maxwell
  function goToAction(id) {
    if (oceanRoute.includes(id)) return travelTo(stops.indexOf(harbor))
    if (id === 'stroke') return life.go('cat', life.firstCat)
    visit(gym, stations.find(s => s.id === id))
  }
  function actionGoal(id) {
    if (oceanRoute.includes(id)) return {x:harbor[1],z:harbor[2],label:'登上紫金港号'}
    if (id === 'stroke') {
      const {x, z} = life.firstCat.root.position
      return {x, z, label:'摸摸金桔'}
    }
    const s = stations.find(s => s.id === id)
    const [x,z] = pointAt(gym,s.x,s.stand)
    return {x,z,label:s.name}
  }
  function nearbyActivity() {
    if (campus || mode === 2 || rides.vehicle || deck || basketball.playing || leap.airborne) return
    if (life?.collecting) return
    if(!room&&booths?.near(pos))return {id:'recruitment',name:'百团招新 · 社团签到'}
    if(!room&&blue){const shore=blue.near(pos);if(shore)return shore}
    if(room&&!life?.label){const lecture=career?.spot(room)||term?.spot(room);if(lecture)return lecture}
    const extra=expansion?.spot(room,pos)
    if(extra)return extra
    if(myDorm?.atHome(room)&&!life?.label)return {id:'myDorm',name:'布置寝室'}
    if (!room && nearInstructor(pos)) return {id:'instructor',name:'请教林老师'}
    if (!room && canBoard(pos.x,pos.z)) return {id:'zijin',name:team?.session.count?'登船加入队友':'驾驶紫金港号'}
    if (!room && Math.hypot(pos.x-CHOIR.x,pos.z-CHOIR.z) < 3.6)
      return {id:'choir',name:'合唱校歌'}
    if(room?.e.kind==='maxwell')return {id:'maxwell',name:'麦斯威 · 点单'}
    if(room?.e.kind==='oceanLab')return {id:'robotHall',name:'进入智海楼主厅'}
    const meal=dining?.spot(room)
    if(meal?.recycle)return meal
    return bridgeSpot(room,pos) || librarySpot(room) || meal || services?.spot(room) || closestStation(room) || socialCampus?.spot(room,pos)
  }
  function startActivity(spot) {
    if (activity || !spot) return
    if(spot.id==='expansion')return expansion.enter(spot)
    if(spot.id==='recruitment')return career.open('events')
    if(spot.id==='uniLab')return career.enter()
    if(spot.id==='semester')return term.enter(spot.action)
    if(spot.id==='socialCampus')return socialCampus.interact(spot)
    if (spot.id==='instructor') return missions.welcome({contact:instructor})
    if (spot.id==='toBridge')return visit(bridge.e,{point:room?.e.kind==='canteen'?bridgePoints.north:bridgePoints.south})
    if (spot.id==='showLab')return visit(bridge.e,{point:bridgePoints.center})
    if (spot.id==='windLab')return notify('海上风电实验 · '+bridge.operate())
    if (spot.id==='toFood')return visit(entries.find(e=>e.kind==='canteen'),{point:bridgePoints.food})
    if (spot.id==='toStreet')return visit(bridge.e,'outside')
    if (spot.id==='toLibrary')return visit(libraryFloor(library,2),{point:libraryStarts.bridge})
    if (spot.id==='robotHall')return visit(entries.find(e=>e.name==='智海楼'),'inside')
    if (spot.id==='libraryLift')return visit(libraryFloor(library,spot.level),{point:libraryStarts[spot.level]})
    if (spot.point) return visit(room.e,spot)
    if (spot.id==='books'||spot.id==='shop') return card.open(spot.id)
    clearTraveller()
    endPortrait()
    touches.clear()
    stick.onlostpointercapture()
    activity = spot.id==='ceremony'?graduation:Object.hasOwn(blueStations,spot.id)?blue:spot.id==='myDorm'?myDorm:spot.id==='maxwell'? maxwell : spot.id==='billiards'||spot.id==='swim' ? gymGames : spot.id === 'carpool' ? team.carpool : spot.id === 'zijin' ? voyage : spot.id === 'choir' ? choir : spot.id === 'pingpong' ? pingPong
      : spot.id === 'canteen' ? dining : spot.service ? services : training
    hud.inert = true
    document.body.classList.add('activity')
    walker.root.visible = activity === training
    camera.near = .035
    camera.updateProjectionMatrix()
    activity.start(activity === pingPong ? spot.x : activity === services ? spot : spot.id)
  }
  function endActivity() {
    const last = activity
    if (!last) return
    activity = null
    last.stop()
    keys.clear()
    hud.inert = false
    document.body.classList.remove('activity')
    walker.root.visible = true
    setMode(0)
    if (last===voyage) notify('已返回惠民桥码头 · 按 E 再次登船')
    if (last === training && missions.mainHint) notify(missions.mainHint)
  }
  function interact() {
    if (mode === 2 || leap.airborne || !active()) return
    const spot = nearbyActivity()
    if (spot) return startActivity(spot)
    if (!rides.vehicle && !basketball.playing && life?.interact()) return
    if (!rides.vehicle && (basketball.playing || basketball.label) && basketball.interact()) {
      social.cancel()
      endPortrait()
      return
    }
    if (rides.vehicle) {
      const heading = rides.vehicle.yaw,
        p = rides.leave()
      if (p) setPosition(p.name ? p : { x: p.x, y: p.y, z: p.z, yaw: heading, name: '已下车' })
      return
    }
    if (rides.label && rides.board()) {
      social.cancel()
      keys.clear()
      setMode(0)
      yaw = bodyAngle = rides.vehicle.yaw
      distance = rides.vehicle.kayak
        ? 5.12
        : rides.vehicle.bike
          ? 5.5
          : rides.vehicle.type === 'bus'
            ? 10.6
            : driverSeat(rides.vehicle)
              ? 6.8
              : 8.1
      pos.copy(rides.vehicle.position)
      lastDrag = 0
      return
    }
    const site = fishingSpot()
    if (site) return fishing.start(site)
    const court = tennisSpot()
    if (court) return tennis.start(court)
    const speaker = pedestrians.speaker(pos)
    if (speaker) {
      keys.clear()
      velocity.set(0, 0)
      endPortrait()
      social.cancel()
      pedestrians.react(speaker, 'wave', pos)
      missions.welcome(speaker)
      return
    }
    if (deck) useDeck()
    else if (room?.e.kind === 'tower') visit(tower, 'deck')
    else if (room) visit(room.e, 'outside')
    else if (near) visit(near, 'inside')
  }
  action.onclick = interact
  $('#hostPin').onclick = () => {
    if (pedestrians.canTalk(pos) && !rides.label) interact()
    else notify('走近后按 E 或点对话按钮')
  }
  const rooms = [$('#leftRoom'), $('#rightRoom')]
  const gymLevel = $('#gymLevel')
  function upstairs() {
    return room?.e.gym && gymUpstairs(room.x, room.z)
  }
  gymLevel.onclick = () => {
    if(!campus&&mode!==2&&!leap.airborne&&['library','canteen','student'].includes(room?.e.kind))return startActivity({id:'toBridge'})
    if (room?.e.gym && mode !== 2 && !leap.airborne && !basketball.playing)
      visit(room.e, upstairs() ? 'inside' : 'court')
  }
  function bedroomOffset() {
    return room?.e.residence && room.z < -11.85 ? (room.e.twinDepth && room.z < -15.19 ? 4 : 2) : 0
  }
  const otherFloors=()=>[1,2,4].filter(n=>n!==(room?.e.libraryLevel||1))
  function visitSide(i) {
    if (leap.airborne || basketball.playing || upstairs()) return
    if(room?.e.kind==='makers'&&mode!==2)return startActivity({id:i?'toFood':'toLibrary'})
    if(library && room?.e.kind==='library' && mode!==2)return startActivity({id:'libraryLift',level:otherFloors()[i]})
    if (mode !== 2 && room?.e.residence)
      return life.go('tour', room.e, dormRooms(room.e.kind)[bedroomOffset() + i])
    if (mode !== 2 && room?.e.half > 10) visit(room.e, i ? 'right' : 'left')
  }
  rooms.forEach((btn, i) => (btn.onclick = () => visitSide(i)))
  function refreshAction() {
    let label = ''
    if (mode !== 2 && !basketball.playing && !leap.airborne) {
      const spot = nearbyActivity()
      if (spot) label = spot.name
      else if (life?.label) label = life.label
      else if (basketball.label || rides.label) label = basketball.label || rides.label
      else if (fishingSpot()) label = '开始垂钓'
      else if (tennisSpot()) label = '网球单打'
      else if (pedestrians.canTalk(pos)) label = '和' + pedestrians.speaker(pos).name + '聊聊'
      else if (deck) label = deckAction()
      else if (room?.e.kind === 'tower') label = '登上观景台'
      else if (room) label = '回到楼外'
      else if (near) label = '进入' + (near.kind === 'medical' ? '校医院' : near.name)
    }
    const onCourt = upstairs()
    const pair = mode !== 2 && (room?.e.half > 10 || room?.e.kind==='makers') && !onCourt
    const side = pair && room.e.residence
      ? dormRooms(room.e.kind).indexOf(dormRoomAt(room.e.kind, room.x, room.z))
      : pair && room.e.hall
        ? programs[room.e.kind].indexOf(roomName(room.e, room.x, room.z))
        : pair && room.z < -5 && Math.abs(room.x) > 2.3
          ? Number(room.x > 0)
          : -1
    const key = label + (room?.e.libraryLevel||0) + (room?.e.kind || '') + side + (onCourt ? '2F' : '') + bedroomOffset()
    if (key === actionKey) return
    actionKey = key
    action.classList.toggle('hostAction', label.endsWith('聊聊'))
    action.classList.toggle('lightAction', label === '点亮灯塔')
    $('#descend').hidden = !deck || label === '返回塔内'
    $('#towerView').hidden = !deck || label !== '返回塔内'
    $('#indoor').hidden = !label
    const skywalk=!campus&&room?.e.libraryLevel!==2&&['library','canteen','student'].includes(room?.e.kind)
    gymLevel.hidden = !room?.e.gym && !skywalk
    if(skywalk)gymLevel.querySelector('span').textContent='连廊'
    if (room?.e.gym) gymLevel.querySelector('span').textContent = onCourt ? '一楼门厅' : '二楼篮球场'
    action.querySelector('span').textContent = label
    rooms.forEach((btn, i) => {
      btn.hidden = !pair
      if (pair) {
        const index = i + bedroomOffset()
        if(library&&room.e.kind==='library'){
          btn.querySelector('span').textContent=({1:'一楼归架',2:'二楼大堂',4:'四楼自习'})[otherFloors()[i]]
          btn.removeAttribute('aria-pressed')
          return
        }
        btn.querySelector('span').textContent = room.e.residence
          ? dormRooms(room.e.kind)[index].name : programs[room.e.kind][index]
        btn.setAttribute('aria-pressed', index === side)
      }
    })
  }
  travelTo(0)
  document.querySelectorAll('[data-mode]').forEach((el) => (el.onclick = () => setMode(+el.dataset.mode)))
  $('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('当前浏览器不支持全屏')
    }
  }
  $('#shot').onclick = () => {
    photo = true
  }
  $('#run').onclick = () => {
    $('#run').setAttribute('aria-pressed', (run = !run))
  }
  // Window shortcuts bypass inert elements. Keep them locked with the HUD.
  const active = () => !hud.inert && !document.querySelector('dialog[open]')
  const jumpButton = document.createElement('button')
  jumpButton.id = 'jump'
  jumpButton.className = 'glass'
  jumpButton.textContent = '跳'
  jumpButton.setAttribute('aria-label', '跳跃')
  jumpButton.title = '跳跃（空格）'
  jumpButton.hidden = true
  hud.append(jumpButton)
  const canJump = () => mode !== 2 && !rides.vehicle && !basketball.playing
  function takeOff() {
    if (!active() || !canJump() || (social.action && social.action.kind !== 'wave')) return
    if (!leap.launch(pos.y, room || near)) return
    social.cancel()
    endPortrait()
  }
  jumpButton.onclick = takeOff
  $('#challenge').onclick = () => {
    if (!rides.vehicle?.kayak || !active() || mode === 2) return
    kayaking.challenge()
    if (kayaking.race.next === 0) setMode(mode)
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (activity) {
      if (document.querySelector('dialog[open]')) return
      if ((activity===graduation || activity===blue || activity===myDorm || activity===voyage || activity===dining || activity===services || activity===maxwell || activity===gymGames) && activity.key?.(e)) return
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyE')) {
        e.preventDefault()
        endActivity()
      }
      return
    }
    if (vista && e.code !== 'KeyP') {
      endVista()
      if (e.code === 'Escape' || e.code === 'KeyE') return
    }
    if (!active()) {
      if (
        (e.code === 'KeyM' || e.code === 'KeyB') &&
        !e.repeat &&
        $('#atlas').open &&
        e.target.tagName !== 'INPUT'
      )
        $('#atlas').close()
      return
    }
    if(phone?.key(e)){e.preventDefault();return}
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.repeat || roadRace?.key(e)) return
    keys.add(e.code)
    switch (e.code) {
      case 'Space':
        if (basketball.playing) basketball.press()
        else takeOff()
        e.preventDefault()
        break
      case 'KeyC':
        spawn.open()
        break
      case 'KeyZ':
        if (card && !basketball.playing && !rides.vehicle?.kayak) card.open()
        break
      case 'KeyI':
        if (life && !basketball.playing && !rides.vehicle?.kayak) $('#lifeToggle').click()
        break
      case 'KeyX':
        boost.activate()
        break
      case 'KeyQ':
        if(!roadRace?.open()) $('#challenge').click()
        break
      case 'KeyK':
        spawn.pin()
        break
      case 'KeyG':
        perform('wave')
        break
      case 'KeyL':
        perform('kick')
        break
      case 'KeyJ':
        perform('punch')
        break
      case 'KeyV':
        setMode((mode + 1) % 3)
        break
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
        setMode(Number(e.code.at(-1)) - 1)
        break
      case 'Digit4':
      case 'Digit5':
        visitSide(e.code === 'Digit4' ? 0 : 1)
        break
      case 'Digit6':
        $('#selfie').click()
        break
      case 'Digit7':
        gymLevel.click()
        break
      case 'KeyE':
        interact()
        break
      case 'KeyB':
        $('#buildings').click()
        break
      case 'KeyM':
        $('#map').click()
        break
      case 'KeyT':
        $('#time').click()
        break
      case 'KeyP':
        photo = true
        break
      case 'KeyF':
        $('#full').click()
        break
      case 'KeyH':
        hideHUD()
        break
      case 'KeyR':
        spawn.respawn()
        break
      case 'Slash':
        $('#help').click()
        break
      case 'Escape':
        endPortrait()
        hud.classList.remove('off')
        break
    }
  })
  window.addEventListener('keyup', (e) => {
    if (hud.inert) return
    keys.delete(e.code)
    if (e.code === 'Space') active() ? basketball.release() : basketball.cancel()
  })
  const stick = $('#joystick')
  function handleStick(e) {
    const rect = stick.getBoundingClientRect()
    joy
      .set((e.clientX - rect.left - rect.width / 2) / 39, (e.clientY - rect.top - rect.height / 2) / 39)
      .clampLength(0, 1)
    stick.firstElementChild.style.transform = 'translate(' + joy.x * 32 + 'px,' + joy.y * 32 + 'px)'
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    handleStick(e)
  }
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) handleStick(e)
  }
  stick.onlostpointercapture = () => {
    joy.set(0, 0)
    stick.firstElementChild.style.transform = ''
  }
  const touches = new Map()
  window.addEventListener('blur', () => {
    basketball.cancel()
    keys.clear()
    velocity.set(0, 0)
    touches.clear()
    stick.onlostpointercapture()
  })
  function zoom(delta) {
    if (selfie) {
      selfie.height = clamp(selfie.height * Math.exp(delta), 0.36, 1.28)
      return
    }
    if (mode === 2) drone = clamp(drone * Math.exp(delta), 86, maxDrone)
    if (mode === 0) distance = clamp(distance * Math.exp(delta), 2.9, 12)
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(e.deltaY * 0.00125)
    },
    { passive: false },
  )
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
  }
  canvas.onlostpointercapture = (e) => touches.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const p = touches.get(e.pointerId)
    if (!p) return
    if (touches.size > 1) {
      const q = Array.from(touches.values()).find((point) => point !== p)
      const prev = q.distanceTo(p)
      p.set(e.clientX, e.clientY)
      zoom((prev - q.distanceTo(p)) * 0.006)
    } else if (selfie) {
      selfie.orbit += (e.clientX - p.x) * 0.007
      selfie.tilt = clamp(selfie.tilt - (e.clientY - p.y) * 0.004, -0.65, 0.36)
      p.set(e.clientX, e.clientY)
    } else {
      lastDrag = performance.now()
      yaw += (e.clientX - p.x) * (mobile ? 0.0065 : 0.0042)
      pitch = clamp(
        pitch - (e.clientY - p.y) * 0.0039,
        mode === 2 ? -1.54 : -1.21,
        mode === 2 ? -0.31 : mode === 0 ? 0.51 : 1.31,
      )
      p.set(e.clientX, e.clientY)
    }
  }
  // Shorten the camera boom before a wall, gatepost or slope hides the player.
  function boomLength(sz, co, tilt = pitch) {
    const dx = -sz * Math.cos(tilt),
      dz = co * Math.cos(tilt),
      dy = -Math.sin(tilt)
    let max = Math.min(distance, distance + ((room?.e.hall ? 4.78 : 3.36) - distance) * tight)
    const lower = below(pos.x, pos.z, pos.y)
    for (const b of room?.e.floorWalls||kit.colliders) {
      if (!sameLevel(b, lower)) continue
      const x = pos.x - b.x,
        z = pos.z - b.z
      if (
        b.driven ||
        (b.w < 0.48 && b.d < 0.48) ||
        b.h < 1 ||
        Math.abs(x) + Math.abs(z) > b.w + b.d + distance * 1.5
      )
        continue
      const c = Math.cos(b.rot || 0),
        s = Math.sin(b.rot || 0)
      const px = c * x - s * z,
        pz = s * x + c * z,
        vx = c * dx - s * dz,
        vz = s * dx + c * dz
      const slab = (p, v, w) =>
        Math.abs(v) < 1e-7
          ? Math.abs(p) < w
            ? [-Infinity, Infinity]
            : [Infinity, -Infinity]
          : [(-Math.sign(v) * w - p) / v, (Math.sign(v) * w - p) / v]
      const xx = slab(px, vx, b.w / 2 + 0.19),
        zz = slab(pz, vz, b.d / 2 + 0.19)
      const start = Math.max(0, xx[0], zz[0])
      if (start < Math.min(max, xx[1], zz[1]) && focus.y + dy * start < b.h + 0.26) max = start
    }
    // On the first flight the follow camera can rise into the lobby sign.
    if (room?.e.gym && Math.abs(room.x) <= 2.22 && room.z < -gymLayout.foot) {
      const back = Math.sin(room.e.rot) * dx + Math.cos(room.e.rot) * dz
      if (back > 0) {
        const limit = (-room.z - gymLayout.foot - .24) / back
        if (limit < max && focus.y + dy * limit > room.e.base + 2.78) max = limit
      }
    }
    return Math.max(0.1, max)
  }
  function permitted(x, z) {
    if (campus) return campus.permitted(x, z)
    return (
      inside(x, z, data.boundary) ||
      inDonghai(x, z) ||
      inHarbor(x,z) ||
      inNorthPlaza(x, z) ||
      (z >= 290 && z < 331 && x > -42 && x < 36)
    )
  }
  const has = (a, b) => Number(keys.has(a) || keys.has(b))
  function update(dt, time, playing) {
    socialCampus?.update(dt,room,pos,camera,rides.vehicle)
    roadRace?.update(dt,mode)
    if (activity) {
      field?.suspend()
      activity.update(dt, camera)
      if (!activity) return
      missions.update(dt, {active:false})
      if (activity===voyage) {
        term.atSea(team.session.state)
        career.atSea(team.session.state)
        sun.position.sub(sun.target.position)
        sun.target.position.copy(voyage.position)
        sun.position.add(sun.target.position)
        fill.intensity = 0
        waterUpdate(time,camera)
      } else if (activity === choir || activity === team?.carpool) {
        waterUpdate(time, camera)
        pedestrians.update(dt, camera)
        traffic.update(dt, pos, camera, pedestrians.people)
      }
      night.update(camera)
      return
    }
    let u = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + joy.x
    let v = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') - joy.y
    if (!playing) {
      basketball.cancel()
      velocity.set(0, 0)
      keys.clear()
      u = v = 0
    }
    const vehicle = rides.vehicle
    social.tick(dt)
    const kick = social.action?.kind === 'kick' ? social.action : null
    const punch = social.action?.kind === 'punch'
    if (punch || kick || basketball.aiming) {
      u = v = 0
    }
    if (vehicle && mode !== 2) {
      const brake=keys.has('Space') || !playing
      if(!roadRace?.drive(dt,v,u,brake,pedestrians.people)) rides.drive(dt, v, u, brake, pedestrians.people)
      pos.copy(vehicle.position)
      bodyAngle = vehicle.yaw
      if (performance.now() - lastDrag > 1200 && !touches.size) {
        const turn = bodyAngle - yaw
        yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 8))
      }
      u = v = 0
    }
    const n = Math.hypot(u, v),
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    if (selfie && (n > 0.04 || vehicle || punch || kick)) endPortrait()
    const boosted = boost.update(
      dt,
      pos,
      playing && !vehicle && mode !== 2 && !room && !selfie && !basketball.playing,
      n > 0.04,
    )
    const fast = keys.has('ShiftLeft') || keys.has('ShiftRight') || run || boosted
    const maxSpeed = mode === 2 ? (fast ? 175 : 78) : !fast ? 2.05 : room ? 5.25 : boosted ? 15.5 : 8.2
    const t = maxSpeed * (fast && !vehicle && mode !== 2 ? card?.model.stamina ?? 1 : 1) / Math.max(1, n)
    const stride = field?.update(dt,{enabled:playing&&!vehicle&&!room&&!deck&&mode!==2&&!basketball.playing&&!selfie,forward:v,fast,yaw,speed})
    desired.set((u * c + v * s) * t, (u * s - v * c) * t)
    // Short acceleration and braking phases avoid instantaneous changes in stride.
    const gain = mode === 2 ? 25 : leap.airborne ? 3.8 : n < 0.04 ? 18 : fast ? 8.4 : 13
    velocity.lerp(desired, 1 - Math.exp(-gain * dt))
    if (velocity.lengthSq() < 0.0016) velocity.set(0, 0)
    if (kick || basketball.aiming) velocity.set(0, 0)
    if (room && !deck) velocity.clampLength(0, 5.25)
    const dx = velocity.x * dt + (kick ? Math.sin(kick.angle) * kick.advance : 0),
      dz = velocity.y * dt - (kick ? Math.cos(kick.angle) * kick.advance : 0)
    if (stride) {
      velocity.set(0,0)
      pos.x=stride.x
      pos.z=stride.z
      bodyAngle=yaw=stride.yaw
      speed=stride.speed
      lastMove=time
    } else if ((dx || dz) && playing) {
      lastMove = time
      if (mode === 2) {
        fly.x = clamp(fly.x + dx, frameBounds.left, frameBounds.right)
        fly.z = clamp(fly.z + dz, frameBounds.top, frameBounds.bottom)
      } else {
        const x = pos.x,
          z = pos.z
        if (deck) {
          const lx = pos.x + dx - tower.x,
            lz = pos.z + dz - tower.z + 4
          const radius = Math.max(0.001, Math.hypot(lx, lz)),
            scale = clamp(radius, 1.61, 3.45) / radius
          pos.x = tower.x + lx * scale
          pos.z = tower.z - 4 + lz * scale
        } else {
          moveWithCollisions(pos, dx, dz, room?.e.floorWalls||kit.colliders)
          if(!room?.e.floorWalls)separatePeople(pos, pedestrians.people, kit.colliders)
        }
        if (!permitted(pos.x, pos.z)) {
          if (permitted(x, pos.z)) pos.x = x
          else if (permitted(pos.x, z)) pos.z = z
          else pos.set(x, pos.y, z)
        }
        speed = kick ? 0 : Math.min(maxSpeed, Math.hypot(pos.x - x, pos.z - z) / dt)
        if (!campus && !showedGateTip && pos.z > 292 && pos.z < 293 && Math.abs(pos.x + 3) < 13 && dz < 0) {
          notify('请从校名石墙两侧的通道入校')
          showedGateTip = true
        }
        const turn = Math.atan2(speed > 0.1 ? pos.x - x : dx, speed > 0.1 ? z - pos.z : -dz) - bodyAngle
        bodyAngle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 20))
      }
    } else speed = 0
    if (social.action && mode !== 2 && speed < 0.32) {
      const turn = social.action.angle - bodyAngle
      bodyAngle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 26))
    }
    ;({ room, near } = interiors.update(pos, dt, mode === 2, quality))
    if(bridge){
      bridge.update(dt,pos)
      const insideBridge=bridgeRoom(bridge.e,pos)
      if(insideBridge){room=insideBridge;near=null}
    }
    room=expansion?.update(dt,room,pos,mode===2,quality)??room
    services?.remind()
    if (deck) room = { e: tower, x: pos.x - tower.x, z: pos.z - tower.z }
    rides.refresh(pos, mode, room)
    pos.y = surfaceHeight(pos.x, pos.z, pos.y) + 0.005
    if (near && near.kind !== 'tower') {
      const [u, z] = relative(near, pos.x, pos.z)
      if (z < 4.6 && Math.abs(u) < (near.kind === 'link' ? 3.6 : 6.35) && near.kind !== 'gate')
        pos.y = Math.max(near.base - 0.007, pos.y)
    }
    if (room)
      pos.y = deck
        ? tower.base + 24.54
        : room.e.gym
          ? gymFloor(room.e, room.x, room.z)
          : room.e.base + (!room.e.hall && room.z < -5 && Math.abs(room.x) > 2.3 ? 0.019 : 0.007)
    if(room?.floorY!==undefined)pos.y=room.floorY
    const cramped = !vehicle && Boolean(room || near)
    tight = T.MathUtils.damp(tight, cramped ? 1 : 0, 8, dt)
    runBlend = T.MathUtils.damp(runBlend, mode !== 2 ? T.MathUtils.smoothstep(speed, 2.05, 5.25) : 0, 7, dt)
    const nextFov =
      normalFov +
      (mode === 0 ? tight * (67 - normalFov) : 0) +
      runBlend * 3.2 +
      (mode !== 2 ? 4.8 * T.MathUtils.smoothstep(speed, 8.2, 15.5) : 0) +
      (vehicle && mode !== 2 ? 10 * T.MathUtils.smoothstep(Math.abs(vehicle.speed), 9, 45) : 0)
    if (!selfie && Math.abs(nextFov - camera.fov) > 0.015) {
      camera.fov = nextFov
      camera.updateProjectionMatrix()
    }
    if (!campus && Math.abs(pos.x + 4) < 6.5 && Math.abs(pos.z - 126) < 4.5)
      pos.y = Math.abs(pos.x + 4) < 5 && Math.abs(pos.z - 126) < 3.5 ? 0.36 : 0.264
    if (!campus && Math.abs(pos.x - 226) < 13 && pos.z > 123.04 && pos.z < 126.3)
      pos.y = 0.11 + 0.06 * Math.round((126 - pos.z) / 0.54)
    kayaking.update(dt, time, mode, missions.regattaActive)
    if (vehicle) pos.copy(vehicle.position)
    const basement = below(pos.x, pos.z, pos.y)
    if (playing) leap.step(dt, pos.y, room || near)
    const hideJump = !canJump()
    if (jumpButton.hidden !== hideJump) jumpButton.hidden = hideJump
    if (jumpButton.disabled !== leap.airborne) jumpButton.disabled = leap.airborne
    social.resolve()
    basketball.track(pos, (!room || upstairs()) && !vehicle && mode !== 2 && !leap.airborne && !tennis.active)
    // Warn a little earlier at driving speeds. A wider exit radius prevents
    // flicker as a player steers parallel to the fence or brakes at a gate.
    const buffer = vehicle ? 6 + Math.min(16, Math.abs(vehicle.speed) * .45) : 5
    const warn = !room && !basement && mode !== 2 && !tennis.active && !fishing.active && !vehicle?.kayak &&
      nearEdge(pos.x, pos.z, buffer + (edgeNotice.hidden ? 0 : 2.5))
    if (warn === edgeNotice.hidden) edgeNotice.hidden = !warn
    if (basketball.playing) {
      $('#social').hidden = true
      if (basketball.aiming) {
        const angle = basketball.aimYaw
        const diff = angle - yaw
        yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 12))
        bodyAngle = angle
        pitch = T.MathUtils.damp(pitch, mode === 1 ? 0.173 : 0.022, 10, dt)
      }
    }
    basketball.step(dt, yaw, bodyAngle, speed)
    life?.update(dt, room,
      playing && mode !== 2 && !vehicle && !deck && !selfie && !leap.airborne && !basketball.playing,
      playing && !basketball.playing && !vehicle?.kayak)
    myDorm?.refresh(dt,room,pos)
    refreshAction()
    const target = mode === 2 ? fly : pos
    const slope = !campus && vehicle && mode !== 2 ? grade(pos.x, pos.z) * -Math.cos(yaw) : 0
    if (mode === 2) {
      const altitude = Math.max(86, -drone * Math.sin(pitch))
      camera.near = altitude * 0.15
      camera.updateProjectionMatrix()
      camera.position.set(fly.x - s * drone * Math.cos(pitch), altitude, fly.z + c * drone * Math.cos(pitch))
      speed = 0
    } else if (mode === 1) {
      if (vehicle?.kayak) {
        camera.position.set(
          pos.x + Math.sin(bodyAngle) * 0.11,
          pos.y + 0.94,
          pos.z - Math.cos(bodyAngle) * 0.11,
        )
      } else if (driverSeat(vehicle)) {
        driverEye.fromArray(driverSeat(vehicle)).applyAxisAngle(vertical, vehicle.body.rot)
        camera.position.copy(pos).add(driverEye)
      } else
        camera.position.set(
          pos.x,
          pos.y +
            (vehicle
              ? vehicle.bike
                ? 1.61
                : Math.max(2.04, vehicle.body.h + 0.35)
              : 1.62 + (kick?.lift ?? leap.lift)),
          pos.z,
        )
      if (vehicle?.bike) {
        camera.position.x += Math.sin(bodyAngle) * 0.1
        camera.position.z -= Math.cos(bodyAngle) * 0.1
      }
      if (social.action) {
        const turn = social.action.angle - yaw
        yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 12))
      }
    } else if (selfie) {
      // Orbit in front of the head without changing the player's movement heading.
      focus.copy(pos)
      focus.y += 1.6
      const angle = bodyAngle + Math.PI + selfie.orbit
      const tilt = selfie.tilt
      const len = Math.min(1.36, boomLength(Math.sin(angle), Math.cos(angle), tilt))
      if (len < 0.49) {
        endPortrait()
        camera.position.set(pos.x, pos.y + 1.62, pos.z)
        notify('面前空间不足，请走到开阔处再拍人像')
      } else {
        const height = Math.max(selfie.height, 0.34 / camera.aspect)
        camera.fov = T.MathUtils.radToDeg(2 * Math.atan(height / (2 * len)))
        camera.updateProjectionMatrix()
        camera.position.set(
          -Math.sin(angle) * len * Math.cos(tilt),
          -len * Math.sin(tilt),
          Math.cos(angle) * len * Math.cos(tilt),
        )
      }
    } else {
      focus.copy(pos)
      const focusHeight = T.MathUtils.lerp(1.025, 2.12, T.MathUtils.smoothstep(distance, 2.9, 5.65))
      focus.y += vehicle
        ? vehicle.kayak
          ? 0.89
          : vehicle.bike
            ? 1.51
            : vehicle.type === 'bus'
              ? 1.95
              : driverSeat(vehicle)
                ? vehicle.model.h * 0.82
                : 1.36
        : room?.e.hall
          ? 2.04
          : T.MathUtils.lerp(focusHeight, 1.59, tight)
      let len = boomLength(s, c, pitch + slope)
      if (deck) {
        // Stay in the gap between the lantern shaft and the outside railing.
        len = 2.6
        const x = pos.x - tower.x,
          z = pos.z - tower.z + 4
        for (let t = 0.1; t <= 2.6; t += 0.1) {
          const r = Math.hypot(x - s * t * Math.cos(pitch), z + c * t * Math.cos(pitch))
          if (r < 1.44 || r > 3.69) {
            len = t - 0.1
            break
          }
        }
      }
      if (pitch > 0.04) len = Math.min(len, (1.59 - 0.54 * tight) / Math.sin(pitch))
      if (cramped && !room?.e.hall && pitch < -0.02) len = Math.min(len, 1.02 / -Math.sin(pitch))
      if (vehicle && !vehicle.bike && !vehicle.kayak && len < (vehicle.type === 'bus' ? 4.5 : 3.85)) {
        len = 0.01
        focus.y = pos.y + Math.max(2.04, vehicle.body.h + 0.35)
      } else if (len < 1.75) {
        len = 0.01
        focus.y = pos.y + 1.62
      } else if (!room?.e.hall) {
        // Frame the full stride even when a doorway shortens the follow camera.
        const eyeLimit = len * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * 0.76
        focus.y = Math.min(focus.y, pos.y + Math.max(0.94, eyeLimit))
      }
      // Follow part of the rise so the jump remains visible against the ground.
      focus.y += leap.lift * (len < 0.94 ? 1 : cramped ? 0.24 : 0.46)
      camera.position.set(
        pos.x - s * len * Math.cos(pitch),
        focus.y - len * Math.sin(pitch + slope),
        pos.z + c * len * Math.cos(pitch),
      )
      camera.position.y = Math.max(
        surfaceHeight(camera.position.x, camera.position.z, pos.y) + 0.48,
        camera.position.y,
      )
    }
    if (mode === 0 && basement && camera.position.z < 244)
      camera.position.y = Math.min(-1.73, camera.position.y)
    camera.rotation.set(pitch + slope, -yaw, 0, 'YXZ')
    if (mode === 2) camera.lookAt(fly)
    if (mode === 0 && (basement || camera.position.y > focus.y - Math.sin(pitch + slope) * distance + 0.01)) {
      camera.lookAt(focus)
    }
    if(posing){personalPose.reset();posing=false}
    walker.update(
      dt,
      speed,
      bodyAngle,
      (vehicle && !vehicle.bike && !vehicle.kayak) ||
        life?.petting ||
        mode === 1 ||
        (!selfie && mode === 0 && Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z) < 0.94),
      social.action,
      vehicle?.bike && (mode !== 1 || Math.cos(bodyAngle - yaw) > 0.78) ? vehicle : null,
      basketball.pose,
      vehicle?.kayak ? vehicle : null,
      leap,
      room || deck ? null : surfaceHeight,
      yaw,pitch,
    )
    if(sipTime>0){
      sipTime=Math.max(0,sipTime-dt)
      if(!vehicle&&mode===0&&speed<.5&&!social.action&&!leap.airborne&&!basketball.playing){
        personalPose.apply({time,hold:'cup',sip:Math.sin(sipTime*Math.PI/2.2)})
        posing=true
      }else sipTime=0
    }
    field?.pose(dt)
    if (selfie) {
      head.getWorldPosition(focus)
      focus.y += 0.046
      camera.position.add(focus)
      camera.lookAt(focus)
      // Local soft fill keeps the eyes legible against backlit campus scenery.
      fill.position.copy(camera.position)
      fill.position.y += 0.28
      fill.intensity = (evening ? 0.89 : 1.42) * fill.position.distanceToSquared(focus)
    }
    const mult = mode === 2 ? 3.6 : 1
    sun.target.position.set(Math.round(target.x / 4) * 4, 0, Math.round(target.z / 4) * 4)
    sun.position
      .set(evening ? -192 : 178, evening ? 66 : 143, evening ? 79 : 83)
      .multiplyScalar(mult)
      .add(sun.target.position)
    pedestrians.update(dt, camera)
    snakes?.update(dt,pos)
    choir?.idle(dt,pos)
    voyage?.idle(dt,camera)
    traffic.update(dt, pos, camera, pedestrians.people)
    cycles.update(dt, pos, camera, pedestrians.people)
    social.draw(camera, yaw, mode !== 2 && !vehicle && !basketball.playing, rides.nearby)
    basketball.draw(camera)
    kayaking.draw(camera, yaw)
    missions.update(dt, { pos, yaw, mode, room, near, deck, isNight, active: playing, airborne: leap.airborne })
    if (vista) {
      vista.time += dt
      const t = vista.still ? .65 : T.MathUtils.smoothstep(vista.time, 0, 6)
      lighthouse.view(camera, t)
      if (vista.time > 6) endVista()
    }
    if (fishing.active) fishing.update(dt, time, camera)
    if (tennis.active) tennis.update(dt, time, camera)
    life?.draw(dt)
    lighthouse?.update(dt, camera)
    scene.fog.density = (evening ? 0.00185 : 0.00146) * (mode === 2 ? clamp(300 / drone, 0.36, 1) : 1)
    waterUpdate(time, camera)
    night.update(camera)
    if (campus) map.mark(missions.goal)
    drawMap()
    $('.tip').classList.toggle(
      'fade',
      (time - lastMove < 3.3 && lastMove > 0) ||
        mode === 2 ||
        cramped ||
        !!vehicle ||
        !!rides.label ||
        !!fishingSpot() ||
        !!tennisSpot() ||
        pedestrians.canTalk(pos) ||
        !!basketball.label ||
        basketball.playing,
    )
  }
  function drawMap() {
    const { x, y, z } = mode === 2 ? fly : pos
    map(x, z, yaw, false, mode === 2 ? null : room, deck, kayaking.route, mode !== 2 && below(x, z, y))
  }
  await loader.finish()
  if (stopped) return
  const head = walker.root.getObjectByName('head')
  dress(walker.root, 0)
  const pedestrians = createPedestrians(scene, walker, kit.colliders, surfaceHeight, entries,
    campus && campusWalks(campus, kit.colliders))
  social = encounters(pedestrians, pos, kit.colliders, notify)
  spawn = createSpawn(walker, map, {
    jump: travelTo,
    hasHome: () => !!life?.home,
    time: () => isNight ? 'night' : evening ? 'dusk' : 'day',
    restore: setPosition,
    capture: () =>
      mode === 2 || rides.vehicle || leap.airborne
        ? null
        : { x: pos.x, y: pos.y, z: pos.z, yaw, deck, name: $('#place').textContent },
    valid: (p) =>
      p &&
      [p.x, p.z, p.yaw].every(Number.isFinite) &&
      permitted(p.x, p.z) &&
      typeof p.name === 'string' &&
      (!p.deck || !!tower && Math.hypot(p.x - tower.x, p.z - tower.z + 4) < 3.6),
    special: (key) => {
      if (key === 'home') return life?.home ? life.go('home',life.home) : travelTo(6)
      if (key === 'pool')
        return visit(
          entries.find((e) => e.kind === 'round'),
          'inside',
        )
      rides.leave(true)
      const point = rides.getPoint(key === 'bike')
      if (point) setPosition(point)
      else {
        travelTo(0)
        notify('车辆附近没有空位，已返回' + stops[0][0])
      }
    },
  }, campus)
  const missionFactory = campus ? createAdventures : createMissions
  const missions = missionFactory({
    hud, travelTo, setPosition, rides, kayaking, notify, scene, surfaceHeight, campus,
    startFishing: () => fishing.start(), startPaddling, goToAction, actionGoal,
    setNight, setBeacon: lighthouse?.setBeacon, pay: job => card.model.mission(job),
  })
  if (!campus) {
    const options = {scene, entry:gym, walker, notify, onExit:endActivity}
    team = teamPlay({scene,walker,spawn,map,missions,notify})
    basketball.attach?.(team,notify)
    team.carpool.attach({
      pos, rides, traffic, walls:kit.colliders, setPosition, surfaceHeight,
      canInvite:()=>!roadRace?.active&&mode!==2&&!activity,
      canBoard:()=>active()&&!vista&&!room&&!deck&&!leap.airborne&&!basketball.playing&&!rides.vehicle&&mode!==2&&!tennis.active&&!fishing.active&&!activity,
      onBoard:()=>startActivity({id:'carpool'}),onExit:endActivity,
    })
    voyage = createVoyage({...options, wash:terrain.wash,team,missions})
    pingPong = createPingPong(options)
    gymGames = createGymGames({...options,net:team.net,join(id){
      if(!active()||activity||rides.vehicle||basketball.playing||tennis.active||fishing.active||!['swim','billiards'].includes(id))return false
      visit(gym,{id,x:id==='swim'?16.8:-16.8,stand:-2.45})
      interiors.update(pos,.1,false)
      startActivity({id})
      return true
    }})
    team.attach('gymMatch',gymGames)
    tennis.setDuels(team.duels)
    pingPong.setDuels(team.duels)
    field=createFieldGames({scene,walker,net:team.net,pos,setPosition,notify,hud,onFinish:()=>career?.event('raceLap')})
    team.attachField(field)
    roadRace=createRoadRace({net:team.net,onFinish:()=>term?.event('race'),scene,hud,rides,notify,pos,setMode,colliders:kit.colliders,
      canOpen:()=>active()&&!vista&&!room&&!deck&&mode!==2&&!activity,
      hasPassenger:()=>!!team.carpool.guest})
    team.attach('portRace',roadRace)
    card=createStudentCard({
      hud,notify,home:()=>life?.home,friendship:()=>socialCampus?.friendship,
      sunrise(){ changeWorld({hour:7.5});term?.dawn() },
      travel(id){
        if(id==='wardrobe')return wardrobe?.open()
        if(id==='semester')return term.open()
        if(id==='jobs') return $('#missionHub').click()
        if(id==='study4')return startActivity({id:'libraryLift',level:4})
        if(id==='makers')return visit(bridge.e,'inside')
        if(id==='sport') return goToAction('bench')
        if(id==='bed'){
          if(life.home){
            life.go('home',life.home)
            return card.open('sleep')
          }
          life.go('desk',entries.find(e=>e.kind==='dorm'))
          ;({room,near}=interiors.update(pos,0,false))
          life.update(0,room,true,true)
          return life.open('home')
        }
        const [kind,...point]=serviceStarts[id]
        visit(entries.find(e=>e.kind===kind),{point})
        const target = nearbyActivity()
        if(target) notify('按 E · '+target.name)
      }
    })
    const student=card.model
    const eat=student.eat
    student.eat=pack=>{
      const used=eat(pack)
      if(used&&pack?.type==='coffee')sipTime=2.2
      return used
    }
    maxwell=createMaxwell({scene,entry:entries.find(e=>e.kind==='maxwell'),student,onExit:endActivity,notify})
    dining=createDining({student,scene,entries,walker,camera,pos,notify,end:endActivity,getOutfit:()=>spawn.outfit})
    services=createServices({student,scene,walker,notify,end:endActivity})
    training = createTraining({...options, onComplete(id){contracts?.record(id);student.exercise(12);student.flush();return missions.completeAction(id)}, completed:missions.completed})
    choir = createChoir({...options, surfaceHeight})
    snakes = createSnakes(scene,surfaceHeight)
    life = createCampusLife({
      onPet: id => {contracts?.record('pet');socialCampus?.pet(id);student.pet();return missions.completeAction('stroke')},
      scene, camera, hud, pos, entries, student, makeCat: await catsReady, setPosition, visit, notify,
      prepare() {
        keys.clear()
        joy.set(0, 0)
        velocity.set(0, 0)
        endPortrait()
        social.cancel()
      },
      rest() { card.open('sleep') },
    })
    socialCampus=createSocialCampus({scene,walker,life,rides,tennis,team,isBusy:()=>!!activity,today:()=>career?.calendar,people:pedestrians.people,student,clock,entries,notify,visit,setPosition,travelTo,colliders:kit.colliders,surfaceHeight})
    myDorm=createMyDorm({scene,student,getOutfit:()=>spawn.outfit,walker,entries,life,notify,clock,card,visit,colliders:kit.colliders,begin:()=>startActivity({id:'myDorm'}),onExit:endActivity})
    personalPose=createCampusPose(walker.root)
    const gest=document.createElement('button')
    gest.id='gestures'
    gest.title='招呼、人像和动作'
    gest.setAttribute('aria-label',gest.title)
    gest.setAttribute('aria-pressed','false')
    gest.innerHTML='<i>'+icon('wave')+'</i>'
    gest.onclick=()=>gest.setAttribute('aria-pressed',hud.classList.toggle('gesturing'))
    $('#time').before(gest)
    hud.classList.add('simplified')
    phone=createIslandPhone({hud,clock,card,season:()=>career?.season,changeWorld,setQuality,quality:()=>quality,notify,
      photo:()=>photo='album',
      zoom:n=>{camera.zoom=n;camera.updateProjectionMatrix()},
      canUse:()=>active()&&!tennis.active&&!fishing.active&&!basketball.playing&&!leap.airborne,
      immersive(){setMode(1);hideHUD()},
      enterCamera(){if(mode===0&&!selfie)setMode(1)},
      onLook(on){
        if(posing){personalPose.reset();posing=false}
        if(on&&mode===0&&!rides.vehicle&&!social.action){
          personalPose.apply({hold:'phone'})
          posing=true
          render()
        }
      }
    })
    contracts=createContracts({student,team,phone,notify,go(id){
      if(id==='shelve'){visit(library,'inside');return card.open('books')}
      if(id==='sample')return startBlue('tide')
      if(id==='catch'){
        travelTo(stops.findIndex(pt=>pt[0]===sites[0].name))
        return fishing.start()
      }
      goToAction(id==='pet'?'stroke':id)
    }})
    const shelve=student.shelve
    student.shelve=()=>{const pay=shelve();contracts.record('shelve');return pay}
    cloud=createCloudSave({student,phone,notify,net:team.net})
    wardrobe=createWardrobe({scene,walker,spawn,student,phone,notify,hud})
    errands=createErrands({student,rides,display,scene,notify,setPosition,roadRace,hud})
    term=createStudentYear({student,life,clock,changeWorld,notify,degree:()=>career,friendship:()=>socialCampus.friendship,
      travel(id){
        if(id==='desk'){
          life.go('desk',entries.find(e=>e.kind==='dorm'))
          ;({room,near}=interiors.update(pos,0,false))
          life.update(0,room,true,true)
          return life.open('home')
        }
        if(id==='sleep'||id==='meet'){
          life.go('home',life.home)
          if(id==='sleep')card.open('sleep')
          return
        }
        if(id==='lab')return visit(entries.find(e=>e.kind==='dhData'),'left')
        if(id==='work')return startActivity({id:'libraryLift',level:4})
        if(id==='ship'){
          travelTo(stops.indexOf(harbor))
          missions.startMain('ocean',true)
          return startActivity({id:'zijin'})
        }
        if(id==='coast')return startBlue('tide')
        if(id==='sport')return travelTo(stops.findIndex(pt=>pt[0]==='体育场'))
        if(id==='cat')return life.go('cat',life.firstCat)
        if(id==='race'){
          if(rides.vehicle?.type==='m4')return roadRace.open()
          const m4=rides.vehicles.find(v=>v.type==='m4')
          const pick=m4&&rides.getPoint(false,m4)
          if(!pick)return notify('M4 旁空间不足，试试地图上的其他汽车')
          setPosition(pick)
          return notify('在 M4 旁按 E 上车，按 Q 参加码头竞速')
        }
        if(id==='fish'){
          travelTo(stops.findIndex(pt=>pt[0]===sites[0].name))
          return fishing.start()
        }
        visit(entries.find(e=>e.kind==='teaching'),'left')
      }
    })
    phone.register('semester','大学生涯','graduate',()=>term.open())
    booths=activityBooths(scene,kit.colliders)
    expansion=createCampusExpansion({scene,kit,entries,student,clock,walker,visit,setPosition,notify,phone})
    career=createUniversity({student,clock,phone,term,notify,launch:()=>{
      setPosition({x:61,z:4.5,yaw:-Math.PI/2,name:'图书馆 · 毕业典礼'})
      graduation??=ceremony({scene,camera,walker,student,career,onExit:endActivity})
      startActivity({id:'ceremony'})
    },
      travel(action){
        if(Object.hasOwn(blueStations,action))return startBlue(action)
        if(action==='lab')return visit(entries.find(e=>e.kind==='dhData'),'right')
        if(action==='shelve'){visit(library,'inside');return card.open('books')}
        if(action==='coast')return startBlue('tide')
        if(action==='sail'){
          travelTo(stops.indexOf(harbor))
          if(missions.current!=='ocean')missions.startMain('ocean',true)
          return startActivity({id:'zijin'})
        }
        if(action==='race'){
          travelTo(stops.findIndex(pt=>pt[0]==='体育场'))
          return field.start('race')
        }
        if(action==='graduationPhoto'){
          setPosition({x:61,z:4.5,yaw:-Math.PI/2,name:'图书馆 · 东台阶'})
          return notify('按 P 拍照，或打开手机相机')
        }
        if(action==='study')return startActivity({id:'libraryLift',level:4})
        if(action==='fair')setPosition({x:-.53,z:315.1,yaw:Math.PI/2,name:'南门广场 · 百团招新'})
      }
    })
    blue=createBlueWorld({scene,camera,student,notify,clock,onExit:endActivity,
      onSample(sample){contracts.record('sample');term.event('sample',sample.id);career.event('sample',sample.id)},
      onResearch:r=>career.event('explore',r.id)})
    function startBlue(id){
      setPosition(blueStations[id])
      startActivity({id})
    }
    phone.register('tide','赶海','sun',()=>startBlue('tide'))
    phone.register('dive','潜水','mask',()=>startBlue('dive'))
    phone.register('rov','水下机器人','rover',()=>startBlue('rov'))
    phone.register('ocean','深海探索','mask',()=>startBlue('wreck'))
    phone.register('garage','改装车库','car',errands.garage)
    phone.register('delivery','校园外卖','bike',errands.orders)
    phone.register('feed','校园动态','book',()=>socialCampus.feed())
    phone.register('contacts','通讯录','profile',()=>socialCampus.open())
    phone.register('myDorm','我的寝室','door',()=>myDorm.open())
    friends=createRoomFriends({net:team.net,myDorm,notify,phone,scene,walker,hud,peer:team.peer,
      canPose:()=>mode===0&&!rides.vehicle&&!leap.airborne&&!social.action&&!activity&&!basketball.playing&&!field.gesture&&!phone?.framing})
    team.attach('friends',friends)
    league=createFishingClub({net:team.net,phone,notify,fishing})
    team.attach('angling',league)
  }
  if(clock)syncTime()
  if (campus && params.get('time') === 'night') setNight()
  if (campus && params.get('time') === 'dusk') {
    evening = true
    light()
  }
  // History can restore an old campus picker with a stale journal and outfit.
  // Rehydrate both from the latest saved choices before allowing another write.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && $('#start').open) location.reload()
  })
  let previous = performance.now(),
    tick = 0,
    elapsed = 0
  document.addEventListener('visibilitychange', () => {
    previous = performance.now()
    keys.clear()
    velocity.set(0, 0)
    basketball.cancel()
  })
  function dailyEffort(v){
    if(activity&&activity===blue)return blue.effort
    if(activity===gymGames)return gymGames.effort
    if(tennis.rally || pingPong.rally)return 1.3
    if(activity)return activity===training && training.exerting ? 1.6 : 0
    if(mode===2||vista||fishing.active||tennis.active)return 0
    if(v) return !v.scooter && (v.bike || v.kayak) ? Math.min(1.2,Math.abs(v.speed)/4) : 0
    if(field.gesture||leap.airborne||basketball.aiming)return 1
    return speed>2.3 ? Math.min(1.55,.66+speed/20) : speed>.45 ? .23 : 0
  }
  function updateCrew(dt,paused=false){
    team?.update(dt,camera,voyage,{
      vehicle:rides.vehicle,pos,yaw:bodyAngle,speed,gesture:social.action||field?.gesture,leap,
      inside:!!room,quiet:services?.privateReading,paused
    })
  }
  function frame(now) {
    if (stopped) return
    const delta = (now - previous) / 1000
    const dt = clamp(delta, 0.001, 0.1)
    previous = now
    if(!document.hidden)roadRace?.tickNetwork?.()
    if(!document.hidden)voyage?.tick(dt,!!document.querySelector('dialog[open]'))
    if (document.hidden || document.querySelector('dialog[open]')) {
      basketball.cancel()
      keys.clear()
      velocity.set(0, 0)
      if(!document.hidden)errands?.render(dt)
      if (!document.hidden && team?.carpool.guest) updateCrew(dt,true)
      if (!document.hidden && $('#start').open) spawn.draw(dt)
      if (!document.hidden && $('#atlas').open) drawMap()
      requestAnimationFrame(frame)
      return
    }
    if (!hud.inert) sample(now, delta)
    elapsed += dt
    if(clock){
      clock.advance(hud.inert&&!activity?0:dt)
      booths?.show(career?.calendar.kind==='fair')
      career?.tick(hud.inert||activity||phone.framing?0:dt)
      syncTime()
      updateNature(scene,elapsed,clock.s,quality,career?.season||'autumn')
    }
    friends?.reset()
    wardrobe?.reset()
    update(dt, elapsed, !hud.inert && !vista && !fishing.active && !tennis.active)
    if(card){
      const v=rides.vehicle
      errands?.update(dt,pos,yaw,!!activity||!!room||mode===2||!active()||phone.framing)
      card.model.tick(dt,dailyEffort(v),v?.scooter && mode!==2?Math.abs(v.speed)*3.6:0,team.carpool.sharing)
      card.refresh()
    }
    updateCrew(dt)
    wardrobe?.update(dt,camera,rides.vehicle,mode,!!activity)
    friends?.update(dt,camera)
    if(clock){
      const indoor=activity ? ![voyage,choir,team.carpool].includes(activity) :
        !!(mode!==2 && ((room&&!deck)||below(pos.x,pos.z,pos.y)||mode===1&&driverSeat(rides.vehicle)))
      streets.update(camera,isNight,evening,[54,75,94,122][quality],clock.s.wetness)
      skies(clock.s,dt,{indoor,actors:pedestrians.actors,quality,aerial:mode===2,camera})
    }
    render()
    if (photo) {
      if(!room && Math.hypot(pos.x-61,pos.z-4.5)<19)career?.event('photo')
      phone?.capture(canvas,$('#place').textContent)
      if(photo!=='album'){
      const a = document.createElement('a')
      a.download = '浙大' + (campus?.name ?? '舟山校区') + '-' + $('#place').textContent + '.png'
      a.href = canvas.toDataURL('image/png')
      a.click()
      notify('已保存校园照片')
      }
      photo=false
    }
    if (++tick === 2) {
      loading.querySelector('b').style.width = '100%'
      loading.classList.add('done')
      canvas.inert = hud.inert = false
      const start = params.get('start')
      const carType = campus ? branchStart(start, routes.models) : start==='roadRace'?'m4':start
      const car = traffic.cars.find((v) => v.type === carType && driverSeat(v))
      const bike = campus ? start === 'bike' && cycles.bikes[0] : start === 'scooter' && cycles.scooters[0]
      const beacon = !campus && start === 'beacon'
      const living = life && ['cats','dorm','album','home'].includes(start)
      const index = beacon || car || bike || living || start === 'south' || start === 'gate' || start === campus?.id ? 0 :
        campus ? stops.findIndex(pt => start && pt[6] === start) :
          stops.findIndex(([name]) => name === starts[start === 'zhihai' ? 'library' : start])
      if (index !== -1) {
        spawn.startAt(index)
        if (library && ['lobby','study4'].includes(start)) startActivity({id:'libraryLift',level:start==='lobby'?2:4})
        if (bridge && start==='makers') visit(bridge.e,'inside')
        if (library && start==='eastSteps')setPosition({x:61,z:4.5,yaw:-Math.PI/2,name:'图书馆 · 东台阶',pitch:-.06})
        if (!campus && start === 'stroll') setPosition(findFriends().destination)
        if (!campus && ['race','walk','football'].includes(start)) field.start(start)
        if (!campus && Object.hasOwn(serviceStarts,start)) {
          const [kind,...point]=serviceStarts[start]
          const e=entries.find(entry=>entry.kind===kind)
          if (e.twinDepth) life.go('tour',e,dormRooms(kind)[4])
          else visit(e,{point})
        }
        if (living) {
          if (start === 'cats') life.go('cat',life.firstCat)
          else if (start === 'album') life.open('album')
          else if (start === 'home' && life.home) life.go('home',life.home)
          else life.go('desk',entries.find(e=>e.kind==='dorm'))
        }
        if (beacon) missions.startBeacon()
        if (!campus && start === 'fishing') fishing.start()
        if (start === 'tennis') tennis.start()
        if (gym && start === 'hoops') visit(gym, 'court')
        if (gym && ['billiards','swim'].includes(start)){
          visit(gym,{id:start,x:start==='swim'?16.8:-16.8,stand:-2.45})
          interiors.update(pos,.1,false)
          startActivity(nearbyActivity())
        }
        if (gym && start === 'pingpong') {
          visit(gym, stations[1])
          interiors.update(pos, .1, false)
          startActivity(stations[1])
        }
        if (gym && ['bench','deadlift','row','squat'].includes(start)) goToAction(start)
        if (!campus && ['fitness','pet'].includes(start)) missions.startMain(start)
        if (!campus && start==='expedition') {
          missions.startMain('ocean',true)
          startActivity(nearbyActivity())
        }
        if(errands&&start==='garageMod')errands.garage()
        if(errands&&start==='delivery')errands.orders()
        if(socialCampus&&start==='contacts')socialCampus.open()
        if(myDorm&&start==='myDorm')myDorm.open()
        if(wardrobe&&start==='wardrobe')wardrobe.open()
        if (term&&start==='semester')term.open()
        if(expansion&&start==='explore')expansion.open()
        if(socialCampus&&start==='feed')socialCampus.feed()
        if(contracts&&start==='contracts')contracts.open()
        if(cloud&&start==='cloudSave')cloud.open()
        if(career&&['career','research','events'].includes(start))career.open(start)
        if (blue&&Object.hasOwn(blueStations,start)){
          setPosition(blueStations[start])
          startActivity({id:start})
        }
        if (!campus && start==='term') card.open()
        if (!campus && start==='crew') team.net.open()
        if (!campus && (start === 'choir' || start === 'zijin')) startActivity(nearbyActivity())
        if (!campus && start === 'snake') {
          const [x,z,yaw] = snakeStart
          setPosition({x,z,yaw,name:'草地访客',pitch:-.53})
          setMode(1)
          pitch = -.56
        }
        if (car || bike) {
          const point = rides.getPoint(!!bike, car || bike)
          if (point) {
            setPosition(point)
            rides.refresh(pos, 0, false)
            interact()
            if(!campus && start==='roadRace') roadRace.open()
          }
        }
        if (!campus && start === 'zhihai') {
          const { x, z, name } = zhihaiDoor
          setPosition({ x, z: z + 12, yaw: 0, name })
        }
        if (!campus && start === 'kayak') {
          rides.refresh(pos, 0, false)
          interact()
        }
      } else spawn.open()
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch((e) => {
  console.error(e)
  failed(
    e.message.includes('WebGL')
      ? '无法启动 WebGL 2。请打开浏览器硬件加速并使用新版 Edge 或 Chrome。'
      : e.message,
  )
})
