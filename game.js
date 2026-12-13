const W=256,H=200,SKY=8,SURF=SKY-1,N=W*H,S=16,KEY='wildants5';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const cv=$('#c'),g=cv.getContext('2d');
const id=(x,y)=>y*W+x,X=i=>i%W,Y=i=>i/W|0,rnd=n=>Math.random()*n|0,pick=a=>a[rnd(a.length)];
const NB=Array.from({length:N},(_,i)=>{const x=X(i),y=Y(i),n=[];if(y<SURF)return n;if(x>0)n.push(i-1);if(x<W-1)n.push(i+1);if(y>SURF)n.push(i-W);if(y<H-1)n.push(i+W);return n});
const HP={worker:12,digger:14,soldier:35,queen:250,spider:150,you:60,gather:12,feed:12};
const ATK={you:3,gather:1,feed:1,worker:1,digger:1,soldier:4,queen:2,spider:7};
const JOB=k=>['worker','worker','digger','soldier'][k%4];
let grid,food,prog,col,spiders=[],time,speed=1,mode='look',kind='Fungus',armed=false;
const cam={x:0,y:0,z:1.2};
const mk=(i,team,job)=>({i,p:i,team,job,hp:HP[job],carry:false,work:false,a:0});
const cells=r=>{const a=[];for(let y=r.y-1;y<=r.y+1;y++)for(let x=r.x-2;x<=r.x+2;x++)a.push(id(x,y));return a};
const open=r=>cells(r).every(i=>!grid[i]);
const count=(c,t)=>c.rooms.filter(r=>r.type===t&&open(r)).length;
const cap=c=>14+c.rooms.filter(open).length*6+count(c,'Nursery')*6;
const alive=c=>c.raid||c.ants[0]?.job==='queen';
const overlap=(c,x,y)=>c.rooms.some(r=>Math.abs(r.x-x)<6&&Math.abs(r.y-y)<4);
const mark=(c,i)=>{if(grid[i]===1)c.marks.add(i)};

function colony(team,x,n=0){
  for(let y=SKY;y<=22;y++)grid[id(x,y)]=0;
  for(let d=-3;d<=3;d++)grid[id(x+d,22)]=grid[id(x+d,21)]=0;
  const home=id(x,22),c={team,home,store:0,leaves:0,fungi:0,eggs:[],rooms:[],marks:new Set(),flag:null,ants:[mk(home,team,'queen')]};
  for(let k=0;k<n;k++)c.ants.push(mk(home,team,JOB(k)));
  return c;
}
function drop(x){for(let d=-1;d<=1;d++)food[id(x+d,SURF)]=3}
function fresh(){
  grid=new Uint8Array(N).fill(1,SKY*W);food=new Uint8Array(N);prog=new Uint8Array(N);spiders=[];time=0;
  for(let k=0;k<420;k++){const x=2+rnd(W-5),y=SKY+4+rnd(H-SKY-8);for(let n=0;n<7;n++)grid[id(x+rnd(3),y+rnd(3))]=2}
  col=[colony(0,128)];col[0].ants.push(mk(col[0].home,0,'you'));
  
}
function field(goals){
  const d=new Int32Array(N).fill(1e9),q=[];
  for(const i of goals){d[i]=0;q.push(i)}
  for(let h=0;h<q.length;h++){const i=q[h];for(const j of NB[i])if(!grid[j]&&d[j]>d[i]+1){d[j]=d[i]+1;q.push(j)}}
  return d;
}
const face=(a,j)=>a.a=Math.atan2(Y(j)-Y(a.i),X(j)-X(a.i));

