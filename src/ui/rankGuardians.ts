const tau=Math.PI*2;
type Canvas=CanvasRenderingContext2D;
function eye(c:Canvas,x:number,y:number,r:number,t:number){
  c.save();
  c.translate(x,y);
  c.scale(r,r*Math.max(.05,1- Math.pow(Math.max(0,Math.cos(t*3)),42)));
  c.beginPath();
  c.moveTo(-1,0); c.quadraticCurveTo(0,-1.22,1,0); c.quadraticCurveTo(0,1.22,-1,0);
  c.fillStyle='#fff9d8';c.fill();c.lineWidth=.07;c.strokeStyle='#ad6026';c.stroke();
  for(const [i,color] of ['#743515','#ffae29','#512343','#fff'].entries()){
    c.beginPath();c.arc(i===3?-.1:0,i===3?-.12:0,[.49,.39,.23,.1][i],0,tau);c.fillStyle=color;c.fill();
  }
  c.restore();
}

function ophanim(c:Canvas,t:number){
  for(let i=0;i<3;i++){
    c.save();
    c.rotate(i*tau/3+t*.64);
    const r=81-i*5,ry=34+18*Math.cos(t*2+i);
    c.beginPath();c.ellipse(0,0,r,ry,0,0,tau);
    for(const [n,color] of ['#8e4228','#ffb136','#fff8ba'].entries()){
      c.strokeStyle=color;c.lineWidth=12-4*n;c.stroke();
    }
    for(let j=0;j<10;j++){
      const a=j*tau/10+t*(i%2?1:-1);
      eye(c,r*Math.cos(a),ry*Math.sin(a),6,t+j);
    }
    c.restore();
  }
  eye(c,0,0,30,t);
}

function seraph(c:Canvas,t:number){
  for(const side of [-1,1])for(let row=0;row<3;row++){
    c.save();
    c.scale(side,1);
    c.rotate(-1+row*.88+.16*Math.sin(t*4-row*.62));
    for(let i=0;i<12;i++){
      c.save();c.rotate(-.4+i*.084);
      const len=94-i*4+7*Math.sin(i*.28+t*4);
      const gradient=c.createLinearGradient(0,0,len,0);
      gradient.addColorStop(0,'#e5761c');gradient.addColorStop(.58,'#fff0b4');gradient.addColorStop(1,'white');
      c.fillStyle=gradient;c.strokeStyle='#d88930';c.lineWidth=1;
      c.beginPath();c.moveTo(3,0);c.bezierCurveTo(18,-16,len*.75,0,len,-13);
      c.quadraticCurveTo(len*.62,16,3,0);c.fill();c.stroke();c.restore();
    }
    eye(c,40,0,8,t+row);
    c.restore();
  }
  eye(c,0,0,22,t);
}

export function rankGuardians(c:CanvasRenderingContext2D,card:DOMRect,t:number,dpr:number){
  const scale=Math.max(.36,Math.min(1.26,card.left/227,innerHeight/340));
  const glide=1-Math.pow(1-Math.min(1,t/.82),3);
  for(const side of [-1,1]){
    c.save();c.scale(dpr,dpr);
    const edge=side<0?card.left:innerWidth-card.right;
    const x=-125*scale+glide*(125*scale+edge*.52);
    c.translate(side<0?x:innerWidth-x,innerHeight/2+Math.sin(t*3)*10-(1-glide)*90);
    c.scale(scale,scale);
    const halo=c.createRadialGradient(0,0,0,0,0,124);
    halo.addColorStop(0,'#fffac9');halo.addColorStop(.45,'#ffae3480');halo.addColorStop(1,'#ff992000');
    c.fillStyle=halo;c.fillRect(-124,-124,248,248);
    for(let i=0;i<36;i++){
      c.rotate(tau/36);
      c.fillStyle='#fff1a8';c.fillRect(0,75,1.5,13+11*Math.sin(i*7+t*3));
    }
    c.strokeStyle='#fff5ac';c.lineWidth=3;c.beginPath();c.ellipse(0,-103,38,7,0,0,tau);c.stroke();
    if(side<0)ophanim(c,t);else seraph(c,t);
    c.restore();
  }
}
