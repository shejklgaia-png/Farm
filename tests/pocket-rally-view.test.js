// Run with node tests/pocket-rally-view.test.js. Exercise the published inline scripts.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../games/pocket-rally/index.html'), 'utf8');
const sources = [...html.matchAll(/<script id="([^"]+)">([\s\S]*?)<\/script>/g)]
  .filter(([,id]) => !['sound', 'controls'].includes(id)).map(m => m[2]);
let seed = 48373;
const math = Object.create(Math);
math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);

// Reject invalid drawing commands even on CI without a native rasterizer.
const surfaces = [];
function canvas(width = 1, height = 1) {
  const target = { width, height, stack: 0, uploads: 0, paths: 0, images: 0, edges: 0 };
  const gradient = { addColorStop() {} };
  const context = new Proxy({ canvas: target, globalAlpha: 1 }, {
    get(obj, key) {
      if (key in obj) return obj[key];
      return obj[key] = (...args) => {
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) assert.fail(key + ' received ' + a);
        if (key === 'createImageData') {
          const [width,height] = args;
          return {width,height,data:new Uint8ClampedArray(width*height*4)};
        }
        if (key === 'putImageData') {
          const image = args[0];
          assert.equal(image.data.length, image.width*image.height*4);
          target.last = image;
          target.uploads++;
        }
        if (key === 'save') target.stack++;
        if (key === 'restore') assert(target.stack-- > 0);
        if (key === 'fill') target.paths++;
        if (key === 'drawImage') target.images++;
        if (key === 'lineTo') target.edges++;
        if (key === 'drawImage') assert(args[0]?.width > 0 && args[0]?.height > 0);
        if (key === 'arc' || key === 'ellipse') assert(args[2] >= 0);
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return gradient;
      };
    }
  });
  target.getContext = () => context;
  surfaces.push(target);
  return target;
}
const {
  profile, newGame, defaults, command, advance, pose, titleDrive, titleSize, driver, tangent, enter, scene, carAspect,
  chaseCamera, cameraRoll, bodySlip, pixels16, cabinView, vehicle, sprite, sprites, trafficSprites, world, zones, fleet, rasterSize, drawMap, nearestJunction, mapNode, MAP_X, MAP_Z, MAP_SIZE, siteAt, wards
} = new Function('Math', 'document', sources.join('\n') + `
  return {profile, newGame, defaults, command, advance, pose, titleDrive, titleSize, driver, tangent, enter, scene, carAspect,
    chaseCamera, cameraRoll, bodySlip, pixels16, cabinView, vehicle, sprite, sprites, trafficSprites, world, zones, fleet, rasterSize, drawMap, nearestJunction, mapNode, MAP_X, MAP_Z, MAP_SIZE, siteAt, wards};
`)(math, { createElement: () => canvas() });

const surface = canvas(960, 540), c = surface.getContext('2d');
const cam = { x: 0, z: 0, eye: 4, skew: 0 };
function aspect(x, z, a = 0) { return carAspect(cam, {x,z,a}) }
assert.equal(aspect(0, 6).angle, 0);
assert(aspect(-4, 7).angle > 0 && aspect(4, 7).angle < 0);
assert.equal(aspect(4, 0).angle, -Math.PI / 2);
assert.equal(aspect(0, 7, Math.PI).angle, Math.PI);
assert(aspect(0, 6).pitch > aspect(0, 40).pitch);
for (const pitch of [.1, .1, .7]) sprite(c, 200, 250, 150, 0, {...defaults(0), pitch}, true);
assert.equal(sprites.size, 2, 'camera elevation must affect the cache key');

