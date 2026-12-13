// Endless top-down world, generated from a seed, plus raids on red nests
let view='nest',stash=null,raiding=null,target=null,trail=[],wd;
const WKEY='wildants-world5',T=24,R=40;
let picked=null;
const C=14;
function wnew(){picked=null;wd={seed:Math.random()*1e9|0,x:0,y:2,used:{},red:{},hold:false,source:null,won:{},age:0};target=null;trail=[]}
function wload(){wnew();try{wd=JSON.parse(localStorage[WKEY])||wd}catch{}wd.used||={}}
function wsave(){try{localStorage[WKEY]=JSON.stringify(wd)}catch{}}
function hash(x,y,k){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(wd.seed+k,1274126177);h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296}
function mound(rx,ry){
  if((!rx&&!ry)||hash(rx,ry,1)>.6)return null;
  // red kingdoms keep growing as time passes
  return{x:rx*R+5+(hash(rx,ry,2)*30|0),y:ry*R+5+(hash(rx,ry,3)*30|0),key:rx+','+ry,level:Math.floor(Math.max(1,Math.hypot(rx,ry))+wd.age/300)};
}
// Food piles: one possible pile per 14x14 area, and always one near home
function cluster(rx,ry){
  const home=!rx&&!ry;if(!home&&hash(rx,ry,30)>.45)return null;
  const key=rx+','+ry,x=home?5:rx*C+3+(hash(rx,ry,31)*8|0),y=home?-6:ry*C+3+(hash(rx,ry,32)*8|0);
  return{x,y,key,left:Math.ceil(100+(hash(rx,ry,34)*200|0)-(wd.used[key]||0))};
}
const byKey=k=>cluster(...k.split(',').map(Number));
// out in one third of the trip, home (carrying, so slower) in two thirds
function tripLen(k){if(k==='r')return 60;const c=byKey(k);return 3*Math.round(Math.hypot(c.x,c.y)*3+3)}
function trip(a){
  a.out++;
  if(a.out===a.len/3&&a.dest!=='r'){const c=byKey(a.dest);if(c.left>0){wd.used[a.dest]=(wd.used[a.dest]||0)+1;a.got=1}else wd.source=null}
  if(a.out>=a.len){a.carry=a.dest==='r'?true:a.got?'leaf':false;a.got=0;delete a.out}
}
function near3(x,y){const a=[];for(let i=-1;i<2;i++)for(let k=-1;k<2;k++){const c=cluster(Math.floor(x/C)+i,Math.floor(y/C)+k);if(c&&c.left>0)a.push(c)}return a.sort((p,q)=>Math.hypot(p.x-x,p.y-y)-Math.hypot(q.x-x,q.y-y))}
function tapWorld(x,y){target=[x,y]}
const pileHere=()=>view==='world'&&near3(wd.x,wd.y).find(c=>Math.hypot(c.x-wd.x,c.y-wd.y)<3.5);
function pileBar(){
  const c=pileHere();$('#crew').hidden=!c;
  if(c){$('#cut').disabled=!!wd.hold;$('#src').textContent=wd.source===c.key?'Gathering here':'Send gatherers here'}
}
const redState=m=>wd.red[m.key]||={ants:2+m.level*2,food:0};
// red colonies gather from their nearest leaf and hatch more ants
function redSim(){
  for(const k in wd.red){
    if(wd.won[k])continue;
    const r=wd.red[k],m=mound(...k.split(',').map(Number)),c=near3(m.x,m.y)[0];if(!c)continue;
    const got=r.ants*.6/(Math.hypot(c.x-m.x,c.y-m.y)*1.8+5);
    r.food+=got;wd.used[c.key]=(wd.used[c.key]||0)+got;
    while(r.food>=3&&r.ants<60){r.food-=3;r.ants++}
  }
}
function walker(ax,ay,bx,by,f,k,team,now){
  const out=f<1/3,p=out?f*3:(1-f)*1.5,an=Math.atan2(by-ay,bx-ax)+(out?0:Math.PI),off=(k%5-2)*5;
  ant({i:k,a:an,team,job:'worker',carry:out?false:'leaf'},1,now,ax+(bx-ax)*p-Math.sin(an)*off,ay+(by-ay)*p+Math.cos(an)*off);
}
function nearby(){const m=mound(Math.floor(wd.x/R),Math.floor(wd.y/R));return m&&!wd.won[m.key]&&Math.hypot(m.x-wd.x,m.y-wd.y)<2.5?m:null}
const atHome=()=>Math.hypot(wd.x,wd.y)<2.5;
const soldiers=()=>(stash||{col}).col[0].ants.filter(a=>a.job==='soldier').length;

