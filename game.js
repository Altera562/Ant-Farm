const W=32,H=44,SKY=6,N=W*H,S=16;
const cv=document.getElementById('c'),g=cv.getContext('2d');
cv.width=W*S;cv.height=H*S;
let grid,food,ants,store,flag=null,mode='watch',speed=1,armed=false;
const id=(x,y)=>y*W+x;
const inb=(x,y)=>x>=0&&x<W&&y>=SKY-1&&y<H;
const near=i=>{const x=i%W,y=i/W|0;return [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].filter(p=>inb(...p)).map(p=>id(...p))};
const HOME=id(16,20);
const newAnt=(i,queen)=>({i,p:i,carry:false,queen,a:0});

function fresh(){
  grid=new Uint8Array(N);food=new Uint8Array(N);store=0;flag=null;
  for(let i=SKY*W;i<N;i++)grid[i]=1;
  for(let y=SKY;y<=20;y++)grid[id(16,y)]=0;
  for(let x=13;x<=19;x++){grid[id(x,20)]=0;grid[id(x,19)]=0}
  ants=[newAnt(HOME,true)];
  for(let k=0;k<12;k++)ants.push(newAnt(HOME));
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
  const home=field([HOME],6);
  const goals=[];food.forEach((v,i)=>v&&goals.push(i));
  const fd=field(goals,0);
  const fl=flag!==null?field([flag],6):null;
  for(const a of ants){
    a.p=a.i;
    if(a.queen)continue;
    const n=near(a.i),open=n.filter(j=>!grid[j]);
    const down=f=>n.reduce((b,j)=>f[j]<f[b]?j:b,a.i);
    let to;
    if(a.carry)to=down(home);
    else if(fl)to=fl[a.i]>2?down(fl):pick(n.filter(j=>fl[j]<=3))??a.i;
    else if(fd[a.i]<1e9&&Math.random()<.85)to=down(fd);
    else{
      const soil=n.filter(j=>grid[j]&&j/W>SKY+1);
      to=soil.length&&Math.random()<.02?pick(soil):pick(open)??down(home);
    }
    if(to!==a.i){
      a.a=Math.atan2((to/W|0)-(a.i/W|0),to%W-a.i%W);
      if(grid[to])grid[to]=0;      // digging takes this turn
      else a.i=to;
    }
    if(!a.carry&&food[a.i]){food[a.i]--;a.carry=true}
    if(a.carry&&home[a.i]<3){a.carry=false;store++}
  }
  if(store>=3&&ants.length<80){store-=3;ants.push(newAnt(HOME))}
  if(Math.random()<.012)drop(1+Math.random()*30|0);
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
  food.forEach((v,i)=>{if(v)oval((i%W+.5)*S,((i/W|0)+.6)*S,2+v,2+v,'#4f9d2f')});
  if(flag!==null)oval((flag%W+.5)*S,((flag/W|0)+.5)*S,9,9,'#ffd23f99');
  for(const a of ants){
    const [x,y]=pos(a,a.queen?1:t),s=a.queen?1.9:1,leg=Math.sin(now/60+a.i)*2;
    g.save();g.translate(x,y);g.rotate(a.a);g.scale(s,s);
    g.strokeStyle='#1c0f08';g.beginPath();
    for(const k of [-3,0,3]){g.moveTo(0,0);g.lineTo(k+leg,-5);g.moveTo(0,0);g.lineTo(k-leg,5)}
    g.stroke();
    oval(-4,0,3.5,2.8,'#1c0f08');oval(0,0,2,1.8,'#1c0f08');oval(4,0,2.6,2.4,'#1c0f08');
    if(a.carry)oval(7,0,2.5,2.5,'#7ed957');
    g.restore();
  }
}

const $=s=>document.querySelector(s);
const hints={watch:'Sit back. The colony digs, gathers and grows on its own.',lead:'Tap anywhere to send ants there, digging as they go. Tap the marker to release them.',food:'Tap to drop food on the surface.'};
function setMode(m){
  mode=m;if(m==='watch')flag=null;
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  $('#hint').textContent=hints[m];
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
cv.onpointerdown=e=>{
  const r=cv.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width*W|0,y=(e.clientY-r.top)/r.height*H|0;
  if(mode==='food')drop(x);
  if(mode==='lead'){const i=id(x,Math.max(y,SKY-1));flag=flag!==null&&Math.abs(flag%W-x)<2&&Math.abs((flag/W|0)-y)<2?null:i}
};
$('#speed').onclick=e=>{speed=speed===4?1:speed*2;e.target.textContent=speed+'×'};
$('#reset').onclick=e=>{
  if(!armed){armed=true;e.target.textContent='Sure?';setTimeout(()=>{armed=false;e.target.textContent='New farm'},2500);return}
  armed=false;e.target.textContent='New farm';fresh();save();
};
function fit(){const m=$('main'),k=Math.min((m.clientWidth-14)/W,(m.clientHeight-14)/H);cv.style.width=W*k+'px';cv.style.height=H*k+'px'}
function save(){try{localStorage.antfarm=JSON.stringify({grid:[...grid],food:[...food],store,n:ants.length})}catch{}}
function load(){
  fresh();
  try{const s=JSON.parse(localStorage.antfarm);grid.set(s.grid);food.set(s.food);store=s.store;
    ants=[newAnt(HOME,true)];while(ants.length<s.n)ants.push(newAnt(HOME))}catch{}
}
let last=0;
function loop(now){
  const step=220/speed;
  if(now-last>=step){tick();last=now}
  draw(Math.min((now-last)/step,1),now);
  $('#stats').textContent=ants.length+' ants';
  requestAnimationFrame(loop);
}
load();setMode('watch');fit();addEventListener('resize',fit);
setInterval(save,5000);requestAnimationFrame(loop);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