// Read the actual rear plate from the raster. A rightward nose must place
// the rear plate on the left; testing only the numeric yaw misses this.
for (const turn of [-1,1]) {
  for (const tech of [0,1,2,3]) {
    const yaw=bodySlip({s:5,len:10,delta:turn*1.4,slide:true,tech});
    assert(turn*yaw>0);
    const car=canvas(118,112);
    pixels16.render(car.getContext('2d'),59,94,86,yaw,{...defaults(0),pitch:.52});
    const data=car.last.data;
    let xs=0,n=0;
    for(let i=0;i<data.length;i+=4) {
      if(data[i]===255 && data[i+1]===216 && data[i+2]===74) {
        xs+=(i/4)%118+.5;n++;
      }
    }
    assert(n>0 && turn*(xs/n-59)<-5,'rear plate should swing outside the bend');
  }
}
for(const [width,height] of [[432,243],[190,432]]){
  for(const view of [0,1,2,3]){
    const game=newGame('free',profile());
    game.view=view;
    const still=chaseCamera(width,height,game,false);
    const body=carAspect(still.cam,still.b);
    const radius=rig=>Math.hypot(rig.b.x-rig.cam.x,rig.b.z-rig.cam.z);
    const onScreen=({cam,b})=>{
      const a=Math.atan2(b.x-cam.x,b.z-cam.z);
      return width/2+cam.f*Math.tan(a-cam.a);
    };
    for(const turn of [-1,1])for(const strength of [0,100,200,400]){
      game.p.queued=turn;game.p.slide=true;
      game.fx.lead=turn;game.orbit=strength;
      const rig=chaseCamera(width,height,game,false),{cam,b}=rig;
      const preview=carAspect(cam,b),delta=turn*strength*Math.PI/800;
      assert(Math.abs(cam.a-still.cam.a-delta)<1e-8);
      assert(Math.abs(radius(rig)-radius(still))<1e-8,'constant orbit radius');
      const chord=Math.hypot(cam.x-still.cam.x,cam.z-still.cam.z);
      assert(Math.abs(chord-2*radius(still)*Math.sin(Math.abs(delta)*.5))<1e-8,'eye follows arc');
      assert(Math.abs(preview.angle-body.angle+delta)<1e-8,'side becomes visible');
      assert(Math.abs(preview.pitch-body.pitch)<1e-8);
      assert.equal(cameraRoll(game),0);
      assert.deepEqual(b,still.b,'reservation cannot rotate the vehicle');
      assert(Math.abs(onScreen(rig)-onScreen(still))<1e-8,'no sideways camera pan');
      scene(c,width,height,game,false);
    }
  }
}

