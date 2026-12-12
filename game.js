const W=32,H=44,SKY=6,N=W*H,S=16;
const cv=document.getElementById('c'),g=cv.getContext('2d');
cv.width=W*S;cv.height=H*S;
let grid,food,ants,store,flag=null,mode='watch',speed=1,armed=false;
const id=(x,y)=>y*W+x;
const inb=(x,y)=>x>=0&&x<W&&y>=SKY-1&&y<H;
const near=i=>{const x=i%W,y=i/W|0;return [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].filter(p=>inb(...p)).map(p=>id(...p))};
const HOME=id(16,20);
const newAnt=(i,queen,job='worker')=>({i,p:i,carry:false,queen,a:0,job});
let foes=[],rooms=[],qhp=30,wave=400,time=0,kind='Nursery';
const startJob=k=>['worker','worker','digger','soldier'][k%4];
const cells=r=>{const a=[];for(let y=r.y-1;y<=r.y+1;y++)for(let x=r.x-2;x<=r.x+2;x++)a.push(id(x,y));return a};
const built=t=>rooms.filter(r=>r.type===t&&cells(r).every(i=>!grid[i]));

function fresh(){
  grid=new Uint8Array(N);food=new Uint8Array(N);store=0;flag=null;rooms=[];foes=[];qhp=30;wave=400;
  for(let i=SKY*W;i<N;i++)grid[i]=1;
  for(let y=SKY;y<=20;y++)grid[id(16,y)]=0;
  for(let x=13;x<=19;x++){grid[id(x,20)]=0;grid[id(x,19)]=0}
  ants=[newAnt(HOME,true)];
  for(let k=0;k<12;k++)ants.push(newAnt(HOME,false,startJob(k)));
  for(let k=0;k<4;k++)drop(3+k*8);
}
function drop(x){for(let d=-1;d<=1;d++)if(inb(x+d,SKY-1))food[id(x+d,SKY-1)]=3}

// Distance from the goals to every cell. soil = cost of digging (0 = can't dig)
function field(goals,soil){
  const d=new Int32Array(N).fill(1e9),q=[[]];
  for(const i of goals){d[i]=0;q[0].push(i)}
  for(let c=0;c<q.length;c++)for(const i of q[c]||[]){
    if(d[i]!==c)continue;
    for(const j of near(i)){
      const cost=grid[i]?soil:1; if(!cost)continue;
      if(grid[j]&&!soil)continue;
      if(c+cost<d[j]){d[j]=c+cost;(q[c+cost]||=[]).push(j)}
    }
  }
  return d;
}
const pick=a=>a[Math.random()*a.length|0];