function hill(x,y,c,label){
  oval(x,y,T*1.8,T*1.5,c);oval(x,y,T*1.1,T*.9,'#f1e0b0');oval(x,y,T*.45,T*.35,'#2b1a0e');
  g.fillStyle='#2b1a0e';g.fillText(label,x,y-T*1.7);
}
function drawWorld(now,dt){
  let moving=false;
  if(target){
    const dx=target[0]-wd.x,dy=target[1]-wd.y,d=Math.hypot(dx,dy),s=Math.min(d,dt*(wd.hold?.003:.006));
    if(d<.05)target=null;else{moving=true;wd.x+=dx/d*s;wd.y+=dy/d*s;
      const last=trail[0];if(!last||Math.hypot(wd.x-last[0],wd.y-last[1])>.25){trail.unshift([wd.x,wd.y,Math.atan2(dy,dx)]);trail.length=Math.min(trail.length,120)}}
  }
  const d=devicePixelRatio,w=cv.clientWidth,h=cv.clientHeight,ox=w/2-wd.x*T,oy=h/2-wd.y*T;
  g.setTransform(d,0,0,d,0,0);g.font='bold 13px sans-serif';g.textAlign='center';
  const x0=Math.floor(-ox/T)-1,y0=Math.floor(-oy/T)-1;
  for(let y=y0;y<y0+h/T+3;y++)for(let x=x0;x<x0+w/T+3;x++){
    const grass=hash(x>>3,y>>3,5)<.3&&hash(x>>1,y>>1,6)<.8,px=ox+x*T,py=oy+y*T;
    g.fillStyle=grass?'#cfe28c':'#ead9a4';g.fillRect(px,py,T+1,T+1);
    g.fillStyle=grass?'#a9c863':'#d8c186';
    for(let k=0;k<3;k++)g.fillRect(px+hash(x,y,10+k)*T,py+hash(x,y,20+k)*T,3,grass?6:3);
  }
  for(let y=y0;y<y0+h/T+3;y++)for(let x=x0;x<x0+w/T+3;x++)if(hash(x,y,7)>.988){const px=ox+x*T+T/2,py=oy+y*T+T/2;oval(px,py,11,8,'#8d8378');oval(px-3,py-3,5,3,'#b3aa9f')}
  for(let ry=Math.floor(y0/C)-1;ry<=(y0+h/T)/C+1;ry++)for(let rx=Math.floor(x0/C)-1;rx<=(x0+w/T)/C+1;rx++){
    const c=cluster(rx,ry);if(!c||c.left<=0)continue;
    const cx=ox+c.x*T,cy=oy+c.y*T;
    if(wd.source===c.key){g.strokeStyle='#7b4fb5';g.lineWidth=3;g.beginPath();g.arc(cx,cy,T*2,0,7);g.stroke()}
    const s=T*(1.2+Math.min(c.left,300)/200);
    g.save();g.translate(cx,cy);g.rotate(-.5);oval(0,0,s*1.5,s*.8,'#78b343');g.strokeStyle='#d7efa0';g.lineWidth=3;g.beginPath();g.moveTo(-s*1.7,0);g.lineTo(s*1.3,0);
    for(let k=-1;k<2;k++){g.moveTo(k*s*.6,0);g.lineTo(k*s*.6+s*.4,-s*.5);g.moveTo(k*s*.6,0);g.lineTo(k*s*.6+s*.4,s*.5)}g.stroke();g.restore();
    g.fillStyle='#2b1a0e';g.fillText('Leaf '+c.left,cx,cy-s*1.3);
  }
  hill(ox,oy,'#b08a55','Your nest');
  for(let ry=Math.floor(y0/R)-1;ry<=(y0+h/T)/R+1;ry++)for(let rx=Math.floor(x0/R)-1;rx<=(x0+w/T)/R+1;rx++){
    const m=mound(rx,ry);if(m&&!wd.won[m.key]){const c=near3(m.x,m.y)[0]||{x:m.x+6,y:m.y+3},n=Math.min(Math.ceil(redState(m).ants*.6),10);for(let k=0;k<n;k++)walker(ox+m.x*T,oy+m.y*T,ox+c.x*T,oy+c.y*T,(now/(Math.hypot(c.x-m.x,c.y-m.y)*1200+2000)+k/n)%1,k,1,now)}
    if(m)hill(ox+m.x*T,oy+m.y*T,wd.won[m.key]?'#999':'#c0563f',wd.won[m.key]?'Conquered':'Red nest, '+redState(m).ants+' ants');
  }
  (stash||{col}).col[0].ants.forEach((a,k)=>{if(a.dest&&a.out>=0){const c=byKey(a.dest);walker(ox,oy,ox+c.x*T,oy+c.y*T,a.out/a.len,k,0,now)}});
  for(let k=Math.min(soldiers(),12);k>0;k--){
    const p=trail[k*4];if(p)ant({i:k,a:p[2],team:0,job:'soldier'},1,moving?now:0,ox+p[0]*T+(k%2?7:-7),oy+p[1]*T);
  }
  ant({i:0,a:trail[0]?.[2]??-1.57,team:0,job:'you',carry:wd.hold},1,moving?now:0,w/2,h/2);
  if(!atHome()){const a=Math.atan2(-wd.y,-wd.x);g.fillStyle='#2b1a0e';g.fillText('Home '+Math.round(Math.hypot(wd.x,wd.y))+' steps',w/2+Math.cos(a)*90,h/2+Math.sin(a)*90)}
}

