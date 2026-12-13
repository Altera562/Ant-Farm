// Endless top-down world, generated from a seed, plus raids on red nests
let view='nest',stash=null,raiding=null,target=null,trail=[],wd;
const WKEY='wildants-world4',T=24,R=40;
function wnew(){wd={seed:Math.random()*1e9|0,x:0,y:2,taken:{},won:{},age:0};target=null;trail=[]}
function wload(){wnew();try{wd=JSON.parse(localStorage[WKEY])||wd}catch{}}
function wsave(){try{localStorage[WKEY]=JSON.stringify(wd)}catch{}}
function hash(x,y,k){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(wd.seed+k,1274126177);h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296}
function mound(rx,ry){
  if((!rx&&!ry)||hash(rx,ry,1)>.6)return null;
  // red kingdoms keep growing as time passes
  return{x:rx*R+5+(hash(rx,ry,2)*30|0),y:ry*R+5+(hash(rx,ry,3)*30|0),key:rx+','+ry,level:Math.floor(Math.max(1,Math.hypot(rx,ry))+wd.age/300)};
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
    const dx=target[0]-wd.x,dy=target[1]-wd.y,d=Math.hypot(dx,dy),s=Math.min(d,dt*.006);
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
  for(let y=y0;y<y0+h/T+3;y++)for(let x=x0;x<x0+w/T+3;x++){
    const v=hash(x,y,7),px=ox+x*T+T/2,py=oy+y*T+T/2,key=x+','+y;
    if(v<.02&&!wd.taken[key]){
      if(moving&&Math.hypot(x+.5-wd.x,y+.5-wd.y)<1){wd.taken[key]=1;(stash||{col}).col[0].store+=v<.004?6:2;continue}
      if(v<.004){oval(px,py+4,3,7,'#f5ecd6');oval(px,py-3,10,7,'#c9822e')}
      else if(v<.012){g.save();g.translate(px,py);g.rotate(v*500);oval(0,0,14,7,'#6faa3a');g.fillStyle='#d7efa0';g.fillRect(-12,-1,24,2);g.restore()}
      else oval(px,py,5,8,'#8a4f24');
    }else if(v>.988){oval(px,py,11,8,'#8d8378');oval(px-3,py-3,5,3,'#b3aa9f')}
  }
  hill(ox,oy,'#b08a55','Your nest');
  for(let ry=Math.floor(y0/R)-1;ry<=(y0+h/T)/R+1;ry++)for(let rx=Math.floor(x0/R)-1;rx<=(x0+w/T)/R+1;rx++){
    const m=mound(rx,ry);if(m)hill(ox+m.x*T,oy+m.y*T,wd.won[m.key]?'#999':'#c0563f',wd.won[m.key]?'Conquered':'Red nest, level '+m.level);
  }
  for(let k=Math.min(soldiers(),12);k>0;k--){
    const p=trail[k*4];if(p)ant({i:k,a:p[2],team:0,job:'soldier'},1,moving?now:0,ox+p[0]*T+(k%2?7:-7),oy+p[1]*T);
  }
  ant({i:0,a:trail[0]?.[2]??-1.57,team:0,job:'worker'},1,moving?now:0,w/2,h/2);
  if(!atHome()){const a=Math.atan2(-wd.y,-wd.x);g.fillStyle='#2b1a0e';g.fillText('Home '+Math.round(Math.hypot(wd.x,wd.y))+' steps',w/2+Math.cos(a)*90,h/2+Math.sin(a)*90)}
}

function raid(m){
  const squad=col[0].ants.filter(a=>a.job==='soldier');
  if(!squad.length)return;
  col[0].ants=col[0].ants.filter(a=>a.job!=='soldier');
  stash={grid,food,prog,col,spiders,time};raiding=m;
  grid=new Uint8Array(N).fill(1,SKY*W);food=new Uint8Array(N);prog=new Uint8Array(N);spiders=[];time=0;
  const red=colony(1,128),door=id(114,SURF);
  for(let k=0;k<Math.min(m.level,10);k++){
    const x=128+(k%2?1:-1)*(8+rnd(8)),y=29+(k>>1)*8,room={x,y,type:pick(['Nursery','Pantry','Barracks'])};
    for(let j=22;j<=y;j++)grid[id(128,j)]=0;
    for(let j=Math.min(x,128);j<=Math.max(x,128);j++)grid[id(j,y)]=0;
    cells(room).forEach(i=>grid[i]=0);red.rooms.push(room);
    for(let n=0;n<2;n++)red.ants.push(mk(id(x,y),1,n?'soldier':'worker'));
  }
  col=[{team:0,raid:true,home:door,store:0,rooms:[],marks:new Set(),flag:red.home,ants:squad.map(a=>mk(door,0,'soldier'))},red];
  view='raid';setMode('rally');center();
}
function leave(){
  const n=col[0].ants.length,won=!col[1].ants.length,m=raiding;
  ({grid,food,prog,col,spiders,time}=stash);stash=null;
  for(let k=0;k<n;k++)col[0].ants.push(mk(col[0].home,0,'soldier'));
  if(won){wd.won[m.key]=1;col[0].store+=m.level*15}
  view='world';
}
function goLabel(){
  if(view==='nest')return'Go outside';
  if(view==='raid')return!col[1].ants.length?'Victory! Claim the food':'Retreat';
  if(atHome())return'Enter your nest';
  const m=nearby();return m?(soldiers()?'Raid this nest':'You need soldiers to raid'):'Walk home';
}
function go(){
  if(view==='nest'){view='world';target=null}
  else if(view==='raid')leave();
  else if(atHome()){view='nest';setMode('look');center()}
  else if(nearby())raid(nearby());
  else target=[0,1];
}