function tick(){
  if(qhp<=0)return;
  time++;
  const home=field([HOME,...built('Pantry').map(r=>id(r.x,r.y))],6);
  const goals=[];food.forEach((v,i)=>v&&goals.push(i));
  const fd=field(goals,0);
  const fl=flag!==null?field([flag],6):null;
  const plan=rooms.flatMap(cells).filter(i=>grid[i]);
  const fr=plan.length?field(plan,6):null;
  const fe=foes.length?field(foes.map(e=>e.i),0):null;
  for(const a of ants){
    a.p=a.i;
    if(a.queen)continue;
    const n=near(a.i),open=n.filter(j=>!grid[j]);
    const down=f=>n.reduce((b,j)=>f[j]<f[b]?j:b,a.i);
    let to;
    if(a.job==='soldier'&&fe&&fe[a.i]<1e9)to=down(fe);
    else if(a.carry)to=down(home);
    else if(fl&&a.job!=='worker')to=fl[a.i]>2?down(fl):pick(n.filter(j=>fl[j]<=3))??a.i;
    else if(a.job==='digger'&&fr)to=down(fr);
    else if(a.job==='worker'&&fd[a.i]<1e9&&Math.random()<.85)to=down(fd);
    else if(a.job==='soldier'&&home[a.i]>14&&Math.random()<.6)to=down(home);
    else{
      const soil=a.job==='digger'?n.filter(j=>grid[j]&&j/W>SKY+1):[];
      to=soil.length&&Math.random()<.06?pick(soil):pick(open)??down(home);
    }
    if(to!==a.i){
      a.a=Math.atan2((to/W|0)-(a.i/W|0),to%W-a.i%W);
      if(grid[to])grid[to]=0;
      else a.i=to;
    }
    if(a.job==='worker'&&!a.carry&&food[a.i]){food[a.i]--;a.carry=true}
    if(a.carry&&home[a.i]<3){a.carry=false;store++}
  }
  const cost=built('Nursery').length?2:3;
  if(store>=cost&&ants.length<80){store-=cost;ants.push(newAnt(HOME,false,pick(ants.slice(1))?.job))}
  if(ants.length<4&&Math.random()<.02)store++;
  if(Math.random()<.012)drop(1+Math.random()*30|0);
  fight();
}
function fight(){
  if(--wave<=0){
    wave=350+Math.random()*250|0;
    const s=id(Math.random()<.5?0:W-1,SKY-1);
    const add=(type,hp)=>foes.push({i:s,p:s,type,hp,max:hp,a:0});
    if(Math.random()<.5)add('spider',60);else for(let k=0;k<3;k++)add('red',10);
  }
  const toQ=field([HOME],0),hit=built('Barracks').length?4:2;
  for(const e of foes){
    e.p=e.i;
    const n=near(e.i).filter(j=>!grid[j]);
    if(e.type==='red'&&Math.random()<.3)e.i=pick(n)??e.i;
    else if(e.type==='red'||time%2)e.i=n.reduce((b,j)=>toQ[j]<toQ[b]?j:b,e.i);
    const close=ants.filter(a=>!a.queen&&Math.abs(a.i%W-e.i%W)+Math.abs((a.i/W|0)-(e.i/W|0))<=1);
    for(const a of close)e.hp-=a.job==='soldier'?hit:.2;
    if(close.length&&Math.random()<(e.type==='spider'?.15:.04))ants.splice(ants.indexOf(pick(close)),1);
    if(toQ[e.i]<3){if(e.type==='red'&&store)store--;else qhp--}
  }
  foes=foes.filter(e=>e.hp>0);
  if(!foes.length&&qhp<30&&time%20===0)qhp++;
}

const pos=(a,t)=>[((a.p%W)*(1-t)+(a.i%W)*t+.5)*S,((a.p/W|0)*(1-t)+(a.i/W|0)*t+.5)*S];
function oval(x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()}
function draw(t,now){
  g.fillStyle='#bfe8ea';g.fillRect(0,0,W*S,SKY*S);
  for(let i=SKY*W;i<N;i++){
    const x=i%W*S,y=(i/W|0)*S;
    g.fillStyle=grid[i]?((i*7919)%13<3?'#cf9750':'#d9a55b'):'#6b4324';
    g.fillRect(x,y,S,S);
  }
  g.font='bold 13px sans-serif';g.textAlign='center';g.lineWidth=1;
  for(const r of rooms){
    const x=(r.x-2)*S,y=(r.y-1)*S,done=cells(r).every(i=>!grid[i]);
    g.strokeStyle='#fff';g.setLineDash(done?[]:[6,5]);g.strokeRect(x,y,5*S,3*S);g.setLineDash([]);
    g.fillStyle='#fff';g.fillText(r.type,x+2.5*S,y+S*1.8);
  }
  food.forEach((v,i)=>{if(v)oval((i%W+.5)*S,((i/W|0)+.6)*S,2+v,2+v,'#4f9d2f')});
  if(flag!==null)oval((flag%W+.5)*S,((flag/W|0)+.5)*S,9,9,'#ffd23f99');
  for(const a of ants){
    const [x,y]=pos(a,a.queen?1:t),s=a.queen?1.9:1,leg=Math.sin(now/60+a.i)*2;
    g.save();g.translate(x,y);g.rotate(a.a);g.scale(s,s);
    const col={worker:'#1c0f08',digger:'#2456a6',soldier:'#7b2cbf'}[a.job];
    g.strokeStyle=col;g.beginPath();
    for(const k of [-3,0,3]){g.moveTo(0,0);g.lineTo(k+leg,-5);g.moveTo(0,0);g.lineTo(k-leg,5)}
    g.stroke();
    oval(-4,0,3.5,2.8,col);oval(0,0,2,1.8,col);oval(4,0,a.job==='soldier'?3.6:2.6,a.job==='soldier'?3.2:2.4,col);
    if(a.carry)oval(7,0,2.5,2.5,'#7ed957');
    g.restore();
  }
  for(const e of foes){
    const [x,y]=pos(e,t),big=e.type==='spider',c=big?'#222':'#d62828',r=big?8:4;
    g.strokeStyle=c;g.lineWidth=big?2:1;g.beginPath();
    for(const k of [-1,-.35,.35,1]){g.moveTo(x,y);g.lineTo(x-r*1.8,y+k*r*1.5);g.moveTo(x,y);g.lineTo(x+r*1.8,y+k*r*1.5)}
    g.stroke();oval(x,y,r,r*.8,c);
    g.fillStyle='#ffd23f';g.fillRect(x-8,y-r-6,16*e.hp/e.max,3);
  }
}