function raid(m){
  const squad=col[0].ants.filter(a=>a.job==='soldier');
  if(!squad.length)return;
  col[0].ants=col[0].ants.filter(a=>a.job!=='soldier');
  stash={grid,food,prog,col,spiders,time};raiding=m;
  grid=new Uint8Array(N).fill(1,SKY*W);food=new Uint8Array(N);prog=new Uint8Array(N);spiders=[];time=0;
  const size=Math.min(redState(m).ants,40),red=colony(1,128,size),door=id(114,SURF);
  for(let k=0;k<Math.ceil(size/8);k++){
    const x=128+(k%2?1:-1)*(8+rnd(8)),y=29+(k>>1)*8,room={x,y,type:pick(['Nursery','Barracks'])};
    for(let j=22;j<=y;j++)grid[id(128,j)]=0;
    for(let j=Math.min(x,128);j<=Math.max(x,128);j++)grid[id(j,y)]=0;
    cells(room).forEach(i=>grid[i]=0);red.rooms.push(room);
  }
  col=[{team:0,raid:true,home:door,store:0,rooms:[],marks:new Set(),flag:red.home,ants:squad.map(a=>mk(door,0,'soldier'))},red];
  red.ants.forEach(a=>{if(a.job==='worker')a.task='r'});
  view='raid';setMode('rally');center();
}
function leave(){
  const n=col[0].ants.length,won=!col[1].ants.length,m=raiding;
  ({grid,food,prog,col,spiders,time}=stash);stash=null;
  for(let k=0;k<n;k++)col[0].ants.push(mk(col[0].home,0,'soldier'));
  if(won){wd.won[m.key]=1;col[0].fungi+=5}
  view='world';
}
function goLabel(){
  if(view==='nest')return'Go outside';
  if(view==='raid')return!col[1].ants.length?'Victory! Claim the food':'Retreat';
  if(atHome())return'Enter your nest';
  const m=nearby();return m?(soldiers()?'Raid this nest':'You need soldiers to raid'):'Walk home';
}
function go(){
  const you=(stash||{col}).col[0].ants.find(a=>a.job==='you');
  if(view==='nest'){view='world';target=null;wd.x=0;wd.y=2;trail=[];if(you){wd.hold=you.carry;you.out=-1;delete you.go}}
  else if(view==='raid')leave();
  else if(atHome()){if(you){delete you.out;you.i=id(128,SURF);you.carry=wd.hold;wd.hold=false}view='nest';setMode('look');center()}
  else if(nearby())raid(nearby());
  else target=[0,1];
}
