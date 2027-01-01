import * as T from './vendor/three.module.min.js';
import { noise, panel } from './film-materials.js';
import { earth, loadEarthMaps } from './earth.js';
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
        vec3 ink=vec3(.004,.006,.010)+vec3(.032,.045,.052)*near*(.38+.67*fog)+vec3(.24,.43,.40)*beam;
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  }));
  surround.position.z=-.16;root.add(surround);
  const frame=[];
  function rail(x1,y1,x2,y2,width,depth,z,material,parent=root) {
    const mesh=new T.Mesh(new T.BoxGeometry(Math.hypot(x2-x1,y2-y1),width,depth),material);
    mesh.position.set((x1+x2)/2,(y1+y2)/2,z);
    mesh.rotation.z=Math.atan2(y2-y1,x2-x1);
    parent.add(mesh);
    if(parent===root)frame.push(mesh);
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
    const materials=new Map();
    leaf.traverse(object=>{
      if(!object.material)return;
      const original=object.material;
      if(!materials.has(original))materials.set(original,original.clone());
      object.material=materials.get(original);
    });
    leaf.scale.x=side;root.add(leaf);
    return {leaf,side,materials};
  });
  const lamp=new T.DirectionalLight('#a3f9d6',3.1);
  lamp.position.set(-4,7,7);
  root.add(lamp,new T.AmbientLight('#90aeba',1.17));
  const anchors=outline.map(([x,y])=>v(x,y,.25));
  return {root,anchors,open(time){
    const progress=ease(timeline.gateOpen,6.03,time);
    surround.visible=time>=3.54;
    frame.forEach((rail,i)=>{
      const offset=(i%4)*.12+Math.floor(i/4)*.063;
      const growth=ease(timeline.gateBuild+offset,4.37+offset*.25,time);
      rail.visible=growth>.01;
      rail.scale.setScalar(growth);
    });
    doors.forEach(({leaf,side,materials})=>{
      const forming=ease(3.43,4.32,time);
      leaf.visible=forming>.01;
      for(const material of materials.values()){
        material.opacity=forming;
        material.transparent=forming<.998;
        material.depthWrite=forming>=.998;
      }
      leaf.position.x=side*(.028+progress*3.68);
      leaf.position.z=-progress*.12;
    });
    root.visible=true;
  }};
}

