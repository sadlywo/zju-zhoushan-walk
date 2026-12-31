// Metres, seconds, radians. Positive z faces the near player. Spin is specified
// relative to the hitter's forward direction, positive for a topspin drive.
export const table = { x: .7625, z: 1.37, height: .76, net: .1525, radius: .02, post: .915 }
export const levels = [
  { id:'easy', name:'休闲', delay:.22, run:1.48, drift:.18, miss:.18, spread:.39, speed:4.35, reach:.67, clock:.72 },
  { id:'normal', name:'标准', delay:.16, run:2.4, drift:.105, miss:.083, spread:.59, speed:5.55, reach:.5, clock:.86 },
  { id:'hard', name:'挑战', delay:.09, run:3.45, drift:.052, miss:.03, spread:.705, speed:6.8, reach:.39, clock:1 },
]
const h = 1 / 240
const surface = table.height + table.radius
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const pace = (x, goal, d) => x + clamp(goal - x, -d, d)
export const tossTime = .48

export function server(a, b) {
  const n = a+b
  return (n < 20 ? Math.floor(n/2) : n-20) % 2 ? -1 : 1
}

export function won(a,b) {
  return Math.max(a,b)>=11 && Math.abs(a-b)>=2
}

// The force from the air is opposite to velocity plus a perpendicular
// component from the spinning surface. Side spin bends the path laterally.
export function flight(b,dt) {
  const drag=.123*Math.hypot(b.vx,b.vy,b.vz)
  const top=.002*b.spin, side=.0017*b.sideSpin
  const dx=-drag*b.vx - b.from*side*b.vz
  const dy=-9.81 -drag*b.vy + b.from*top*b.vz
  const dz=-drag*b.vz + b.from*(side*b.vx-top*b.vy)
  b.x+=(b.vx+.5*dt*dx)*dt
  b.y+=(b.vy+.5*dt*dy)*dt
  b.z+=(b.vz+.5*dt*dz)*dt
  b.vx+=dt*dx
  b.vy+=dt*dy
  b.vz+=dt*dz
  b.spin*=1-.17*dt
  b.sideSpin*=1-.17*dt
}

// Sliding friction trades translational and rotational speed. A thin hollow
// sphere has I = 2/3 m r². Limit impulse so the contact patch cannot reverse.
export function bounce(b) {
  const slip=table.radius*b.spin+b.from*b.vz
  const gain=clamp(.4*slip, .30*b.vy, -.30*b.vy)
  b.vz-=b.from*gain
  b.spin-=1.5*gain/table.radius
  b.vx*=.965
  b.vy*=-.895
  b.y=surface+(surface-b.y)*.895
}

function trial(b) {
  const p={...b}
  let first=false, net=0
  for (let i=0;i<360;i++) {
    const z=p.z
    flight(p,h)
    if (p.from*z>0 && p.from*p.z<=0) net=p.y
    if (p.y<=surface && p.vy<0) {
      if (p.serve && !first) { bounce(p); first=true }
      else return { x:p.x, z:p.z, net }
    }
  }
  return { x:p.x, z:p.z, net }
}

// Solve the actual damped trajectory to the selected patch. For service the
// first rebound is included. The same solver drives the CPU and the player.
export function stroke(start, from, serve, aim, depth, speed, spin, sideSpin) {
  const b={ x:start.x,y:start.y,z:start.z, vx:0,vy:0,vz:-from*speed,
    from,serve,spin,sideSpin,bounces:0,touched:false }
  let result
  b.vx=(aim-b.x)*speed/(depth+Math.abs(b.z))
  for (let attempt=0;attempt<4;attempt++) {
    let lo=serve ? -4.5 : -2, hi=serve ? .1 : 6
    for (let i=0;i<12;i++) {
      b.vy=.5*(lo+hi)
      result=trial(b)
      if (-from*result.z<depth) {
        if (serve) hi=b.vy
        else lo=b.vy
      } else {
        if (serve) lo=b.vy
        else hi=b.vy
      }
    }
    if (result.net<surface+table.net+.022 && attempt<3) {
      speed*=.91
      b.vz=-from*speed
    }
    if (attempt<3) b.vx+=(aim-result.x)*speed/(depth+Math.abs(b.z))
  }
  return {...b, goalX:result.x, goalZ:result.z }
}