function tick(){
  time++;
  const all=[...col.flatMap(c=>c.ants),...spiders].filter(a=>a.out===undefined),occ={};
  for(const a of all){a.p=a.i;a.work=false;(occ[a.i]||=[]).push(a)}
  for(const a of all)for(const k of [a.i,...NB[a.i]]){
    const e=occ[k]?.find(o=>o.team!==a.team&&o.hp>0);
    if(e){e.hp-=ATK[a.job]+(a.job==='soldier'&&count(col[a.team],'Barracks')?2:0);face(a,e.i);a.work=true;break}
  }
  const claimed=new Set();
  for(const c of col){
    if(!alive(c))continue;
    for(const i of c.marks)if(!grid[i])c.marks.delete(i);
    const fr=c.rooms.find(r=>r.type==='Fungus'&&open(r)),fc=new Set(fr?cells(fr):[]);
    const door=id(X(c.home),SURF),exit=field([door]),home=field([c.home]),dig=field(c.marks),farm=fr&&field([id(fr.x,fr.y)]);
    const fl=c.flag===null?null:field([c.flag]),foe=field(all.filter(o=>o.team!==c.team).map(o=>o.i));
    const src=!c.raid&&wd.source&&byKey(wd.source);
    for(const a of c.ants){
      if(a.out!==undefined){if(a.job!=='you')trip(a);continue}
      if(a.job==='queen')continue;
      if(fc.has(a.i)){
        if(a.carry==='leaf'){c.leaves++;a.carry=false}
        else if(!a.carry&&c.fungi&&(a.job==='feed'||a.job==='you')){c.fungi--;a.carry='fungus'}
      }
      if(a.carry==='fungus'&&home[a.i]<3){c.eggs.push(0);a.carry=false}
      if(a.work)continue;
      const n=NB[a.i].filter(k=>!grid[k]),down=f=>n.reduce((b,k)=>f[k]<f[b]?k:b,a.i);
      const idle=()=>home[a.i]>6?down(home):Math.random()<.3?pick(n)??a.i:a.i;
      let to;
      if(a.job==='you'&&a.go!==undefined){const f=field([a.go]);to=down(f);if(a.i===a.go||f[a.i]>=1e9)delete a.go}
      else if(a.job==='soldier')to=foe[a.i]<16?down(foe):fl?(fl[a.i]>3?down(fl):pick(n)??a.i):idle();
      else if(a.carry==='leaf')to=farm?down(farm):a.job==='you'?a.i:idle();
      else if(a.carry&&a.job!=='you')to=down(home);
      else if(a.task==='r'||(a.job==='gather'&&fr&&src&&src.left>0)){
        if(a.i===door){a.out=0;a.dest=a.task==='r'?'r':wd.source;a.len=tripLen(a.dest);continue}
        to=down(exit);
      }else if(a.job==='feed'&&farm)to=farm[a.i]>1?down(farm):a.i;
      else if((a.job==='digger'||a.job==='you')&&dig[a.i]<1e9){
        const t=NB[a.i].find(k=>c.marks.has(k)&&!claimed.has(k));
        if(t!==undefined){claimed.add(t);face(a,t);a.work=true;if(++prog[t]>=10){grid[t]=0;prog[t]=0;c.marks.delete(t)}continue}
        to=dig[a.i]>1?down(dig):a.i;
      }else to=a.job==='you'?a.i:idle();
      if(to!==a.i&&!(a.carry==='leaf'&&time%2)){face(a,to);a.i=to}
      if(a.carry===true&&home[a.i]<3){a.carry=false;c.store++}
    }
    if(fr&&c.leaves&&time%15===0){c.leaves--;c.fungi++}
    const ripe=count(c,'Nursery')?20:40;
    c.eggs=c.eggs.map(e=>e+1);
    while(c.eggs[0]>=ripe){c.eggs.shift();c.ants.push(mk(c.home,c.team,'worker'))}
    if(!c.raid&&time%10===0&&c.ants[0].hp<HP.queen)c.ants[0].hp++;
  }
  for(const s of spiders)if(!s.work&&Math.random()<.4){const k=pick(NB[s.i].filter(k=>!grid[k]));if(k!==undefined){face(s,k);s.i=k}}
  if(!raiding_()&&col[0].ants.length>10&&time%600===0&&spiders.length<3)spiders.push(mk(id(98+rnd(60),SURF),2,'spider'));
  spiders=spiders.filter(s=>s.hp>0);
  for(const c of col){c.ants=c.ants.filter(a=>a.hp>0);if(!alive(c))c.ants=[]}
  const me=col[0];
  if(!me.raid&&alive(me)&&!me.ants.some(a=>a.job==='you'))me.ants.push(Object.assign(mk(me.home,0,'you'),view==='world'?{out:-1}:{}));
}
// The red kingdom: expands when crowded, raids when strong
function redBrain(r){
  if(!alive(r))return;
  const soldiers=r.ants.filter(a=>a.job==='soldier').length;
  if(time>1500&&soldiers>=8)r.flag=col[0].home;else if(soldiers<3)r.flag=null;
  if(r.marks.size||r.ants.length-1<cap(r)-3||r.rooms.length>=16)return;
  for(let tries=0;tries<20;tries++){
    const s=pick([{x:X(r.home),y:22},...r.rooms.filter(open)]),side=rnd(2);
    const x=Math.min(Math.max(side?s.x+(rnd(2)?1:-1)*(8+rnd(5)):s.x,3),W-4);
    const y=Math.min(Math.max(side?s.y:s.y+5+rnd(4),SKY+3),H-3);
    if(overlap(r,x,y)||(Math.abs(x-X(r.home))<6&&Math.abs(y-22)<4))continue;
    for(let k=Math.min(s.x,x);k<=Math.max(s.x,x);k++)mark(r,id(k,s.y));
    for(let k=Math.min(s.y,y);k<=Math.max(s.y,y);k++)mark(r,id(x,k));
    const room={x,y,type:pick(['Nursery','Pantry','Barracks'])};
    r.rooms.push(room);cells(room).forEach(i=>mark(r,i));return;
  }
}