for(const turn of [-1,1])for(const mode of ['grip','drift']){
  const game=newGame('free',profile({orbit:200,ahead:false}));
  game.p=driver(world.ways.findIndex(w=>w.choices.length===3 && w.choices.every(q=>!q.t||q.angle>20) && w.road.run>60));
  const button=mode+(turn<0?'L':'R');
  const before=pose(game.p);
  command(game,button);
  const {cam,b}=chaseCamera(432,243,game,false);
  assert.deepEqual(b,before);
  assert(Math.abs(carAspect(cam,b).angle+turn*Math.PI/4)<1e-8);
  command(game,button);
  assert.equal(game.fx.lead,0);
  command(game,'gas');command(game,button);
  for(let i=0;i<14;i++)advance(game,.1);
  assert.equal(game.fx.lead,turn);
  command(game,button);
  for(let i=0;i<14;i++)advance(game,.1);
  assert.equal(game.fx.lead,0);
}
// The title follows its own driver across junctions, including curved sections.
assert.deepEqual(titleSize(360, 800, 3), {w: 864, h: 1920});
assert.deepEqual(titleSize(800, 360, 1), {w: 1120, h: 504});
const titleDriver = driver(world.starts[0]);
let crossed = 0;
for (let i = 0; i < 900; i++) {
  const h = titleDriver.h;
  titleDrive(titleDriver, .625);
  const pt = pose(titleDriver);
  assert(Number.isFinite(pt.x + pt.y + pt.z + pt.a));
  if (titleDriver.h !== h) crossed++;
}
assert(crossed > 0);
let poses = 0, scenes = 0;
for (let n = 0; n < fleet.length; n++) {
  for (const pitch of [.05, .35, .95, 1.36]) for (let k = 0; k < 8; k++) {
    const before = surface.paths+surface.uploads;
    vehicle(c, 240, 395, 160, k * Math.PI / 4, {
      ...defaults(n), pitch, wing: k % 3, intake: k % 3, roof: k % 5
    });
    assert(surface.paths+surface.uploads > before, fleet[n][0]);
    poses++;
  }
}
const saved = profile();
for (const [w,h,dpr] of [[1280,720,1],[390,844,3],[960,540,2],[1024,768,1],[320,568,1]]) {
  for (const low of [true,false]) {
    const size = rasterSize(w,h,dpr,low);
    assert(Math.max(size.w,size.h) <= (low?368:480));
    assert(Math.abs((size.w/size.h)/(w/h)-1) < .005);
  }
}
const atlas = canvas(720,720).getContext('2d');
const radar = canvas(264,264).getContext('2d');
for (const node of world.points) {
  const p = mapNode(node);
  const u = .5 + (p.x - MAP_X) / MAP_SIZE;
  const v = .5 - (p.z - MAP_Z) / MAP_SIZE;
  assert(u > 0 && u < 1 && v > 0 && v < 1);
  assert.equal(nearestJunction(u,v), node.id, 'map hit test');
}
for (let zone = 0; zone < zones.length; zone++) {
  const g = newGame(['free','race','delivery','rescue','chase','fire','taxi','escape','free'][zone], saved, zone);
  g.car = defaults(zone);
  g.goal = g.p.i;
  for (const corner of [false,true]) {
    if (corner) {
      // The elevated mountain turn previously projected a cliff through the camera.
      if (zone === 4) g.p = driver(world.starts[4], 12, -5.6);
      g.p.left = tangent(g.p);
      enter(g.p, -1, 2.3);
      g.p.arc.s = g.p.arc.len * .56;
      g.p.v = 110;
      g.p.arc.fast = g.p.arc.slide = true;
    }
    const pos = pose(g.p);
    const nav = {...g, goal: world.stars[zone]};
    drawMap(atlas, nav, true);
    const cached = world.map;
    assert(cached && cached.width === 1440);
    drawMap(radar, nav);
    assert.equal(world.map, cached);
    assert.deepEqual(pose(g.p), pos);
    for (const [w,h] of [[960,540],[396,840]]) for (let view = 0; view < 5; view++) {
      g.view = view % 4;
      g.rear = view === 4;
      const rig = chaseCamera(w,h,g,false);
      const a = carAspect(rig.cam,pos);
      if (!corner) {
        if (view === 0) assert(Math.abs(a.angle) < 1e-8);
        if (view === 1) assert(a.angle > .1);
        if (view === 2) assert(rig.cam.eye > 10);
        if (view === 3) assert(rig.cam.panorama);
        if (view === 4) assert(Math.abs(a.angle) > 3.1 && !rig.cam.panorama);
      }
      assert(rig.cam.subjectDepth > 0);
      surface.width = w;
      surface.height = h;
      scene(c,w,h,g,w < h);
      assert.deepEqual(pose(g.p),pos,'rendering changed the simulation');
      scenes++;
    }
  }
}
const demo = newGame('free',profile());
let terrainScenes = 0;
for (const k of [0,1,2,3]) {
  const road = world.roads.find(e=>e.sight===k);
  assert(road);
  for(const h of [road.id, road.id^1]) for(const f of [.24,.5,.81]){
    const s=road.lo+road.run*f;
    demo.p=driver(h,h&1?s:road.len-s);
    demo.road=road.zone;demo.view=k===3?2:0;
    const {cam}=chaseCamera(480,270,demo,false);
    assert(Math.abs(cam.alt-pose(demo.p).y) < 1e-8);
    if(k===3 && f===.5)assert(cam.inside && cam.eye<5);
    for (const low of [true,false]){
      surface.width=480;surface.height=270;
      scene(c,480,270,demo,low);terrainScenes++;
    }
  }
}
demo.view=0;
const neutral=chaseCamera(432,244,demo,false).cam;
for(const turn of [-1,1]){
  demo.fx.lead=turn;demo.fx.lean=turn;demo.fx.hit=.5;
  demo.fx.slip=1;demo.fx.trail=.8;demo.fx.dive=turn;
  const shifted=chaseCamera(432,244,demo,false).cam;
  const extra=turn*(shifted.a-neutral.a);
  assert(Math.abs(extra-Math.PI/8)<1e-8, 'default 22.5 degree orbit');
  const bank=cameraRoll(demo);
  assert.equal(bank,-turn*.026);
  demo.orbit=0;
  assert.equal(chaseCamera(432,244,demo,false).cam.a,neutral.a);
  assert.equal(cameraRoll(demo),bank);
  demo.orbit=400;demo.tilt=0;
  assert(cameraRoll(demo)===0);
  const spin=chaseCamera(432,244,demo,false).cam;
  assert(turn*(spin.a-neutral.a)>extra*3.9);
  demo.tilt=400;
  assert.equal(cameraRoll(demo),bank*4);
  assert.equal(chaseCamera(432,244,demo,false).cam.a,spin.a);
  demo.rear=true;assert(cameraRoll(demo)===0);demo.rear=false;
  demo.orbit=demo.tilt=100;
  const state=JSON.stringify(demo.fx);
  for(const zoom of [-.079,.046]){
    demo.fx.zoom=zoom;
    const {cam}=chaseCamera(432,244,demo,false);
    assert.equal(Math.sign(cam.f-neutral.f),Math.sign(zoom));
    scene(c,432,244,demo,false);
  }
  demo.fx.zoom=0;
  assert.equal(JSON.stringify(demo.fx),state);
}
for(let n=0;n<fleet.length;n++){
  for (const suspension of [-.084,.084]) {
    vehicle(c,132,250,140,1.29,{...defaults(n),pitch:.22,suspension});
  }
}
for(const seat of [0,1,2,3])for(const cabin of [0,1,2,3])for(const steering of [0,1,2]){
  cabinView(c,168,96,{...defaults(1),seat,cabin,steering});
}
{
  const assets=pixels16.makeAssets(),facades=new Set(),beacons=new Set();
  const hash=tile=>Buffer.from(tile.rgba.buffer).toString('base64');
  assert.equal(wards.length,45);
  assert.equal(new Set(wards.map(w=>w[0])).size,45);
  assert.equal(new Set(assets.district.map(hash)).size,45);
  for(let city=0;city<5;city++){
    assert.deepEqual(wards.filter(w=>w[1]===city).map(w=>w[2]),[0,1,2,3,4,5,6,7,8]);
    for(let type=0;type<6;type++){
      const img=assets.block({city,shop:{type}});
      assert(img.flank&&img.rear);
      assert.equal(img,assets.store(city,type));
      facades.add(hash(img));beacons.add(hash(assets.beacon(city,type)))
    }
  }
  const rooms=Array.from({length:6},(_,k)=>hash(pixels16.shopRoom(k,0)));
  assert.equal(new Set(rooms).size,6);
  assert.equal(facades.size,30);assert.equal(beacons.size,30);
}
for(const site of world.sites){
  const {x,z}=site.center;
  assert.equal(siteAt(.5+(x-MAP_X)/MAP_SIZE,.5-(z-MAP_Z)/MAP_SIZE),site);
  const e=world.ways[site.h].road;
  demo.p=driver(site.h,e.len-site.s+18);demo.via=site.id;
  drawMap(atlas,demo,true);scene(c,432,244,demo,true);
}
// Stable work counts on a fixed town. Measure the driving surface alone,
// excluding caches and moving traffic. Reusing buffers across a different
// camera size must leave the next full view intact.
const check = new Function('Math','document','location', sources.join('\n') +
  '\nreturn {profile, newGame, scene,world,driver,roadPoint,chaseCamera,drawCity,advance,command,tangent,wrap,followCourse,cameraRoll,steerWheel,raceControl,branch,bearing,sightDistance,startLot,siteLeft,exitDriveway,drivingSide,pose}')(math, {createElement: () => canvas()}, {search:'?seed=23'});