export function pingMatch(difficulty='normal', random=Math.random, sound=()=>{}, duel=false) {
  let level=levels.find(v=>v.id===difficulty) ?? levels[1]
  const s={ points:0, opponent:0, best:0, spin:0, farSpin:0, farAim:0, level:level.id }
  let wait, cpuTarget, cpuMiss, cpuError, buffer, carry=0
  function ready() {
    const side=server(s.points,s.opponent)
    Object.assign(s,{ stage:'ready', server:side, age:0, rally:0, cue:false,
      result:'', winner:0, playerX:.14, cpuX:duel ? -.14 : 0, aim:0, timeToHit:0,
      contact:null, swingAge:1, ball:{x:-.14*side, y:1.025, z:side*1.52, from:side, serve:true} })
    buffer=0
  }
  ready()
  function change(id) {
    const next=levels.find(v=>v.id===id)
    if (!next || !['ready','point','final'].includes(s.stage)) return false
    level=next
    s.level=id
    return true
  }
  function award(side, text) {
    if (side===1) s.points++
    if (side===-1) s.opponent++
    Object.assign(s,{ winner:side, result:text, cue:false, stage:won(s.points,s.opponent) ? 'final' : 'point', age:0 })
  }
  function press(_, side=1) {
    if (duel && s.stage==='ready' && s.server!==side) return
    if (s.stage==='point' || s.stage==='final') {
      if (s.stage==='final') s.points=s.opponent=s.best=0
      ready()
    } else if (s.stage==='ready') {
      s.stage='toss'
      s.age=0
    } else if (s.stage==='live' && s.ball.from===-side) buffer=.235
  }
  function hit(side,serve,paceBonus=false) {
    const cpu=side===-1 && !duel
    const spin=cpu ? (random()<.28 ? -1 : random()<.58 ? 1 : 0) : side===1 ? s.spin : s.farSpin
    const speed=serve ? (cpu ? 5.09+level.speed*.104 : 5.6) :
      (cpu ? level.speed+random()*.63 : paceBonus ? 7.25 : 5.1)+spin*.59
    const depth=serve ? .83 : cpu && cpuError ? 1.54 : (spin<0 ? .67 : .98)+random()*.22
    const aim=cpu ? (random()>.5 ? 1 : -1)*(.19+random()*(level.spread-.19)) : (side===1 ? s.aim : -s.farAim)*.645
    const angular=(spin>0 ? 336 : spin<0 ? -159 : 71)*(serve ? .52 : 1)
    const b=stroke(s.ball,side,serve,aim,depth,speed,angular,aim*(serve?210:91))
    s.contact={x:b.x,y:b.y,z:b.z,from:side}
    s.swingAge=0
    s.ball=b
    s.rally++
    s.best=Math.max(s.rally,s.best)
    s.age=0
    s.cue=false
    s.stage='live'
    sound('bat')
    buffer=0
    // Track the receiver's contact point beyond the first bounce.
    const p={...b}
    let n=0
    for (let i=0;i<360;i++) {
      flight(p,h)
      if (p.vy<0 && p.y<=surface) { n++; bounce(p) }
      if (n>Number(serve) && (-side*p.z>=1.46 || p.vy<0)) break
    }
    s.timeToHit=Math.abs(1.46*side+b.z)/speed
    s.receiveX=p.x
    if (!cpu && !duel) {
      wait=level.delay+random()*.048
      cpuTarget=clamp(p.x+level.drift*(2*random()-1)+.18,-.86,1.05)
      const error=level.miss*(.74+.33*Math.abs(spin)+.42*Math.abs(aim)+(paceBonus ? .5 : 0))
      cpuMiss=random()<error
      cpuError=random()<error*.75
    }
  }

  function tick(axis, held, far) {
    const b=s.ball
    s.age+=h
    s.swingAge+=h
    if (duel && s.stage==='point' && s.age>1.6) return ready()
    if (s.stage==='point' || s.stage==='final') return
    if (s.stage==='ready' || s.stage==='toss') {
      if (s.stage==='toss') {
        // Free vertical toss. The ball rises 28 cm before falling to contact.
        b.y=1.025+4.905*s.age*(tossTime-s.age)
        if (s.age>=tossTime) { b.y=1.025; hit(s.server,true) }
      }
      return
    }
    buffer=Math.max(0,buffer-h)
    if (duel && b.from===1) {
      const target=far[0] ? -far[0]*.67 : s.receiveX*.18
      s.cpuX=pace(s.cpuX,clamp(target,-1.05,1.05),3.25*h)
      s.playerX=pace(s.playerX,.13,1.7*h)
    } else if (b.from===1) {
      wait-=h
      if (wait<0) s.cpuX=pace(s.cpuX,cpuTarget,h*level.run)
      s.playerX=pace(s.playerX,.13,1.7*h)
    } else {
      s.cpuX=pace(s.cpuX,duel ? -.13 : .11,(duel ? 1.7 : 1.8)*h)
      const assist=level.id==='easy' ? .4 : level.id==='normal' ? .18 : .09
      const target=axis ? axis*.67 : s.receiveX*assist
      s.playerX=pace(s.playerX,clamp(target,-1.05,1.05),3.25*h)
    }
    const previous=b.z
    flight(b,h)
    if (previous*b.from>0 && b.z*b.from<=0 && Math.abs(b.x)<table.post+table.radius) {
      if (b.y<surface+table.net-.008) {
        sound('net')
        return award(-b.from,'下网')
      }
      if (b.y<=surface+table.net) {
        b.touched=true
        b.vz*=.82
        b.vy=Math.abs(b.vy)*.35+.18
        sound('net')
      }
    }
    const legal=b.bounces>Number(b.serve)
    if (b.vy<0 && b.y<=surface) {
      if (legal) return award(b.from,Math.abs(b.z)<=table.z && Math.abs(b.x)<=table.x ? '二跳' : '漏接')
      const own=b.serve && b.bounces===0
      if (Math.abs(b.z)>table.z || Math.abs(b.x)>table.x || (b.z*b.from>0)!==own)
        return award(-b.from,own ? '发球失误' : '出界')
      bounce(b)
      sound('table')
      b.bounces++
      if (b.touched && b.serve && !own) return award(0,'擦网重发')
    }
    if (s.age>1.8) return award(legal?b.from:-b.from,'出界')
    s.timeToHit=Math.max(0,(1.46+b.z*b.from)/Math.max(.1,Math.abs(b.vz)))
    if (!legal) return
    const z=-b.z*b.from
    if (b.from===1 && !duel) {
      if (!cpuMiss && z>=1.43 && z<1.69 && Math.abs(b.x-s.cpuX+.18)<.5) hit(-1,false)
    } else {
      const receiver=b.from===1 ? 'cpuX' : 'playerX'
      if (b.from===1) held=far[2]
      const dx=b.x-s[receiver]
      s.cue=z>1.04 && z<1.76 && Math.abs(dx)<level.reach
      if (s.cue && (buffer>0 && z>=1.21 || held && z>=1.435)) {
        s[receiver]=b.x
        hit(-b.from,false,buffer>0)
      }
    }
  }
  function step(dt,axis=0,held=false,aim=axis,far=[0,0,false]) {
    s.aim=clamp(aim,-1,1)
    if (duel) { s.farAim=far[0]; s.farSpin=far[1] }
    carry+=Math.min(dt,.125)*level.clock
    while (carry>=h) { tick(axis,held,far); carry-=h }
  }
  return {state:s,press,step,change}
}