function oval(x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()}
function ant(a,t,now,x=(X(a.p)*(1-t)+X(a.i)*t+.5)*S,y=(Y(a.p)*(1-t)+Y(a.i)*t+.5)*S){
  const c=a.team===0?'#160b05':a.team===1?'#c02a1d':'#333';
  const s=a.job==='queen'||a.job==='spider'?1.9:1,leg=Math.sin(now/60+a.i)*(a.work?3:2);
  g.save();g.translate(x,y);g.rotate(a.a);g.scale(s,s);g.strokeStyle=c;g.lineWidth=1;g.beginPath();
  for(const k of a.team===2?[-6,-2,2,6]:[-3,0,3]){g.moveTo(0,0);g.lineTo(k+leg,-5);g.moveTo(0,0);g.lineTo(k-leg,5)}
  g.stroke();oval(-4,0,3.5,2.8,c);oval(0,0,2,1.8,c);
  oval(4,0,a.job==='soldier'?3.6:2.6,a.job==='soldier'?3.2:2.4,c);
  if(a.job==='digger')oval(4,0,1.3,1.3,'#4a90ff');
  if(a.job==='soldier')oval(4,0,1.5,1.5,'#d9a0ff');
  if(a.carry==='fungus'){oval(8,0,4,4,'#c9822e');oval(8,0,1,1,'#fff')}else if(a.carry)oval(8,0,5,3.5,'#6faa3a');
  if(a.job==='you'){g.strokeStyle='#ffd23f';g.beginPath();g.arc(0,0,9,0,7);g.stroke()}
  g.restore();
}
function draw(t,now){
  const d=devicePixelRatio,z=cam.z,vw=cv.clientWidth/z,vh=cv.clientHeight/z;
  cam.x=Math.min(Math.max(cam.x,0),W*S-vw);cam.y=Math.min(Math.max(cam.y,0),Math.max(0,H*S-vh));
  g.setTransform(d*z,0,0,d*z,-cam.x*d*z,-cam.y*d*z);
  g.fillStyle='#bfe8ea';g.fillRect(cam.x,cam.y,vw,vh);
  const x0=cam.x/S|0,x1=Math.min(W,(cam.x+vw)/S+1),y0=Math.max(SKY,cam.y/S|0),y1=Math.min(H,(cam.y+vh)/S+1);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=id(x,y);
    g.fillStyle=grid[i]?'#8c6e60':'#ead9a4';g.fillRect(x*S,y*S,S,S);
    if(grid[i]===1){g.fillStyle='#75594f';g.fillRect(x*S+(i*7)%9,y*S+(i*13)%11,6,4);g.fillStyle='#a28575';g.fillRect(x*S+(i*11)%11,y*S+(i*5)%12,4,3)}
    else if(grid[i]===2)oval(x*S+8,y*S+8,8,7,'#b9b2aa');
    else{g.fillStyle='#d8c186';g.fillRect(x*S+(i*7)%13,y*S+(i*3)%13,3,2)}
    if(col[0].marks.has(i)){g.fillStyle='#ffd23f88';g.fillRect(x*S+1,y*S+1,S-2,S-2)}
    if(grid[i]&&prog[i]){g.fillStyle='#fff';g.fillRect(x*S+2,y*S+12,prog[i]*1.2,2)}
  }
  
  g.font='bold 13px sans-serif';g.textAlign='center';g.lineWidth=1.5;
  for(const c of col)for(const r of c.rooms){
    g.strokeStyle=c.team?'#ff6b5e':'#fff';g.setLineDash(open(r)?[]:[6,5]);g.strokeRect((r.x-2)*S,(r.y-1)*S,5*S,3*S);g.setLineDash([]);
    g.fillStyle='#2b1a0e';g.fillText(r.type,(r.x+.5)*S,(r.y+.8)*S);
  }
  if(col[0].flag!==null)oval((X(col[0].flag)+.5)*S,(Y(col[0].flag)+.5)*S,10,10,'#ffd23fbb');
  for(const c of col){
    c.eggs?.forEach((e,k)=>{
      const x=(X(c.home)-1-k%4)*S+8,y=Y(c.home)*S+11-(k/4|0)*6,s=Math.min(e/(count(c,'Nursery')?4:8)|0,4);
      oval(x,y,[2,3.5,5,3.5,3.5][s],[3,2.5,3.5,6,6][s],['#fff','#f6efd8','#efe2b8','#c9a56a','#6b4a2a'][s]);
    });
    const f=c.rooms.find(r=>r.type==='Fungus'&&open(r));
    if(f){for(let k=0;k<Math.min(c.fungi,10);k++){const x=(f.x-2)*S+6+k*7,y=(f.y+2)*S-5;oval(x,y,2,4,'#f5ecd6');oval(x,y-4,4,3,'#c9822e')}
      for(let k=0;k<Math.min(c.leaves,10);k++)oval((f.x-2)*S+8+k*7,(f.y-1)*S+20,5,3,'#6faa3a')}
  }
  for(const a of [...col.flatMap(c=>c.ants),...spiders])if(a.out===undefined)ant(a,t,now);
}