// Reproduce the switchbacks in town 23 with the exact same car and inputs.
assert.equal(check.profile({tilt:40,orbit:75}).follow,100);
assert.equal(check.profile({follow:0}).follow,10);
assert.equal(check.profile({follow:400}).follow,200);
assert.equal(check.profile().ahead,true);
assert.equal(check.profile({ahead:false}).ahead,false);
function winding(follow, hz=60, ahead=true) {
  const g=check.newGame('free',check.profile({follow,orbit:0,ahead}));
  const w=check.world.ways[2];
  g.p=check.driver(2,w.len-w.road.lo);
  g.p.v=83;g.go=true;g.gas=2;g.traffic=[];
  let last=check.chaseCamera(432,243,g,false).cam.a, yaw=0,peak=0,error=0;
  for(let i=0;i<3*hz;i++){
    check.advance(g,1/hz);
    const rig=check.chaseCamera(432,243,g,false);
    const delta=Math.abs(check.wrap(rig.cam.a-last));
    const aim=check.roadPoint(2,w.len-Math.max(0,g.p.left-40));
    error+=Math.abs(check.wrap(Math.atan2(aim.x-rig.cam.x,aim.z-rig.cam.z)-rig.cam.a));
    yaw+=delta;peak=Math.max(peak,delta*hz);last=rig.cam.a;
    assert(Math.abs(check.wrap(last-rig.b.a))<=22*Math.PI/180+1e-8);
    assert.equal(check.chaseCamera(432,243,g,true).cam.a,last);
  }
  return {yaw,peak,last,error,p:g.p};
}
const instant=winding(200,60,false),normal=winding(100),slow=winding(10);
const off=winding(100,60,false);
assert.deepEqual(normal.p,off.p);
assert(normal.error<off.error*.85,'road ahead stays closer to the centre');
assert.deepEqual(slow.p,instant.p);
assert.deepEqual(normal.p,instant.p);
assert(slow.yaw<normal.yaw&&normal.yaw<instant.yaw*.65);
assert(normal.peak<instant.peak*.7);
assert(Math.abs(check.wrap(normal.last-winding(100,30).last))<.015);
const seam=check.newGame('free',check.profile());
seam.fx.course=Math.PI-.015;
check.followCourse(seam,.01,-Math.PI+.015);
assert(Math.abs(check.wrap(seam.fx.course-Math.PI))<.015);
for(const sign of [-1,1]){
  const h=check.world.ways.findIndex(w=>w.choices.some(q=>q.t===sign&&Math.abs(q.angle-90)<4));
  const g=check.newGame('free',check.profile());
  g.p=check.driver(h);g.p.left=check.tangent(g.p)+.5;g.p.v=90;g.traffic=[];
  check.command(g,sign>0?'gripR':'gripL');
  check.command(g,'gas');check.command(g,'gas');
  let prev=check.chaseCamera(432,243,g,false).cam.a;
  for(let i=0;i<25;i++){
    check.advance(g,1/60);
    const now=check.chaseCamera(432,243,g,false).cam.a;
    assert(sign*check.wrap(now-prev)>-.002,'reservation reversed on entry');
    prev=now;
  }
  assert(sign*check.cameraRoll(g)<0,'tilt must reverse for both turn directions');
}
// At the same approach, framing follows the selected road in world space.
assert.equal(check.sightDistance({v:160}),96);
assert(check.sightDistance({v:80})>46);
for(const sign of [-1,1]){
  const g=check.newGame('free',check.profile());
  g.p=check.driver(64);g.p.left=check.tangent(g.p)+4;
  const key=sign<0?'gripL':'gripR';
  check.command(g,key);
  const {cam,b}=check.chaseCamera(432,243,g,false);
  const q=check.branch(g.p,sign),w=check.world.ways[q.h];
  const pt=check.roadPoint(q.h,Math.min(w.len-check.world.nodes[w.to].r,check.tangent(g.p)+42));
  assert(Math.abs(check.wrap(cam.a-check.bearing(b,pt)))<1e-6,'frame the actual exit');
  check.command(g,key);
  assert.equal(g.fx.aimOffset,0);
  for(const sim of [true]){
    const game=check.newGame('free',check.profile({sim,racing:!sim}));
    const p=game.p=check.driver(64);
    p.left=check.tangent(p)+10;p.v=55;game.traffic=[];game.go=true;game.gas=1;
    let entered=false;
    for(let t=0;t<240;t++){
      const steer=t>=50&&t<116;
      if(sim)check.steerWheel(game,steer?sign*80:0);
      else check.raceControl(game,steer?key:'');
      check.advance(game,1/60);
      assert(!p.arc&&!game.fx.hit);
      if(p.cross)entered=true;
      else if(entered)break;
    }
    assert(entered&&!p.cross);
    assert.equal(p.h,q.h,'take the exit crossed by the car');
  }
}
const testView = canvas(427,240), portrait = canvas(166,320);
function drawDistricts() {
  testView.uploads = testView.paths = testView.images = testView.edges = 0;
  const stats = [];
  for (let z = 0; z < zones.length; z++) {
    const g = check.newGame('free', check.profile({lotSeed:101}), z);
    g.traffic = []; g.coins = []; g.stars = 65535;
    check.scene(testView.getContext('2d'), 427, 240, g, false);
    assert.equal(testView.uploads, z+1, 'one city upload per frame');
    const {data,width,height} = testView.last;
    assert.equal(width,427);assert.equal(height,240);
    const words = new Uint32Array(data.buffer);
    let hash = 0;
    for(let i=0;i<words.length;i++){
      if(data[i*4+3]!==255)assert.fail('hole at '+[z,i%width,Math.floor(i/width)]);
      hash = Math.imul(hash ^ words[i],16777619);
    }
    assert(new Set(words).size>48,'missing scene detail');
    stats.push([testView.paths,testView.images,testView.edges,hash]);
    g.rear = true;
    check.scene(portrait.getContext('2d'), 166, 320, g, true);
  }
  return stats;
}
const work = drawDistricts();
assert.deepEqual(drawDistricts(), work, 'changed geometry after switching cameras');
// The software raster handles the opaque geometry. Keep native path and
// bitmap calls bounded, and verify the actual frame data across resizes.
assert.equal(new Set(work.map(row=>row[3])).size,zones.length);
const [fills, images, edges] = work.at(-1);
assert(fills > 0 && fills < 100 && images === zones.length && edges < 200, 'native draw budget');
console.log('Town 23', {fills, images, edges});
const deck=check.world.ways[68].road;
assert.equal(deck.sight,2);
const elevated=check.newGame('free',check.profile());
elevated.p=check.driver(68,deck.len-deck.lo-deck.run*.03);
const bridgeView=check.chaseCamera(427,240,elevated,false).cam;
const visible=[];
const probes=[];
for(const distance of [19,24,29]){
  const point=check.roadPoint(68,deck.lo+deck.run*.03+distance,-2);
  for(const drop of [-5,1]){
    probes.push({...point,y:point.y+drop,radius:.3,height:.4,draw:()=>visible.push([distance,drop])});
  }
}
check.drawCity(testView.getContext('2d'),427,240,bridgeView,0,probes);
assert.deepEqual(visible,[[29,1],[24,1],[19,1]],'objects under the road must be occluded');
// Long-range road users remain visible from the fourth camera.
for(const [width,height] of [[427,240],[193,420]]) {
  elevated.view=3;
  const rig=check.chaseCamera(width,height,elevated,false);
  assert.equal(rig.cam.eye,32);
  assert(rig.cam.panorama&&rig.high);
  assert(rig.cam.subjectDepth>bridgeView.subjectDepth);
  const canvasView=canvas(width,height), seen=[];
  const car=check.roadPoint(68,deck.lo+deck.run*.03+154,-2);
  const mark={...car,y:car.y+1,draw:(_c,x,y)=>seen.push([x,y])};
  check.drawCity(canvasView.getContext('2d'),width,height,rig.cam,0,[mark]);
  assert(seen.length===1&&seen[0][0]>0&&seen[0][0]<width&&seen[0][1]>0&&seen[0][1]<height);
  elevated.rear=true;
  assert(!check.chaseCamera(width,height,elevated,false).cam.panorama);
  elevated.rear=false;
  assert.equal(check.chaseCamera(width,height,elevated,true).cam.eye,32);
}
for(const e of check.world.roads.filter(e=>e.tunnel)){
  for(const h of [e.id,e.id^1]){
    const g=check.newGame('free',check.profile());g.view=3;
    for(const fraction of [.08,.25,.5,.75,.85,.95]){
      const at=e.lo+fraction*e.run;
      g.p=check.driver(h,h&1?at:e.len-at);
      const {cam}=check.chaseCamera(427,240,g,false);
      if(cam.inside)assert(cam.eye<e.roof);
      check.scene(testView.getContext('2d'),427,240,g,false);
    }
  }
}
for (const item of surfaces) assert.equal(item.stack, 0, 'unbalanced canvas save/restore');
assert(sprites.size <= 18 && trafficSprites.size <= 46);
// Exercise the actual road projection, including the underground garage.
// A parcel frame uses exactly one town raster, even in a high view.
let parcels=0;
const walkerTiles=pixels16.makeAssets().people;
assert.equal(walkerTiles.length,36);
assert(walkerTiles.reduce((sum,o)=>sum+o.rgba.byteLength,0)<42000);
for(let i=0;i<walkerTiles.length;i+=4)
 assert.notDeepEqual(walkerTiles[i].rgba,walkerTiles[i+1].rgba);
