import * as T from './vendor/three.module.min.js';

const tau = 2 * Math.PI;
const mix = T.MathUtils.lerp;
const clamp = T.MathUtils.clamp;
const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b);

const noise = `
  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float fbm(vec2 p) {
    float n=0.0, a=.52;
    for (int i=0;i<4;i++) { n+=a*noise(p); p=mat2(.80,.60,-.60,.80)*p*2.08+vec2(3.1,7.2); a*=.49; }
    return n;
  }
  mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;

function backdrop() {
  const uniforms = {
    filmTime: { value: 0 }, aspect: { value: 1 }, pan: { value: new T.Vector2() },
    collapse: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 tex; void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 tex;
      uniform float filmTime, aspect, collapse;
      uniform vec2 pan;
      ${noise}
      void main(){
        vec2 p=(tex-.5)*vec2(aspect,1.);
        float r=length(p);
        float lens=exp(-abs(r-.19)*18.);
        vec2 q=rot(.08+(.017+collapse*.19)/(.060+r))*p*(1.+lens*(.13+collapse*.28));
        q=q/(.92+collapse*.36)+pan*.12;
        vec2 lane=rot(-.43)*q;
        vec2 curl=vec2(fbm(q*3.+4.1),fbm(q*3.-5.2));
        float f=fbm(q*6.1+curl*2.65+filmTime*.013);
        float filaments=pow(max(0.,1.-abs(f-.53)*3.5),2.5);
        float cloud=pow(f,.98)*exp(-abs(lane.y+.03)*4.1);
        float dust=fbm(q*16.+1.5);
        vec3 color=vec3(.003,.014,.013);
        color+=vec3(.016,.196,.146)*cloud*filaments*(.37+.94*dust);
        color+=vec3(.034,.091,.128)*pow(fbm(q*4.1+8.0),3.)*exp(-r*1.8);
        color+=vec3(.027,.10,.075)*pow(filaments,4.)*cloud;
        color*=1.-.72*smoothstep(.24,1.05,r);
        color *= 1.-smoothstep(.77,1.,collapse)*.98;
        gl_FragColor=vec4(color,1.);
      }`,
  });
  const scene = new T.Scene();
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return { scene, uniforms };
}