const $=s=>document.querySelector(s);
const hints={build:'Pick a room, then tap the soil. Diggers carve it. Nursery: cheaper babies. Pantry: extra drop-off. Barracks: stronger soldiers.',watch:'Sit back. The colony digs, gathers and grows on its own.',lead:'Tap to send diggers and soldiers there. Tap the marker to release them.',food:'Tap to drop food on the surface.'};
function setMode(m){
  mode=m;if(m==='watch')flag=null;
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  $('#jobs').hidden=m==='build';$('#kinds').hidden=m!=='build';
}
function setKind(k){kind=k;document.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k))}
document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>setKind(b.dataset.k));
document.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{
  const w=ants.filter(a=>!a.queen&&a.job!==b.dataset.j),n=a=>w.filter(o=>o.job===a.job).length;
  const a=w.sort((p,q)=>n(q)-n(p))[0];if(a)a.job=b.dataset.j;
});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
cv.onpointerdown=e=>{
  const r=cv.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width*W|0,y=(e.clientY-r.top)/r.height*H|0;
  if(mode==='food')drop(x);
  if(mode==='build'){
    const o={x:Math.min(Math.max(x,2),W-3),y:Math.min(Math.max(y,SKY+1),H-2),type:kind};
    if(rooms.length<6&&!rooms.some(r=>Math.abs(r.x-o.x)<6&&Math.abs(r.y-o.y)<4))rooms.push(o);
  }
  if(mode==='lead'){const i=id(x,Math.max(y,SKY-1));flag=flag!==null&&Math.abs(flag%W-x)<2&&Math.abs((flag/W|0)-y)<2?null:i}
};
$('#speed').onclick=e=>{speed=speed===4?1:speed*2;e.target.textContent=speed+'×'};
$('#reset').onclick=e=>{
  if(!armed){armed=true;e.target.textContent='Sure?';setTimeout(()=>{armed=false;e.target.textContent='New farm'},2500);return}
  armed=false;e.target.textContent='New farm';fresh();save();
};
function fit(){const m=$('main'),k=Math.min((m.clientWidth-14)/W,(m.clientHeight-14)/H);cv.style.width=W*k+'px';cv.style.height=H*k+'px'}
function save(){try{localStorage.antfarm=JSON.stringify({grid:[...grid],food:[...food],store,rooms,qhp,jobs:ants.slice(1).map(a=>a.job)})}catch{}}
function load(){
  fresh();
  try{const s=JSON.parse(localStorage.antfarm);grid.set(s.grid);food.set(s.food);store=s.store;rooms=s.rooms||[];qhp=s.qhp??30;
    const jobs=s.jobs||Array.from({length:s.n-1},(_,k)=>startJob(k));
    ants=[newAnt(HOME,true),...jobs.map(job=>newAnt(HOME,false,job))]}catch{}
}
let last=0;
function loop(now){
  const step=220/speed;
  if(now-last>=step){tick();last=now}
  draw(Math.min((now-last)/step,1),now);
  $('#stats').textContent=ants.length+' ants, '+store+' food';
  for(const b of document.querySelectorAll('[data-j]'))b.textContent=b.dataset.n+' '+ants.filter(a=>!a.queen&&a.job===b.dataset.j).length;
  $('#hint').textContent=qhp<=0?'The queen has fallen. Tap New farm.':foes.length?'Intruders! Queen health '+qhp+'/30':hints[mode];
  requestAnimationFrame(loop);
}
load();setKind(kind);setMode('watch');fit();addEventListener('resize',fit);
setInterval(save,5000);requestAnimationFrame(loop);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
