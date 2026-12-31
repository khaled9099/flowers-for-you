import * as T from './vendor/three.module.min.js';
import { accretion, nebula, noise, panel, planet, rings } from './film-materials.js';
import { earth, loadEarthMaps } from './earth.js';
import { newUniverse } from './rebirth.js';
import { timeline } from './film-timeline.js';

const tau=Math.PI*2;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const {clamp,lerp,smoothstep}=T.MathUtils;
export const ease=(a,b,t)=>smoothstep(t,a,b);

function random(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

function makeGate() {
  const root=new T.Group();
  root.position.z=1.6;
  const outline=[[-3.42,-4.30],[-3.42,2.97],[-2.04,4.38],[2.04,4.38],[3.42,2.97],[3.42,-4.30],[-3.42,-4.30]];
  const steel=new T.MeshStandardMaterial({color:'#263d3b',metalness:.67,roughness:.31});
  const trim=new T.MeshStandardMaterial({color:'#7aaa9b',metalness:.55,roughness:.29});
  const enamel=new T.MeshStandardMaterial({color:'#0a201d',metalness:.45,roughness:.39});
  const strip=new T.MeshBasicMaterial({color:'#7be7b4'});
  const wall=new T.Shape([[-14,-11],[14,-11],[14,12],[-14,12]].map(([x,y])=>new T.Vector2(x,y)));
  wall.holes.push(new T.Path(outline.slice(0,-1).map(([x,y])=>new T.Vector2(x*.95,y*.95))));
  const surround=new T.Mesh(new T.ShapeGeometry(wall),new T.ShaderMaterial({
    vertexShader:`varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 at;
      ${noise}
      void main(){
        float fog=fbm(vec3(at*.35,4.));
        float near=exp(-max(0.,abs(at.x)-3.)*.39)*exp(-max(0.,abs(at.y)-4.)*.65);
        float beam=exp(-abs(abs(at.x)-4.6)*6.)*.05+exp(-abs(abs(at.x)-5.31)*11.)*.027;
        vec3 ink=vec3(.003,.013,.018)+vec3(.018,.12,.100)*near*(.38+.67*fog)+vec3(.24,.58,.47)*beam;
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  }));
  surround.position.z=-.16;root.add(surround);
  function rail(x1,y1,x2,y2,width,depth,z,material,parent=root) {
    const mesh=new T.Mesh(new T.BoxGeometry(Math.hypot(x2-x1,y2-y1),width,depth),material);
    mesh.position.set((x1+x2)/2,(y1+y2)/2,z);
    mesh.rotation.z=Math.atan2(y2-y1,x2-x1);
    parent.add(mesh);
  }
  outline.slice(1).forEach(([x,y],i)=>{
    const [a,b]=outline[i];
    rail(a,b,x,y,.64,.45,0,steel);
    rail(a*.965,b*.965,x*.965,y*.965,.11,.13,.27,trim);
    rail(a*.955,b*.955,x*.955,y*.955,.028,.025,.34,strip);
    rail(a*1.075,b*1.075,x*1.075,y*1.075,.12,.07,.26,trim);
  });
  const doors=[-1,1].map(side=>{
    const leaf=new T.Group();
    const points=[[0,-4.06],[3.10,-4.06],[3.10,2.83],[1.88,4.06],[0,4.06]];
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    leaf.add(new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.19,bevelEnabled:true,bevelSize:.035,bevelThickness:.023,bevelSegments:1}),enamel));
    rail(.10,-4.02,.10,4.02,.04,.022,.24,strip,leaf);
    for(let i=0;i<3;i++){
      const x=.33+i*.32;
      rail(x,-3.38,x,1.68,.112,.12,.25,steel,leaf);
      rail(x,1.68,x+.65,2.33,.112,.12,.25,steel,leaf);
      rail(x+.65,2.33,x+.65,3.37,.112,.12,.25,steel,leaf);
    }
    rail(.27,-.05,2.72,-.05,.43,.18,.27,trim,leaf);
    rail(.29,-.07,2.72,-.07,.043,.032,.37,strip,leaf);
    leaf.scale.x=side;root.add(leaf);
    return {leaf,side};
  });
  const lamp=new T.DirectionalLight('#a3f9d6',3.1);
  lamp.position.set(-4,7,7);
  root.add(lamp,new T.AmbientLight('#90aeba',1.17));
  return {root,open(time){
    const progress=ease(3.10,5.22,time);
    doors.forEach(({leaf,side})=>{
      leaf.position.x=side*(.028+progress*3.68);
      leaf.position.z=-progress*.12;
    });
    root.visible=time<5.61;
  }};
}

function makeTunnel(rand,compact) {
  class Passage extends T.Curve {
    getPoint(t,target=new T.Vector3()){
      return target.set(4.5*Math.sin(t*7.4)*t,2.8*Math.sin(t*10.4)*t,-132*t);
    }
  }
  const path=new Passage();
  const scene=new T.Scene();
  scene.background=new T.Color('#051313');
  const gate=makeGate();
  scene.add(gate.root);
  const uniforms={time:{value:0},travel:{value:0}};
  const mat=new T.ShaderMaterial({
    uniforms,side:T.BackSide,
    vertexShader:`varying vec2 tex;varying float depth;
      void main(){tex=uv;vec4 view=modelViewMatrix*vec4(position,1.);depth=-view.z;gl_Position=projectionMatrix*view;}`,
    fragmentShader:`
      varying vec2 tex;varying float depth;uniform float time,travel;
      ${noise}
      void main(){
        float angle=tex.y*6.283185;
        float d=tex.x;
        float bend=angle+d*14.+sin(d*23.+time*.87)*.72;
        vec2 circle=vec2(sin(bend),cos(bend));
        float gas=fbm(vec3(circle*5.7,d*38.-time*2.3));
        float ribbon=pow(.5+.5*cos(bend*8.+d*13.+gas*3.7),16.);
        float threads=pow(.5+.5*sin(bend*17.+gas*4.1),19.);
        float ripples=pow(.5+.5*cos(d*554.-time*12.+.44*sin(angle*6.)),14.);
        float shear=sin(bend*3.+1.8*sin(d*22.-time*1.4))*.15;
        float detail=gas*gas*.8+ribbon*.66+threads*.24+ripples*.18+shear*gas;
        float falloff=exp(-depth*.019);
        vec3 color=mix(vec3(.020,.073,.325),vec3(.036,.66,.415),smoothstep(.17,.80,gas+.17*sin(angle*2.)));
        color=mix(color,vec3(.48,.15,.62),smoothstep(.52,.87,gas+.12*cos(angle+d*13.))*.8);
        float bright=ribbon*ripples*.43;
        vec3 light=color*detail*(.42+.6*falloff)+bright*vec3(.49,.92,.87);
        light+=vec3(.005,.018,.038)+vec3(.08,.18,.28)*(1.-falloff)*travel*.38;
        light*=smoothstep(0.,.045,d);
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`,
  });
  scene.add(new T.Mesh(new T.TubeGeometry(path,compact?112:178,5.15,compact?42:70,false),mat));
  const count=compact?1900:4300, params=[];
  for(let i=0;i<count;i++)params.push(rand(),rand()*tau,1.2+rand()*3.78);
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3),3));
  points.setAttribute('flight',new T.Float32BufferAttribute(params,3));
  const particles=new T.Points(points,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 flight;uniform float time;varying float shade;
      void main(){
        float t=fract(flight.x-time*(.052+.024*fract(flight.y)));
        float a=flight.y+t*7.+time*.17;
        vec3 p=vec3(4.5*sin(t*7.4)*t+cos(a)*flight.z,2.8*sin(t*10.4)*t+sin(a)*flight.z,-132.*t);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(36./max(1.,-view.z),1.,6.);
        shade=smoothstep(0.,.032,t)*(1.-smoothstep(.94,1.,t));
      }`,
    fragmentShader:`varying float shade;void main(){
      vec2 p=gl_PointCoord-.5;float a=exp(-dot(p,p)*22.)*shade;
      gl_FragColor=vec4(.38,1.,.84,a*.89);
    }`,
  }));
  particles.frustumCulled=false;
  scene.add(particles);
  return {scene,path,uniforms,gate};
}

function galaxyField(rand,compact) {
  const points=[],inks=[],seeds=[];
  const centers=[
    [-10.9,5.9,-22.5,8.1,.33,.27,0x54d1b1,0xc0f5ce],
    [10.6,6.7,-27.4,8.3,.55,-.35,0x8195f7,0xffc7a6],
    [-7.6,-8.6,-24.0,7.9,.43,.52,0xbc74df,0xf5d4f3],
    [2.9,6.9,-34.9,5.3,.33,-.22,0x6db2dc,0xc8ffed],
    [10.5,-7.1,-34.4,5.5,.87,.18,0x478fc1,0x9ff2dc],
  ];
  const position=new T.Vector3(),orientation=new T.Euler(),ink=new T.Color(),rim=new T.Color(),coreColor=new T.Color();
  const write=(x,y,z,brightness,s,haze=0)=>{points.push(x,y,z);inks.push(ink.r*brightness,ink.g*brightness,ink.b*brightness);seeds.push(rand(),s,rand(),haze);};
  centers.forEach(([x,y,z,extent,tilt,azimuth,c1,c2],g)=>{
    orientation.set(tilt,.10+g*.17,azimuth);
    rim.set(c1);coreColor.set(c2);
    const arms=g%2?2:3;
    for(let i=0;i<(compact?4400:8600);i++){
      const r=Math.pow(rand(),1.09)*extent;
      const heart=Math.exp(-r*1.32);
      const cloud=rand()<.082;
      const swirl=.61*r+(i%arms)*tau/arms+(rand()+rand()-1)*(.29+.87*heart+r*.095);
      const dust=rand()<.12?1.9:1;
      position.set(Math.cos(swirl)*r,Math.sin(swirl)*r,(rand()-.5)*(.12+heart*.63)*dust).applyEuler(orientation);
      ink.copy(rim).lerp(coreColor,.13+heart*.83);
      const fall=1.-ease(extent*.63,extent,r)*.61;
      write(x*(compact?.74:1)+position.x,y+position.y,z+position.z,
        (.39+rand()*.45+heart*.86)*fall,cloud?3.9+rand()*4.:.35+rand()*.72+heart*.48,cloud?1:0);
    }
  });
  ink.set('#b8ceed');
  for(let i=0;i<(compact?1400:3100);i++){
    write((rand()-.5)*96,(rand()-.5)*73,-rand()*92+4,.11+rand()*.64,rand()>.992?2.25:.31+rand()*.77);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('ink',new T.Float32BufferAttribute(inks,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));
  const u={time:{value:0},pull:{value:0},hole:{value:v(0,0,-15)},density:{value:1}};
  const m=new T.ShaderMaterial({
    uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec3 ink;attribute vec4 seed;uniform float time,pull,density;uniform vec3 hole;
      varying vec3 color;varying float alpha,spike,haze;
      void main(){
        vec3 rel=position-hole;
        float stagger=seed.z*.19;
        float draw=smoothstep(stagger,.995,pull);
        float a=draw*draw*(5.7+seed.x*2.6);
        float c=cos(a),s=sin(a);
        rel.xy=mat2(c,-s,s,c)*rel.xy;
        rel.xz*=1.-draw*.997;
        rel.y*=1.-pow(draw,.76)*.997;
        vec4 view=modelViewMatrix*vec4(rel+hole,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(density*(47.+draw*23.)*seed.y/max(.05,-view.z),.85,mix(11.,29.,seed.w));
        color=mix(ink,vec3(.32,.84,1.),draw*.69)*(.89+.19*sin(time*1.45+seed.x*25.));
        alpha=1.-smoothstep(.89,1.,pull);
        spike=step(1.75,seed.y)*(1.-seed.w);haze=seed.w;
      }`,
    fragmentShader:`
      varying vec3 color;varying float alpha,spike,haze;
      void main(){
        vec2 p=gl_PointCoord-.5;float r=dot(p,p);
        float bloom=exp(-r*23.)*.59+exp(-r*63.)*.51;
        float star=exp(-abs(p.x)*56.-abs(p.y)*5.)+exp(-abs(p.y)*56.-abs(p.x)*5.);
        if(r>.25)discard;
        gl_FragColor=vec4(color,mix(bloom+star*spike*.55,exp(-r*17.)*.068,haze)*alpha);
        #include <colorspace_fragment>
      }`,
  });
  const cloud=new T.Points(geometry,m);
  cloud.frustumCulled=false;
  return {cloud,u};
}

function impactField(rand,compact) {
  const shards=[];
  const group=new T.Group();
  const prototypes=Array.from({length:5},(_,i)=>{
    const g=new T.IcosahedronGeometry(1,2),p=g.getAttribute('position');
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const f=.83+.22*Math.sin(x*9.1+y*8.3+z*5.1+i);
      p.setXYZ(j,x*f,y*f,z*f);
    }
    g.computeVertexNormals();return g;
  });
  const rockAge={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{rockAge},
    vertexShader:`varying vec3 p,nrm;void main(){p=position;nrm=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float rockAge;varying vec3 p,nrm;
      ${noise}
      void main(){
        float strata=fbm(p*4.),grain=fbm(p*19.);
        float fissure=exp(-abs(strata-.48)*(24.+rockAge*2.7))*(.33+grain*.76);
        float daylight=.17+.83*max(0.,dot(normalize(nrm),normalize(vec3(-.5,.66,.59))));
        vec3 rock=mix(vec3(.018,.013,.021),vec3(.26,.16,.14),grain)*daylight;
        rock+=vec3(1.3,.36,.065)*fissure*exp(-rockAge*.44)*.95;
        gl_FragColor=vec4(rock,1.);
        #include <colorspace_fragment>
      }`,
  });
  for(let i=0;i<(compact?43:86);i++){
    const side=i%2?1:-1;
    const az=rand()*tau,polar=.15+rand()*Math.PI*.78;
    const direction=v(Math.cos(polar)*side,Math.cos(az)*Math.sin(polar),Math.sin(az)*Math.sin(polar));
    const origin=v(side*.71,0,0).addScaledVector(direction,rand()*1.85);
    const mesh=new T.Mesh(prototypes[i%5],material);
    const size=.11+Math.pow(rand(),2.4)*.69;
    mesh.scale.set(size*(.71+rand()),size,size*(.59+rand()));
    group.add(mesh);
    shards.push({mesh,origin,direction,speed:1+rand()*2.7,phase:rand()*tau,
      shape:mesh.scale.clone()});
  }
  const parameters=[];
  const count=compact?1300:3800;
  for(let i=0;i<count;i++){
    const a=rand()*tau,h=rand()*2-1,k=Math.sqrt(1-h*h);
    parameters.push(k*Math.cos(a),h,k*Math.sin(a),rand(),rand(),rand());
  }
  const g=new T.BufferGeometry();
  const spread=[],seeds=[];
  for(let i=0;i<parameters.length;i+=6){
    spread.push(...parameters.slice(i,i+3));seeds.push(...parameters.slice(i+3,i+6));
  }
  g.setAttribute('position',new T.Float32BufferAttribute(spread,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const u={age:{value:0},decay:{value:0}};
  const sparks=new T.Points(g,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 seed;uniform float age,decay;varying float light,heat;
      void main(){
        float life=max(0.,age-seed.z*.39);
        vec3 p=position*(.22+seed.y*.72+life*(.98+seed.x*4.4));
        p.z*=.81; p.y-=life*life*.15;
        float a=decay*4.;
        p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;
        p*=1.-decay;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((20.+seed.y*75.)/max(1.,-eye.z),1.,8.);
        heat=clamp(1.-life*.23-seed.z*.4,0.,1.);
        light=smoothstep(0.,.2,life)*(1.-smoothstep(2.5,6.1,life))*(1.-decay);
      }`,
    fragmentShader:`
      varying float light,heat;void main(){
        vec2 p=gl_PointCoord-.5;float r=dot(p,p);if(r>.25)discard;
        vec3 color=mix(vec3(.96,.11,.021),vec3(1.5,1.04,.52),heat);
        gl_FragColor=vec4(color,exp(-r*23.)*light);
      }`,
  }));
  sparks.frustumCulled=false;
  group.add(sparks);
  const shock=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tex;uniform float age;
      ${noise}
      void main(){
        vec2 p=(tex-.5)*2.;float a=atan(p.y,p.x),r=length(p);
        float edge=.73+.004*sin(a*11.+age*2.);
        float pulse=exp(-abs(r-edge)*84.)+exp(-abs(r-edge+.072)*34.)*.47;
        float light=pulse*(.31+.69*n(vec3(cos(a)*17.,sin(a)*17.,age)))*(1.-smoothstep(1.75,3.4,age));
        gl_FragColor=vec4(1.,.53,.20,light*.72);
      }`,
  }));
  shock.rotation.set(-.36,.48,-.14);group.add(shock);
  function update(age,collapse){
    group.visible=age>=0&&collapse<.97;
    if(!group.visible)return;
    u.age.value=age;u.decay.value=collapse;
    const a=collapse*4.1;
    const axis=v(0,0,1);
    for(const {mesh,origin,direction,speed,phase,shape} of shards){
      mesh.position.copy(origin).addScaledVector(direction,speed*age).applyAxisAngle(axis,a).multiplyScalar(1.-collapse);
      mesh.rotation.set(phase+age*.83,phase*.7+age*1.18,age*.74+phase*.32);
      mesh.scale.copy(shape).multiplyScalar(1.-ease(.02,.86,collapse)*.91);
    }
    rockAge.value=age;
    shock.visible=age<3.5;
    shock.scale.setScalar(.39+age*4.2);
  }
  return {group,update};
}

function postProcess(renderer) {
  const screen=new T.Camera();
  const pass=new T.Scene();
  const full=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
  const previous=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
  const blurA=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const blurB=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const b={image:{value:full.texture},stepUV:{value:new T.Vector2()},threshold:{value:1}};
  const c={image:{value:full.texture},prior:{value:previous.texture},blend:{value:0},
    bloom:{value:blurA.texture},black:{value:0},exit:{value:0},aspect:{value:1}};
  const blur=panel(`
    varying vec2 tex;uniform sampler2D image;uniform vec2 stepUV;uniform int threshold;
    vec3 extract(vec2 p){
      vec3 v=texture2D(image,p).rgb;
      return threshold==1?v*smoothstep(.32,.80,max(v.r,max(v.g,v.b))):v;
    }
    void main(){
      vec3 v=extract(tex)*.227;
      v+=(extract(tex+stepUV*1.3846)+extract(tex-stepUV*1.3846))*.316;
      v+=(extract(tex+stepUV*3.2308)+extract(tex-stepUV*3.2308))*.070;
      gl_FragColor=vec4(v,1.);
    }`,b);
  const final=panel(`
    varying vec2 tex;uniform sampler2D image,prior,bloom;uniform float black,exit,aspect,blend;
    void main(){
      vec2 p=(tex-.5)*vec2(aspect,1.);
      vec3 scene=texture2D(image,tex).rgb;
      vec3 halo=texture2D(bloom,tex).rgb;
      vec3 col=mix(scene+halo*.84,texture2D(prior,tex).rgb,blend);
      col*=1.-smoothstep(.34,1.02,length(p))*.34;
      col=mix(col,vec3(.14,.37,.37),exit*.88);
      gl_FragColor=vec4(col*(1.-black),1.);
      #include <colorspace_fragment>
    }`,c);
  pass.add(blur,final);
  let rx=1,ry=1;
  function resize(w,h,compact){
    full.setSize(w,h);
    previous.setSize(w,h);
    rx=Math.max(1,Math.round(w/(compact?5:4)));ry=Math.max(1,Math.round(h/(compact?5:4)));
    blurA.setSize(rx,ry);blurB.setSize(rx,ry);c.aspect.value=w/h;
  }
  function capture(scene,camera){
    renderer.setRenderTarget(previous);renderer.clear();renderer.render(scene,camera);
  }
  function draw(scene,camera,backdrop,black,exposure,blend=0){
    renderer.setRenderTarget(full);
    renderer.clear();
    if(backdrop){renderer.render(backdrop,screen);renderer.clearDepth();}
    renderer.render(scene,camera);
    blur.visible=true;final.visible=false;
    b.threshold.value=1;b.image.value=full.texture;b.stepUV.value.set(.84/rx,0);
    renderer.setRenderTarget(blurA);renderer.render(pass,screen);
    b.threshold.value=0;b.image.value=blurA.texture;b.stepUV.value.set(0,.84/ry);
    renderer.setRenderTarget(blurB);renderer.render(pass,screen);
    blur.visible=false;final.visible=true;
    c.bloom.value=blurB.texture;c.black.value=black;c.exit.value=exposure;c.blend.value=blend;
    renderer.setRenderTarget(null);renderer.render(pass,screen);
  }
  return {resize,draw,capture};
}

export async function createFilm(host,compact) {
  const surface=document.createElement('canvas');
  const settings={antialias:false,alpha:false,powerPreference:compact?'low-power':'high-performance'};
  const context=surface.getContext('webgl2',settings)||surface.getContext('webgl',settings);
  if(!context)throw new Error('WebGL is unavailable');
  const renderer=new T.WebGLRenderer({canvas:surface,context,...settings});
  renderer.autoClear=false;renderer.setClearColor(0x000000);
  host.replaceChildren(surface);
  const rand=random(392216);
  const passage=makeTunnel(rand,compact);
  const sky=nebula();
  const stars=galaxyField(rand,compact);
  const scene=new T.Scene();scene.add(stars.cloud);
  const camera=new T.PerspectiveCamera(49,1,.055,170);
  const compositor=postProcess(renderer);
  const maps=await loadEarthMaps(renderer,compact);
  const born=newUniverse(random(87521),compact);
  const worlds=[
    earth(3.65,false,maps,compact),
    earth(3.78,true,maps,compact),
    planet(3.16,1,['#412840','#98607d','#ebbc90','#dcb789'],compact),
    planet(2.20,1,['#18262d','#4f739e','#c3aec9','#86bec8'],compact),
    planet(1.19,2,['#181a2d','#777383','#b1a4af','#a7a6d3'],compact),
  ];
  const [blue,emerald,saturn,violet,moon]=worlds;
  saturn.root.add(rings(saturn.radius));
  scene.add(...worlds.map(w=>w.root));
  const blackHole=accretion();
  const center=v(0,.08,-15.0);
  blackHole.group.position.copy(center);scene.add(blackHole.group);
  const impact=impactField(rand,compact);
  const collisionPoint=v(.05,-.04,-12);
  const axis=v(.87,-.47,.20).normalize(), other=v(0,0,0);
  impact.group.position.copy(collisionPoint);
  scene.add(impact.group);
  const flarePower={value:0};
  const seam=new T.Mesh(new T.PlaneGeometry(14,14),new T.ShaderMaterial({
    uniforms:{power:flarePower},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tex;uniform float power;void main(){
      vec2 p=(tex-.5)*2.;float r=length(p);
      float core=exp(-r*r*334.)*.95+exp(-r*r*31.)*.23;
      float scatter=exp(-abs(p.y)*52.-abs(p.x)*4.)*.095;
      gl_FragColor=vec4(1.25,.76,.42,(core+scatter)*power);
    }`,
  }));
  seam.position.copy(collisionPoint).add(v(0,0,1.05));seam.renderOrder=3;scene.add(seam);

  const screenCenter=new T.Vector3(),look=new T.Vector3(),pan=new T.Vector2(),aim=new T.Vector2();
  const nextTube=v(0,0,0),zAxis=v(0,0,1);
  let w=1,h=1,frameDpr=1,quality=1,mobileAspect=false,pointer=null,lastX=0,lastY=0;
  const keyframes=[
    [9,-6,1.0,17.4,-1,.0,-9,49],
    [11,-5.5,2.35,13.3,-1,.0,-9,48],
    [14,-1.65,1.65,9.3,2.1,-.31,-14,49],
    [17,3.7,2.8,12.6,2.7,1.05,-13,47],
    [timeline.approach,.9,2.18,10.9,0,.10,-12,48],
    [timeline.contact,.35,1.52,4.65,0,.0,-12,44],
    [25,-1.45,1.81,6.2,0,.0,-12,48],
    [26,-1.4,.49,15.6,0,.15,-15,48],
    [29,1.1,2.6,11.7,0,.18,-15,50],
    [34,.1,.9,4.1,0,.11,-15,50],
  ];
  function size(){
    const bounds=host.getBoundingClientRect();
    w=bounds.width;h=bounds.height;
    if(!w||!h){w=h=1;}
    mobileAspect=w/h<.8;
    frameDpr=Math.min(devicePixelRatio||1,compact?1.35:1.55,Math.sqrt(1620000/(w*h)))*quality;
    renderer.setPixelRatio(frameDpr);
    renderer.setSize(w,h,false);
    compositor.resize(renderer.domElement.width,renderer.domElement.height,compact);
    stars.u.density.value=frameDpr;
    sky.u.aspect.value=camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }

  function cameraFor(t,motion){
    let a=keyframes[0],b=a;
    for(let i=1;i<keyframes.length;i++){
      b=keyframes[i];
      if(t<=b[0])break;
      a=b;
    }
    const f=a===b?1:ease(a[0],b[0],t);
    const at=i=>lerp(a[i],b[i],f);
    const reach=mobileAspect?.64:1;
    const shake=motion&&t>=timeline.contact?Math.exp(-(t-timeline.contact)*2.8)*.22:0;
    camera.position.set(at(1)*reach+pan.x*.77+shake*Math.sin(t*44.),
      at(2)+pan.y*.58+shake*Math.cos(t*57.),at(3)+(mobileAspect?8.4:0));
    look.set(at(4)*reach+pan.x*.72,at(5)+pan.y*.44,at(6));
    camera.fov=at(7)+(mobileAspect?9:0);
    camera.up.set(0,1,0);
    camera.lookAt(look);
    if(motion)camera.rotateZ(Math.sin(t*.42)*.026+shake*.12);
    camera.updateProjectionMatrix();
  }

  function draw(t,motion=true){
    pan.lerp(aim,motion?.075:.18);
    if(t>=timeline.dark){
      const age=Math.max(0,t-timeline.rebirth);
      camera.position.set(pan.x*.4+(motion?Math.sin(age*.12)*.64:0),motion?Math.sin(age*.17)*.38:0,mobileAspect?22:18);
      camera.lookAt(0,0,0);
      camera.fov=mobileAspect?56:49;
      camera.updateProjectionMatrix();
      born.update(age,camera.aspect,motion);
      compositor.draw(born.scene,camera,born.background,t<timeline.rebirth?1:0,0);
      return;
    }
    let tunnelBlend=0;
    if(t<9.29){
      const traversal=clamp((t-5)/4,0,.994);
      const travel=Math.pow(traversal,1.18)*.965;
      passage.uniforms.time.value=t;
      passage.uniforms.travel.value=travel;
      passage.gate.open(t);
      if(t<5){
        camera.position.set(lerp(mobileAspect?-.51:-.93,0,ease(3.45,5,t)),.12,
          lerp(mobileAspect?19:13.6,2.7,ease(3.68,5,t)));
        look.set(0,0,-16);
        camera.up.set(0,1,0);
        camera.lookAt(look);
      }else{
        passage.path.getPoint(travel,camera.position);
        passage.path.getPoint(Math.min(1,travel+.083),nextTube);
        const entry=1-ease(0,.24,traversal);
        camera.position.z+=2.7*entry;
        camera.position.y+=.12*entry;
        camera.position.x+=pan.x*.32;
        camera.position.y+=pan.y*.24;
        camera.up.set(0,1,0);
        camera.lookAt(nextTube);
      }
      camera.fov=(mobileAspect?66:57)+15*traversal;
      if(motion)camera.rotateZ(traversal*.53);
      camera.updateProjectionMatrix();
      if(t<8.68){compositor.draw(passage.scene,camera,null,0,0);return;}
      compositor.capture(passage.scene,camera);
      tunnelBlend=1-ease(8.68,9.29,t);
    }
    const collapse=ease(timeline.collapse,timeline.dark,t);
    const approach=ease(timeline.approach,timeline.contact,t);
    const destruction=ease(timeline.contact+.19,26.9,t);
    cameraFor(t,motion);
    const reach=mobileAspect?.74:1;
    if(mobileAspect)axis.set(.65,-.72,.26).normalize();
    else axis.set(.87,-.47,.20).normalize();
    const recoil=ease(timeline.contact,25.3,t)*.3;
    blue.root.position.set(-6.7*reach,2.5,-10.4).lerp(other.copy(collisionPoint).addScaledVector(axis,-blue.radius-recoil+.055),approach);
    emerald.root.position.set(7.9*reach,-2.1,-17.2).lerp(other.copy(collisionPoint).addScaledVector(axis,emerald.radius+recoil-.055),approach);
    const recede=ease(17.45,21.3,t)*(1-ease(26,28.7,t));
    saturn.root.position.set(lerp(5.2*reach,14.0,recede),lerp(.10,7.4,recede),lerp(-20.3,-32,recede));
    violet.root.position.set(lerp(8.8*reach,16.4,recede),lerp(4.1,7.2,recede),-23.2);
    moon.root.position.set(lerp(-4.8*reach,-12.3,recede),lerp(-3.8,-6.3,recede),-17.4);
    for(const [i,w] of worlds.entries()){
      w.u.spin.value=t*(.06+i*.013);
      w.root.rotation.set(.15+i*.10,i<2?i*1.72+.25:0,(i-1)*.23);
      if(collapse>0){
        w.root.position.sub(center).applyAxisAngle(zAxis,collapse*(2.7+i*.66))
          .multiplyScalar(1.-collapse).add(center);
        w.root.scale.setScalar(1.-collapse*.97);
      }else w.root.scale.setScalar(1);
    }
    blue.u.contact.value.copy(axis);emerald.u.contact.value.copy(axis).negate();
    emerald.u.spin.value+=.235;
    blue.u.damage.value=destruction;emerald.u.damage.value=destruction;
    blue.u.heat.value=emerald.u.heat.value=ease(20.5,timeline.contact+.38,t)*(1-ease(25,27,t));
    blue.root.visible=emerald.root.visible=destruction<.985;
    impact.group.quaternion.setFromUnitVectors(v(1,0,0),axis);
    impact.update(t-timeline.contact,collapse);
    seam.quaternion.copy(camera.quaternion);
    flarePower.value=ease(21.75,23.06,t)*(1-ease(23.14,25.38,t))*.80;
    seam.visible=flarePower.value>.002;
    blackHole.group.visible=collapse>.002;
    blackHole.group.scale.setScalar(lerp(.15,2.13,ease(26,31.2,t)));
    blackHole.group.rotation.y=pan.x*.31+collapse*.31;
    blackHole.u.clock.value=t;
    blackHole.u.intensity.value=ease(26,27.2,t)*(1.-ease(32.2,34,t));
    stars.u.time.value=t;stars.u.pull.value=collapse;
    stars.cloud.rotation.z=0;
    screenCenter.copy(center).project(camera);
    sky.u.hole.value.set(screenCenter.x*.5*camera.aspect,screenCenter.y*.5);
    sky.u.gravity.value=collapse;sky.u.time.value=t;
    sky.u.view.value.set(camera.position.x*.16,camera.position.y*.13);
    compositor.draw(scene,camera,sky.scene,ease(32.21,34,t),0,tunnelBlend);
  }

  surface.addEventListener('pointerdown',event=>{
    if(pointer!==null||event.button!==0)return;
    pointer=event.pointerId;lastX=event.clientX;lastY=event.clientY;
    surface.setPointerCapture(pointer);
  });
  surface.addEventListener('pointermove',event=>{
    if(pointer!==event.pointerId)return;
    aim.set(clamp(aim.x+(event.clientX-lastX)*.011,-1.14,1.14),
      clamp(aim.y-(event.clientY-lastY)*.010,-.87,.87));
    lastX=event.clientX;lastY=event.clientY;
  });
  surface.addEventListener('lostpointercapture',()=>{pointer=null;});
  size();
  return {draw,size,lowerQuality(){
    if(quality>.66){quality*=.83;size();}
  },reset(){pan.set(0,0);aim.set(0,0);}};
}