assert(!html.includes('visitFilm')&&!html.includes('skipVisit'));
for(let city=0;city<5;city++)for(let k=0;k<6;k++){
 const site=check.world.sites.find(s=>s.type===k&&s.city===city);
 for(let dir=0;dir<2;dir++){
  const game=check.newGame('free',check.profile({oneHand:!!dir}));
  const h=site.h+dir,canvasView=dir?portrait:testView;
  const {width,height}=canvasView;
  game.p=check.driver(h,check.siteLeft(site,h),check.drivingSide(city)*6);
  game.traffic=[];game.coins=[];game.stars=65535;
  const street=check.pose(game.p);
  check.startLot(game,site);
  assert.deepEqual(check.pose(game.p),street);
  for(const out of [false,true]){
   if(out)check.exitDriveway(game);
   const l=game.p.lot;
   for(const at of [.36,.86,1]){
    for(let j=0;j<480&&l.t<l.path.time*at-.00001&&game.go;j++)check.advance(game,.05);
    assert(l.t>=l.path.time*at-.00001);
    const before=canvasView.uploads;
    game.view=at===.36?dir+2:0;
    const {cam,b}=check.chaseCamera(width,height,game,false);
    assert([cam.x,cam.z,cam.a,cam.alt,cam.eye,b.x,b.z].every(Number.isFinite));
    assert(Math.abs(cam.alt-b.y)<.001);
    check.scene(canvasView.getContext('2d'),width,height,game,dir===1);
    assert.equal(canvasView.uploads,before+1);
    assert.equal(canvasView.stack,0);
    parcels++;
   }
   assert.equal(!!game.parked,!out)
  }
 }
}
console.log('Pocket Rally projection OK', {poses, scenes, terrainScenes,parcels});