function galaxyField(rand, compact) {
  const positions = [], colors = [], seeds = [];
  const centers = [
    [-8.8, 3.8, -8.7, 5.0, .38, 0x72c7ac], [8.0, -3.9, -7.7, 4.5, -.45, 0xb1a986],
    [7.5, 5.6, -15, 4.0, -.5, 0x65a7b4], [-7.0,-4.2,-14, 3.8,.2,0x83bca2],
    [1.8, -6.6, -18, 4.2, .4, 0x938db2], [1.2, 7.2, -24, 4.7, -.27, 0x90ba9f],
  ];
  const shade = new T.Color();
  const tilt = new T.Euler();
  const p = new T.Vector3();
  function point(x, y, z, color, brightness, size) {
    positions.push(x,y,z);
    colors.push(color.r*brightness,color.g*brightness,color.b*brightness);
    seeds.push(rand(),size,rand());
  }
  for (const [x,y,z,size,angle,tint] of centers) {
    tilt.set(.35 + rand() * .98,.22,angle);
    shade.set(tint);
    for (let i=0; i<(compact ? 1230 : 2450); i++) {
      const radius = Math.pow(rand(), 1.8) * size;
      const core = Math.exp(-radius * 1.47);
      const spin = (i % 3) * tau/3 + radius * 1.53 + (rand()-.5)*(.36+radius*.22);
      p.set(Math.sin(spin)*radius,Math.cos(spin)*radius,(rand()-.5)*(.19+.83*core)).applyEuler(tilt);
      point(x*(compact ? .58 : 1)+p.x,y*(compact ? .85 : 1)+p.y,z+p.z,shade,
        .24+.52*rand()+core*.92,.55+rand()*.58+core*.62);
    }
  }
  shade.set(0x9bcebc);
  for (let i=0;i<(compact ? 780 : 2100);i++) {
    point((rand()-.5)*69,(rand()-.5)*52,4-rand()*63,shade,.33+rand()*.64,rand()>.985 ? 2.1 : .42+rand()*.55);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('ink', new T.Float32BufferAttribute(colors,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const u = { filmTime:{value:0}, collapse:{value:0}, dpr:{value:1} };
  const m = new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 ink, seed;
      uniform float filmTime, collapse, dpr;
      varying vec3 light;
      varying float life;
      void main(){
        vec3 p=position;
        float drag=smoothstep(seed.z*.25, .94, collapse);
        float spin=drag*drag*(3.15+seed.x*2.1);
        float c=cos(spin),s=sin(spin);
        p.xy=mat2(c,-s,s,c)*p.xy;
        p*=1.-drag*.994;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(dpr*(35.+drag*11.)*seed.y/-view.z,.85,9.);
        light=ink*(.92+.14*sin(filmTime*1.8+seed.x*22.));
        light=mix(light,vec3(.31,1.,.70),drag*.80);
        life=1.-smoothstep(.91,1.,collapse);
      }`,
    fragmentShader:`
      varying vec3 light;
      varying float life;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        float alpha=(exp(-r*11.)*.55+exp(-r*43.)*.58)*(1.-smoothstep(.18,.25,r));
        if(r>.25)discard;
        gl_FragColor=vec4(light,alpha*life);
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new T.Points(g,m);
  cloud.frustumCulled=false;
  return { cloud,u };
}

function gate(main) {
  const u = {
    filmTime:{value:0}, collapse:{value:0},
    tint:{value:new T.Color(main ? '#63ffbd' : '#479b8e')}, power:{value:main ? 1 : .49},
  };
  const m = new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tex;
      uniform float filmTime,collapse,power;
      uniform vec3 tint;
      ${noise}
      void main(){
        vec2 p=(tex-.5)*2.;
        float radius=length(p), a=atan(p.y,p.x);
        float collapseSize=1.-.95*smoothstep(.39,.97,collapse);
        vec2 wave=vec2(cos(a),sin(a));
        float r=radius/collapseSize;
        float phase=filmTime*.22;
        float drift=noise(wave*11.+phase);
        float rim=.486+.012*sin(a*8.+phase*4.)+.014*drift;
        float glow=exp(-abs(r-rim)*19.)*.27;
        float veins=0.;
        for (int i=0;i<5;i++){
          float j=float(i);
          float path=rim+j*.031+sin(a*(4.+j)+j*2.5-phase*(2.+j*.25))*(.024+j*.005);
          float sparks=pow(noise(wave*(12.+j*3.)+j*6.2-phase*(2.6+j)),1.5);
          veins+=exp(-abs(path-r)*(133.-j*9.))*sparks*(1.-j*.09);
        }
        float outer=exp(-abs(r-.62)*7.5)*fbm(wave*4.+r*21.+phase)*.17;
        float teeth=pow(.5+.5*cos(a*38.+phase*1.7),14.);
        float orbit=exp(-abs(r-.73)*157.)*.26*teeth+
          exp(-abs(r-.70)*126.)*.12*pow(.5+.5*cos(a*19.-phase),8.);
        float horizon=1.-smoothstep(.424,.499,r);
        float bore=exp(-abs(r-.438)*59.)*(.18+.21*noise(wave*17.-phase*1.8));
        float crack=0.;
        if(collapse>0.16 && power>.95){
          float n=floor((a+3.14159)*3.1831);
          float edge=fract((a+3.14159)*3.1831)-.5;
          float split=.39*(noise(vec2(r*29.,n*4.2))-.5)+.18*(noise(vec2(r*57.,n+9.))-.5);
          float reach=.48+collapse*(.42+.87*hash(vec2(n,5.)));
          crack=exp(-abs(edge+split)*75.)*smoothstep(.5,.61,r)*(1.-smoothstep(reach,reach+.16,r))
           *smoothstep(.16,.50,collapse)*(1.-smoothstep(.72,.93,collapse))*.78;
        }
        float alpha=clamp((glow+veins+outer+orbit+bore+crack)*power+horizon*.94,0.,1.);
        vec3 color=tint*(glow*.46+veins*.82+outer*.66+orbit*.83+bore*.62+crack*2.);
        color+=vec3(.62,1.,.82)*pow(veins+crack,2.0)*.35;
        color*=1.-horizon*.96;
        color+=vec3(.001,.004,.004)*horizon;
        alpha*=1.-smoothstep(.96,1.,collapse);
        if(alpha<.004)discard;
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  return { mesh:new T.Mesh(new T.PlaneGeometry(main ? 9.7 : 3.6,main ? 9.7 : 3.6),m),u };
}

export function createCosmos(host, compact) {
  let seed=71483;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const surface=document.createElement('canvas');
  const settings={antialias:false,powerPreference:compact ? 'low-power' : 'high-performance'};
  const context=surface.getContext('webgl2',settings)||surface.getContext('webgl',settings);
  if(!context)throw new Error('WebGL is unavailable');
  const renderer = new T.WebGLRenderer({canvas:surface,context,...settings});
  renderer.autoClear=false;
  host.append(renderer.domElement);
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(45,1,.1,130);
  const screen = new T.Camera();
  const background=backdrop();
  const stars=galaxyField(rand,compact);
  scene.add(stars.cloud);
  const portal=gate(true);
  portal.mesh.renderOrder=2;
  scene.add(portal.mesh);
  const satellites = [[-7,1,-7],[6.8,3.7,-10],[6.4,-3.1,-7],[-5.4,-3.1,-13]].map(([x,y,z],i)=>{
    const satellite=gate(false);
    satellite.mesh.position.set(x*(compact ? .61 : 1),y,z);
    satellite.mesh.rotation.set(.22+i*.19,i*.46-.51,.18*i);
    satellite.start=satellite.mesh.position.clone();
    scene.add(satellite.mesh);
    return satellite;
  });
  const target=new T.Vector3();
  const pan=new T.Vector2();
  const aim=new T.Vector2();
  let pointer=null, prevX=0, prevY=0;
  function resize() {
    const {width,height}=host.getBoundingClientRect();
    if(!width||!height)return;
    const dpr=Math.min(devicePixelRatio||1,compact ? 1.25 : 1.55,Math.sqrt(1620000/(width*height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(width,height,false);
    camera.aspect=background.uniforms.aspect.value=width/height;
    camera.updateProjectionMatrix();
    stars.u.dpr.value=dpr;
  }
  function draw(time, collapse, motion) {
    const ease=motion ? .09 : 1;
    pan.lerp(aim,ease);
    const scale=Math.max(1,.68/camera.aspect);
    camera.position.set(pan.x*2.9+(motion ? .23*Math.sin(time*.46) : 0),pan.y*2.3,17.2*scale-2.7*Math.sin(collapse*Math.PI));
    target.set(pan.x*.31,pan.y*.23,-.1);
    camera.lookAt(target);
    stars.cloud.rotation.z=motion ? time*.008 : 0;
    portal.mesh.quaternion.copy(camera.quaternion);
    portal.mesh.rotation.z += .12 + collapse*.87;
    portal.u.filmTime.value=stars.u.filmTime.value=background.uniforms.filmTime.value=time;
    portal.u.collapse.value=stars.u.collapse.value=background.uniforms.collapse.value=collapse;
    background.uniforms.pan.value.copy(pan);
    satellites.forEach(({mesh,start,u},i)=>{
      const fall=smooth(.10+i*.05,.86,collapse);
      mesh.position.copy(start).multiplyScalar(1.-fall);
      if(motion) mesh.position.y+=.17*Math.sin(time*.7+i)*(1.-fall);
      mesh.scale.setScalar(mix(1,.036,fall));
      u.filmTime.value=time+i*1.1;
      u.collapse.value=fall;
    });
    renderer.clear();
    renderer.render(background.scene,screen);
    renderer.clearDepth();
    renderer.render(scene,camera);
  }
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{
    if(pointer!==null||e.button!==0)return;
    pointer=e.pointerId; prevX=e.clientX; prevY=e.clientY;
    canvas.setPointerCapture(pointer);
  });
  canvas.addEventListener('pointermove',e=>{
    if(pointer!==e.pointerId)return;
    aim.set(clamp(aim.x+(e.clientX-prevX)*.008,-1.4,1.4),clamp(aim.y-(e.clientY-prevY)*.008,-1.1,1.1));
    prevX=e.clientX; prevY=e.clientY;
  });
  canvas.addEventListener('lostpointercapture',()=>{pointer=null;});
  return {
    draw,resize,
    reset(){aim.set(0,0);pan.set(0,0);},
  };
}