function distantStars(rand,compact) {
  const count=compact?760:1540;
  const points=[],intensity=[];
  for(let i=0;i<count;i++){
    points.push((rand()-.5)*103,(rand()-.5)*77,-9-rand()*114);
    intensity.push(.29+rand()*.68);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('intensity',new T.Float32BufferAttribute(intensity,1));
  return new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float intensity;varying float brightness;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=.85+intensity*.69;
        brightness=intensity;
      }`,
    fragmentShader:`
      varying float brightness;
      void main(){vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(.71,.76,.87,brightness*.65*exp(-dot(p,p)*15.));}
    `,
  }));
}

function crustPlates(world,scene,compact) {
  const shards=[];
  const material=world.body.material.clone();
  material.uniforms={...world.u,damage:{value:0},press:{value:0}};
  const fracture=new T.ShaderMaterial({
    vertexShader:`varying vec3 p,nrm;void main(){p=position;nrm=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p,nrm;${noise}
      void main(){
        float rock=fbm(p*17.);
        float light=.23+.77*max(0.,dot(normalize(nrm),normalize(vec3(-.31,.58,.67))));
        float melt=exp(-abs(fbm(p*8.)-.52)*24.)*.68;
        gl_FragColor=vec4(vec3(.14,.083,.05)*rock*light+vec3(.61,.20,.06)*melt,1.);
        #include <colorspace_fragment>
      }`,
    side:T.DoubleSide,
  });
  material.side=T.DoubleSide;
  const rows=compact?3:4, columns=6;
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const az=(col+.5)/columns,polar=(row+.5)/rows;
    const points=[],uvs=[],indices=[];
    const edges=11, layers=3;
    function vertex(a,b,r){
      const phi=a*tau,theta=b*Math.PI;
      points.push(-r*Math.cos(phi)*Math.sin(theta),r*Math.cos(theta),r*Math.sin(phi)*Math.sin(theta));
      uvs.push(a,1-b);
    }
    function edge(j){
      const phase=(j%edges)*tau/edges+row*.66+col*.31;
      const width=.64+.24*Math.sin((j%edges)*11.7+row*4.9+col*3.3);
      return [Math.cos(phase)*.52*width/columns,Math.sin(phase)*.50*width/rows];
    }
    vertex(az,polar,world.radius);
    for(let l=1;l<=layers;l++)for(let j=0;j<edges;j++){
      const [a,b]=edge(j);
      vertex(az+a*l/layers,polar+b*l/layers,world.radius);
      const t=1+(l-1)*edges+j,s=1+(l-1)*edges+(j+1)%edges;
      if(l===1)indices.push(0,s,t);
      else indices.push(t-edges,s,t,t-edges,s-edges,s);
    }
    const top=indices.length;
    const outer=1+(layers-1)*edges, bottom=1+layers*edges;
    for(let j=0;j<edges;j++){
      const [a,b]=edge(j);
      vertex(az+a*.87,polar+b*.87,world.radius-.22-.09*Math.sin(j*2.9+col)**2);
      const n=(j+1)%edges;
      indices.push(outer+j,outer+n,bottom+j,outer+n,bottom+n,bottom+j);
    }
    vertex(az,polar,world.radius-.37);
    for(let j=0;j<edges;j++)indices.push(bottom+j,bottom+(j+1)%edges,bottom+edges);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    geometry.addGroup(0,top,0);geometry.addGroup(top,indices.length-top,1);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const origin=geometry.boundingBox.getCenter(new T.Vector3());
    geometry.translate(-origin.x,-origin.y,-origin.z);
    const mesh=new T.Mesh(geometry,[material,fracture]);
    mesh.visible=false;
    scene.add(mesh);
    shards.push({mesh,origin,direction:origin.clone().normalize(),order:(row*11+col*23)%29/29});
  }
  const normal=new T.Vector3(),twist=new T.Quaternion(),spinAxis=v(.28,.65,.53).normalize();
  return (time,damage,dark)=>{
    for(const {mesh,origin,direction,order} of shards){
      normal.copy(direction).applyQuaternion(world.root.quaternion);
      const exposed=normal.dot(world.u.contact.value);
      const threshold=.18+(1.-exposed)*.22+order*.11;
      const breakaway=ease(threshold,threshold+.37,damage);
      mesh.visible=breakaway>.012&&dark<.94;
      if(!mesh.visible)continue;
      mesh.position.copy(origin).applyQuaternion(world.root.quaternion).add(world.root.position)
        .addScaledVector(normal,breakaway*(1.35+order*4.3)+Math.max(0,time-timeline.aftermath)*(.55+order));
      twist.setFromAxisAngle(spinAxis,breakaway*(.57+order)+Math.max(0,time-timeline.aftermath)*.65);
      mesh.quaternion.copy(world.root.quaternion).multiply(twist);
      mesh.scale.setScalar((.69+breakaway*.31)*(1.-dark*.62));
    }
  };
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
    shards.push({mesh,origin,direction,speed:1+rand()*2.7,phase:rand()*tau,release:.23+rand()*.97,
      shape:mesh.scale.clone()});
  }
  const parameters=[];
  const count=compact?3100:7700;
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
  const u={age:{value:0},decay:{value:0},scoreEnergy:{value:0}};
  const sparks=new T.Points(g,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 seed;uniform float age,decay,scoreEnergy;varying float light,heat;
      void main(){
        float life=max(0.,age-seed.z*.39);
        float wave=step(.53,seed.x);
        vec3 p=position*(.14+seed.y*.69+life*(.83+seed.x*4.9));
        p.x*=mix(.68,.27,wave); p.y*=1.13; p.z*=.94;
        float a=decay*1.24;
        p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;
        p*=1.-decay;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((20.+seed.y*75.)/max(1.,-eye.z),1.,8.);
        heat=clamp(1.-life*.23-seed.z*.4,0.,1.);
        light=smoothstep(0.,.19,life)*(1.-smoothstep(1.95,5.4,life))*(1.-decay)*(1.+.20*scoreEnergy);
      }`,
    fragmentShader:`
      varying float light,heat;void main(){
        vec2 p=gl_PointCoord-.5;float r=dot(p,p);if(r>.25)discard;
        vec3 color=mix(vec3(.65,.22,.105),vec3(1.33,1.08,.77),heat);
        gl_FragColor=vec4(color,exp(-r*23.)*light);
      }`,
  }));
  sparks.frustumCulled=false;
  group.add(sparks);
  const vapor=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tex;uniform float age;
      ${noise}
      void main(){
        vec2 p=(tex-.5)*2.;float r=length(p);
        float turbulence=fbm(vec3(p*7.,age*.24));
        float fine=fbm(vec3(p*19.+turbulence*.65,age*.12));
        float density=pow(max(0.,turbulence+.39*fine-.34),1.55);
        float roll=exp(-pow((r-(.49+.14*turbulence))*3.8,2.));
        float fade=smoothstep(0.,.31,age)*(1.-smoothstep(1.4,4.1,age))*(1.-smoothstep(.78,1.,r));
        vec3 color=mix(vec3(.52,.18,.071),vec3(1.,.76,.48),exp(-r*r*7.));
        gl_FragColor=vec4(color,fade*density*roll*.26);
      }`,
  }));
  vapor.rotation.set(-.38,.43,-.12);
  const farVapor=vapor.clone();
  farVapor.rotation.set(.44,-.59,.51);
  farVapor.position.z=-.63;
  group.add(vapor,farVapor);
  function update(age,collapse,energy){
    group.visible=age>=0&&collapse<.97;
    if(!group.visible)return;
    u.age.value=age;u.decay.value=collapse;u.scoreEnergy.value=energy;
    const a=collapse*1.46;
    const axis=v(0,0,1);
    for(const {mesh,origin,direction,speed,phase,shape,release} of shards){
      const flight=Math.max(0,age-release);
      mesh.visible=flight>.002;
      mesh.position.copy(origin).addScaledVector(direction,speed*flight*1.31).applyAxisAngle(axis,a).multiplyScalar(1.-collapse*.42);
      mesh.rotation.set(phase+flight*.83,phase*.7+flight*1.18,flight*.74+phase*.32);
      mesh.scale.copy(shape).multiplyScalar(ease(0,.24,flight)*(1.-ease(.02,.86,collapse)*.91));
    }
    rockAge.value=age;
    vapor.visible=farVapor.visible=age<4.1;
    vapor.scale.set(.51+age*4.6,.83+age*5.8,1);
    farVapor.scale.set(.49+age*3.9,.61+age*5.2,1);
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
    bloom:{value:blurA.texture},black:{value:0},exit:{value:0},aspect:{value:1},scoreEnergy:{value:0}};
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
    varying vec2 tex;uniform sampler2D image,prior,bloom;uniform float black,exit,aspect,blend,scoreEnergy;
    void main(){
      vec2 p=(tex-.5)*vec2(aspect,1.);
      vec3 scene=texture2D(image,tex).rgb;
      vec3 halo=texture2D(bloom,tex).rgb;
      vec4 gate=texture2D(prior,tex);
      vec3 col=(scene+halo*(.84+.15*scoreEnergy))*(1.-gate.a*blend)+gate.rgb*blend*(1.+.075*scoreEnergy);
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
    renderer.setRenderTarget(previous);renderer.setClearAlpha(0);renderer.clear();renderer.render(scene,camera);renderer.setClearAlpha(1);
  }
  function draw(scene,camera,backdrop,black,exposure,blend,energy){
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
    c.scoreEnergy.value=energy;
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
  const gate=makeGate(), entrance=new T.Scene(); entrance.add(gate.root);
  const gateway=gate.anchors.map(()=>new T.Vector2());
  const projection=new T.Vector3();
  const sky=new T.Scene();
  sky.background=new T.Color('#030407');
  const stars=distantStars(rand,compact);
  const scene=new T.Scene();scene.add(stars);
  const camera=new T.PerspectiveCamera(49,1,.055,170);
  const compositor=postProcess(renderer);
  const maps=await loadEarthMaps(renderer,compact);
  const gateCamera=new T.PerspectiveCamera(43,1,.05,95);
  const worlds=[
    earth(3.65,false,maps,compact),
    earth(3.78,true,maps,compact),
  ];
  const [blue,emerald]=worlds;
  scene.add(...worlds.map(w=>w.root));
  const plates=worlds.map(world=>crustPlates(world,scene,compact));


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

  const look=new T.Vector3();
  const offset=new T.Vector3(), orbit=new T.Spherical();
  const angle=new T.Vector2(),aim=new T.Vector2();
  let orbitEnabled=false, lastDraw=null;
  let w=1,h=1,frameDpr=1,quality=1,mobileAspect=false,pointer=null,lastX=0,lastY=0;
  const keyframes=[
    [5.8,-1.75,1.0,16.4,0,.0,-12.3,47],
    [10.4,-3.8,2.65,12.8,-1.9,.8,-11.9,48],
    [13.45,-5.65,3.75,2.4,-5.9,2.35,-10.8,46],
    [17,2.4,2.45,12.1,.65,.42,-13,47],
    [timeline.approach,.9,2.18,10.9,0,.10,-12,48],
    [timeline.interaction,.45,1.67,4.85,0,.0,-12,44],
    [timeline.contact,.25,1.46,2.82,0,.0,-12,44],
    [timeline.impact,.19,1.41,2.75,0,.0,-12,44],
    [timeline.aftermath,-1.37,2.13,11.8,0,.13,-12,47],
    [timeline.collapse,1.02,2.76,13.3,0,.16,-13,48],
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
    camera.aspect=gateCamera.aspect=w/h; gateCamera.updateProjectionMatrix();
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
    const shake=motion&&t>=timeline.impact?Math.exp(-(t-timeline.impact)*2.9)*.20:0;
    camera.position.set(at(1)*reach,at(2),at(3)+(mobileAspect?8.4:0));
    look.set(at(4)*reach,at(5),at(6));
    if (angle.x || angle.y) {
      orbit.setFromVector3(offset.subVectors(camera.position,look));
      orbit.theta+=angle.x;
      orbit.phi=clamp(orbit.phi+angle.y,.38,Math.PI-.38);
      camera.position.copy(look).add(offset.setFromSpherical(orbit));
    }
    camera.position.x+=shake*Math.sin(t*44.);
    camera.position.y+=shake*Math.cos(t*57.);
    camera.fov=at(7)+(mobileAspect?9:0);
    camera.up.set(0,1,0);
    camera.lookAt(look);
    if(motion)camera.rotateZ(Math.sin(t*.42)*.026+shake*.12);
    camera.updateProjectionMatrix();
  }

  function draw(t,motion=true,energy=0){
    orbitEnabled=t>=timeline.takeoff;
    const now=performance.now();
    const delta=lastDraw===null?0:Math.min(now-lastDraw,70);
    lastDraw=now;
    angle.lerp(aim,motion?1-Math.exp(-delta/64):1);
    if (Math.abs(angle.x)>=tau) {
      const turn=Math.trunc(angle.x/tau)*tau;
      angle.x-=turn;
      aim.x-=turn;
    }
    let gateBlend=0;
    if(t<timeline.takeoff){
      const glide=ease(mobileAspect?timeline.gateOpen+1.24:3.85,timeline.gateCross,t);
      const approach=glide*(.54+.46*glide);
      const horizontalSlope=Math.tan(T.MathUtils.degToRad(gateCamera.fov/2))*gateCamera.aspect;
      const wideGateDistance=mobileAspect?Math.max(20,2.1+3.8/(.88*horizontalSlope)):15.7;
      gate.open(t);
      gateCamera.position.set(lerp(mobileAspect?-.28:-1.02,0,approach),.16,
        lerp(wideGateDistance,2.12,approach));
      gateCamera.lookAt(0,0,-2);
      gateCamera.updateMatrixWorld();
      gate.root.updateMatrixWorld();
      gate.anchors.forEach((anchor,i)=>{
        projection.copy(anchor).applyMatrix4(gate.root.matrixWorld).project(gateCamera);
        gateway[i].set(projection.x,projection.y);
      });
      compositor.capture(entrance,gateCamera);
      gateBlend=1-ease(timeline.gateCross-.16,timeline.takeoff,t);
    }
    const collapse=ease(timeline.collapse,timeline.dark,t);
    const approach=.64*ease(timeline.approach,timeline.interaction,t)+.36*ease(timeline.interaction,timeline.contact,t);
    const compression=ease(timeline.contact,timeline.impact,t);
    const destruction=.075*compression+.925*ease(timeline.impact,timeline.aftermath+.31,t);
    const stress=ease(timeline.interaction-.18,timeline.contact+.2,t);
    const impactAge=.27*compression+2.32*ease(timeline.impact,timeline.aftermath,t)
      +Math.max(0,t-timeline.aftermath)*.55;
    cameraFor(t,motion);
    const reach=mobileAspect?.55:1;
    if(mobileAspect)axis.set(.65,-.72,.26).normalize();
    else axis.set(.87,-.47,.20).normalize();
    const recoil=ease(timeline.impact,timeline.aftermath,t)*.51-compression*.10;
    blue.root.position.set(-6.7*reach,2.5,-10.4).lerp(other.copy(collisionPoint).addScaledVector(axis,-blue.radius-recoil+.055),approach);
    emerald.root.position.set(7.9*reach,-2.1,-17.2).lerp(other.copy(collisionPoint).addScaledVector(axis,emerald.radius+recoil-.055),approach);
    for(const [i,w] of worlds.entries()){
      w.u.spin.value=t*(.06+i*.013);
      w.root.rotation.set(.15+i*.10,i<2?i*1.72+.25:0,(i-1)*.23);
    }
    blue.u.contact.value.copy(axis);emerald.u.contact.value.copy(axis).negate();
    emerald.u.spin.value+=.235;
    blue.u.damage.value=destruction;emerald.u.damage.value=destruction;
    blue.u.heat.value=emerald.u.heat.value=(stress*.44+ease(timeline.impact,timeline.impact+.73,t)*.56)*
      (1-ease(timeline.aftermath-.15,timeline.aftermath+1.1,t));
    blue.u.press.value=emerald.u.press.value=stress*(.68+compression*.32)*(1-ease(timeline.impact,timeline.aftermath,t))*(1+.055*energy);
    blue.root.visible=emerald.root.visible=destruction<.985;
    impact.group.quaternion.setFromUnitVectors(v(1,0,0),axis);
    impact.update(t<timeline.contact?-1:impactAge,collapse,energy);
    plates.forEach(update=>update(t,destruction,collapse));
    seam.quaternion.copy(camera.quaternion);
    flarePower.value=(.29*stress+.56*ease(timeline.impact,timeline.impact+.70,t))*
      (1-ease(timeline.impact+.71,timeline.aftermath+1.1,t));
    seam.visible=flarePower.value>.002;
    compositor.draw(scene,camera,sky,ease(timeline.aftermath+.74,timeline.dark,t),0,gateBlend,energy);
  }

  surface.addEventListener('pointerdown',event=>{
    if(!orbitEnabled||pointer!==null||event.button!==0)return;
    pointer=event.pointerId;lastX=event.clientX;lastY=event.clientY;
    surface.setPointerCapture(pointer);
  });
  surface.addEventListener('pointermove',event=>{
    if(pointer!==event.pointerId)return;
    aim.x-=(event.clientX-lastX)*tau/Math.min(w,880);
    aim.y=clamp(aim.y-(event.clientY-lastY)*.007,-.60,.60);
    lastX=event.clientX;lastY=event.clientY;
  });
  surface.addEventListener('lostpointercapture',event=>{
    if(pointer===event.pointerId)pointer=null;
  });
  size();
  return {draw,size,gateway,lowerQuality(){
    if(quality>.66){quality*=.83;size();}
  },reset(){
    if (pointer!==null&&surface.hasPointerCapture(pointer))surface.releasePointerCapture(pointer);
    pointer=null;
    orbitEnabled=false;
    lastDraw=null;
    angle.set(0,0);
    aim.set(0,0);
  }};
}
