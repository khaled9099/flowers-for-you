import {randomGenerator, roseGeometry} from './botany.js?v=7';

const phrase='For you ';
const pink=['#aa4371','#cc628f','#f08eb6','#ffb9d2','#f9e5ef'];

export function drawRose(canvas, reduced) {
  const context=canvas.getContext('2d');
  if (!context) return ()=>{};
  const random=randomGenerator(27);
  const geometry=roseGeometry(.94,random,12);
  const patches=geometry.userData.patches.slice(0,-1);
  geometry.dispose();
  const tiers=patches.map((point,index)=>{
    const coil=index===patches.length-1;
    const edge=new Path2D();
    function trace(u,s,first=false) {
      const [x,y,z]=point(u,s);
      if(first)edge.moveTo(110+x*87,121-y*83-z*28);
      else edge.lineTo(110+x*87,121-y*83-z*28);
    }
    trace(0,-1,true);
    for(let i=1;i<=24;i++)trace(i/24,-1);
    for(let i=1;i<=64;i++)trace(1,i/32-1);
    for(let i=1;i<=24;i++)trace(1-i/24,1);
    for(let i=1;i<=64;i++)trace(0,1-i/32);
    edge.closePath();
    const letters=[];
    const rows=coil?6:11;
    for(let row=2;row<=rows;row++){
      const count=coil?80:Math.round(9+row*(index>=10?1.1:1.85));
      for(let col=0;col<count;col++){
        const u=row/rows, s=(col+.5)/count*2-1;
        const [x,y,z]=point(u,s);
        const [dx,dy,dz]=point(u,s+.005);
        const symbol=phrase[(col+row*2+index)%phrase.length];
        if(symbol===' ')continue;
        letters.push({
          x:110+x*87, y:121-y*83-z*28,
          angle:Math.atan2(-(dy-y)*83-(dz-z)*28,(dx-x)*87),
          symbol, shade:pink[Math.min(4,Math.floor(u*3+random()*1.5))],
          phase:random()*Math.PI*2, radius:36+random()*78,
          delay:random()*.46+(1-u)*.14,
        });
      }
    }
    return {edge,letters,coil};
  });
  let frame=0, origin;
  function render(now) {
    origin??=now;
    const elapsed=(now-origin)/1250;
    const settled=reduced.matches||elapsed>=1.5;
    context.setTransform(canvas.width/220,0,0,canvas.height/220,0,0);
    context.clearRect(0,0,220,220);
    const halo=context.createRadialGradient(110,101,12,110,101,104);
    halo.addColorStop(0,'#c546815c');
    halo.addColorStop(1,'#c5468100');
    context.globalAlpha=settled?1:Math.min(1,elapsed);
    context.fillStyle=halo;
    context.fillRect(0,0,220,220);
    context.textAlign='center';
    context.textBaseline='middle';
    for(const {edge,letters,coil} of tiers){
      // Dim the lettering beneath each petal as the layers settle.
      context.globalAlpha=settled?1:Math.max(0,Math.min(1,(elapsed-.85)*1.6));
      context.fillStyle='#210d19db';
      context.fill(edge);
      context.font=coil?'3.5px Georgia, serif':'4.7px Georgia, serif';
      for(const letter of letters){
        const progress=settled?1:Math.max(0,Math.min(1,elapsed-letter.delay));
        const travel=(1-progress)**3;
        const spin=letter.phase+progress*2.3;
        const x=letter.x+(110+Math.cos(spin)*letter.radius-letter.x)*travel;
        const y=letter.y+(104+Math.sin(spin)*letter.radius-letter.y)*travel;
        context.globalAlpha=1-travel*.78;
        context.fillStyle=travel>.25?'#e9d9e7':letter.shade;
        if(progress<.46){
          context.fillRect(x,y,1.15,1.15);
        }else{
          context.save();
          context.translate(x,y);
          context.rotate(letter.angle);
          context.fillText(letter.symbol,0,0);
          context.restore();
        }
      }
    }
    context.globalAlpha=1;
    if(!settled)frame=requestAnimationFrame(render);
  }
  frame=requestAnimationFrame(render);
  return ()=>cancelAnimationFrame(frame);
}