const hints={look:'Drag to move around. Pinch to zoom.',dig:'Tap or drag over soil to mark blocks. Diggers remove only those.',erase:'Drag to unmark blocks or cancel a planned room.',room:'Tap soil to plan a room, then dig a path to it. Rooms raise your ant limit.',rally:'Tap an open tunnel or the surface to send soldiers. Tap the flag to recall.'};
function setMode(m){
  mode=m;$$('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  $('#kinds').hidden=m!=='room';
}
function setKind(k){kind=k;$$('[data-k]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k))}
$$('[data-m]').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
$$('[data-k]').forEach(b=>b.onclick=()=>setKind(b.dataset.k));
const ROLES={gather:'Gather leaves',feed:'Feed queen',digger:'Dig',soldier:'Soldier'};
$('#menu').innerHTML=Object.entries(ROLES).map(([r,l])=>`<div><span>${l}</span><button data-r="${r}" data-d="-1">−</button><b id="n-${r}">0</b><button data-r="${r}" data-d="1">+</button></div>`).join('')+'<p id="free"></p>';
$('#wb').onclick=()=>$('#menu').hidden=!$('#menu').hidden;
$$('[data-r]').forEach(b=>b.onclick=()=>{
  const r=b.dataset.r,add=b.dataset.d>0,a=(stash||{col}).col[0].ants.find(a=>a.job===(add?'worker':r)&&a.out===undefined);
  if(a){a.job=add?r:'worker';a.hp=HP[a.job]}
});
let tap=null;
const pts=new Map();let undo=[],last=null;
function act(e,first){
  const r=cv.getBoundingClientRect(),me=col[0];
  if(view==='world'){tapWorld(wd.x+(e.clientX-r.left-r.width/2)/T,wd.y+(e.clientY-r.top-r.height/2)/T,first);return}
  const x=Math.floor(((e.clientX-r.left)/cam.z+cam.x)/S),y=Math.floor(((e.clientY-r.top)/cam.z+cam.y)/S);
  if(x<0||x>=W||y<0||y>=H||!alive(me))return;
  if(mode==='dig'||mode==='erase'){
    const [ax,ay]=last||[x,y],n=Math.max(Math.abs(x-ax),Math.abs(y-ay),1);
    for(let k=0;k<=n;k++){
      const i=id(Math.round(ax+(x-ax)*k/n),Math.round(ay+(y-ay)*k/n));
      if(mode==='dig'&&grid[i]===1&&!me.marks.has(i)){me.marks.add(i);undo.push(()=>me.marks.delete(i))}
      if(mode==='erase'){
        if(me.marks.delete(i))undo.push(()=>me.marks.add(i));
        me.rooms=me.rooms.filter(o=>open(o)||!cells(o).includes(i)||(cells(o).forEach(j=>me.marks.delete(j)),false));
      }
    }
    last=[x,y];
  }else if(first&&mode==='room'){
    const o={x:Math.min(Math.max(x,2),W-3),y:Math.min(Math.max(y,SKY+1),H-2),type:kind};
    if(!overlap(me,o.x,o.y)){
      const added=cells(o).filter(i=>grid[i]===1&&!me.marks.has(i));
      me.rooms.push(o);added.forEach(i=>me.marks.add(i));
      undo.push(()=>{me.rooms=me.rooms.filter(q=>q!==o);added.forEach(i=>me.marks.delete(i))});
    }
  }else if(first&&mode==='rally'){
    const i=id(x,Math.max(y,SURF)),f=me.flag;
    if(f!==null&&Math.abs(X(f)-x)<3&&Math.abs(Y(f)-y)<3)me.flag=null;else if(!grid[i])me.flag=i;
  }
}
cv.onpointerdown=e=>{
  cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size>1){undo.forEach(f=>f());undo=[];return}
  undo=[];last=null;tap=[e.clientX,e.clientY];act(e,true);
};
function span(){const [a,b]=[...pts.values()],r=cv.getBoundingClientRect();return{x:(a[0]+b[0])/2-r.left,y:(a[1]+b[1])/2-r.top,d:Math.hypot(a[0]-b[0],a[1]-b[1])||1}}
function zoom(x,y,k){const z=Math.min(Math.max(cam.z*k,.4,cv.clientWidth/(W*S)),3);cam.x+=x/cam.z-x/z;cam.y+=y/cam.z-y/z;cam.z=z}
cv.onpointermove=e=>{
  const old=pts.get(e.pointerId);if(!old)return;
  const before=pts.size===2&&span();pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(before){const s=span();cam.x-=(s.x-before.x)/cam.z;cam.y-=(s.y-before.y)/cam.z;zoom(s.x,s.y,s.d/before.d)}
  else if(mode==='look'&&view!=='world'){cam.x-=(e.clientX-old[0])/cam.z;cam.y-=(e.clientY-old[1])/cam.z}
  else act(e,false);
};
cv.onpointerup=cv.onpointercancel=e=>{
  pts.delete(e.pointerId);
  if(view==='nest'&&mode==='look'&&tap&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])<8){
    const r=cv.getBoundingClientRect(),i=id(Math.floor(((e.clientX-r.left)/cam.z+cam.x)/S),Math.max(SURF,Math.floor(((e.clientY-r.top)/cam.z+cam.y)/S)));
    const you=col[0].ants.find(a=>a.job==='you');if(you&&!grid[i])you.go=i;
  }
};
cv.onwheel=e=>{e.preventDefault();zoom(e.offsetX,e.offsetY,e.deltaY<0?1.15:.87)};
const center=()=>{cam.x=X(col[0].home)*S-cv.clientWidth/cam.z/2;cam.y=22*S-cv.clientHeight/cam.z/2};
$('#home').onclick=center;
$('#speed').onclick=e=>{speed=speed===4?1:speed*2;e.target.textContent=speed+'×'};
$('#reset').onclick=e=>{
  if(!armed){armed=true;e.target.textContent='Sure?';setTimeout(()=>{armed=false;e.target.textContent='New'},2500);return}
  armed=false;e.target.textContent='New';if(stash)leave();view='nest';wnew();wsave();fresh();center();save();
};
function save(){wsave();if(stash)return;try{localStorage[KEY]=JSON.stringify({time,grid:grid.join(''),food:food.join(''),col:col.map(c=>({...c,marks:[...c.marks],ants:c.ants.map(a=>[a.i,a.job,a.hp,a.carry,{task:a.task,out:a.out,dest:a.dest,len:a.len,got:a.got}])}))})}catch{}}
function load(){
  fresh();
  try{const s=JSON.parse(localStorage[KEY]);
    const next=s.col.map(c=>({...c,marks:new Set(c.marks),ants:c.ants.map(([i,job,hp,carry,more])=>Object.assign(mk(i,c.team,job),{hp,carry},more))}));
    grid.set([...s.grid].map(Number));time=s.time;col=next}catch{}
}
function fit(){cv.width=cv.clientWidth*devicePixelRatio;cv.height=cv.clientHeight*devicePixelRatio}
let prev=0,frame=0,sec=0;
const raiding_=()=>view==='raid';
$('#go').onclick=()=>{go();save()};
$('#cut').onclick=()=>{const c=pileHere();if(c&&!wd.hold){wd.hold='leaf';wd.used[c.key]=(wd.used[c.key]||0)+1}};
$('#src').onclick=()=>{const c=pileHere();if(c)wd.source=c.key};
function loop(now){
  const step=200/speed,dt=Math.min(now-frame,100);frame=now;
  if(now-prev>=step){tick();prev=now}
  if(now-sec>1000){wd.age++;redSim();sec=now}
  if(view==='world')drawWorld(now,dt);else draw(Math.min((now-prev)/step,1),now);
  const me=col[0],home=(stash||{col}).col[0];
  document.body.className=view;
  $('#go').textContent=goLabel();
  const own=home.ants.filter(a=>a.job!=='queen');
  $('#stats').textContent=`${own.length} ants, ${home.leaves} leaves, ${home.fungi} fungi`;
  for(const r in ROLES)$('#n-'+r).textContent=own.filter(a=>a.job===r).length;
  $('#free').textContent='Idle workers: '+own.filter(a=>a.job==='worker').length;
  const fr=home.rooms.find(r=>r.type==='Fungus');
  $('#hint').textContent=view==='world'?(wd.hold?'Carry the leaf home. You walk slower with it.':'Walk to a giant leaf to cut a piece or send gatherers.'):view==='raid'?'Your soldiers head for the red queen.':!alive(me)?'Your queen has fallen. Tap New.':
    !fr?'First: tap Room, then Fungus, and place it beside your tunnel.':!open(fr)?'Your ant is digging the fungus room.':me.fungi?'Tap the fungus room to take fungus, then tap the queen.':me.leaves?'The fungus is growing.':mode==='look'?'Go outside for a leaf piece, then tap the fungus room.':hints[mode];
  pileBar();
  requestAnimationFrame(loop);
}
wload();load();setKind(kind);setMode('look');fit();center();addEventListener('resize',fit);
setInterval(save,5000);requestAnimationFrame(loop);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
