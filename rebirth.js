import * as T from './vendor/three.module.min.js';
import { noise, panel } from './film-materials.js';

const tau=Math.PI*2;
const smooth=T.MathUtils.smoothstep;

export function newUniverse(rand,compact){
  const scene=new T.Scene(), background=new T.Scene();
  const u={age:{value:0},birth:{value:0},aspect:{value:1},drift:{value:new T.Vector2()}};
  background.add(panel(`
    varying vec2 tex;uniform float age,birth,aspect;uniform vec2 drift;
    ${noise}
    void main(){
      vec2 p=(tex-.5)*vec2(aspect,1.)+drift*.027;
      vec2 d=rotate(-.32)*p;
      d.y*=1.85;
      float r=length(d),a=atan(d.y,d.x);
      float cloud=fbm(vec3(d*5.7,5.));
      float mag=exp(-r*3.3);
      float band=.25+.75*pow(.5+.5*sin(3.*a+r*17.+cloud*4.-age*.10),3.6);
      float dusk=fbm(vec3(d*12.+cloud*2.,1.22));
      vec3 tint=mix(vec3(.10,.037,.30),vec3(.37,.054,.18),smoothstep(.27,.70,cloud));
      vec3 shade=tint*mag*band*(.40+dusk)*birth;
      shade+=vec3(.24,.08,.16)*mag*mag*birth*.71;
      shade+=vec3(.012,.006,.026)*birth*exp(-r);
      shade+=(hash(vec3(gl_FragCoord.xy,5.))-.5)*.003*birth;
      gl_FragColor=vec4(shade,1.);
    }`,u));
  const data=[],seeds=[];
  const count=compact?8500:16500;
  for(let i=0;i<count;i++){
    const r=Math.pow(rand(),1.51)*10.4;
    const spread=(rand()+rand()-1)*(.52+.10*r);
    const a=(i%3)*tau/3 +1.01*r+spread;
    data.push(Math.cos(a)*r,Math.sin(a)*r*.54,(rand()-.5)*4.7);
    seeds.push(rand(),rand(),rand());
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(data,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const stars=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float age,birth;attribute vec3 seed;varying vec3 ink;varying float glow;
      void main(){
        float expand=smoothstep(seed.x*.56,2.8+seed.z*.38,age);
        float swirl=(1.-expand)*4.6+age*.076;
        float s=sin(swirl),c=cos(swirl);
        vec3 p=position*expand;
        p.xy=mat2(c,-s,s,c)*p.xy;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((21.+seed.y*69.)/max(.1,-eye.z),.8,9.5);
        vec3 pink=vec3(1.,.34,.66),silver=vec3(.76,.85,1.),lavender=vec3(.63,.38,1.);
        ink=mix(mix(pink,lavender,seed.z),silver,step(.72,seed.y)*.91);
        glow=smoothstep(.16,.70,expand)*(.46+.54*seed.y)*(.83+.17*sin(seed.y*130.+age));
      }`,
    fragmentShader:`varying vec3 ink;varying float glow;void main(){
      vec2 p=gl_PointCoord-.5;float r=dot(p,p);if(r>.25)discard;
      gl_FragColor=vec4(ink,glow*(exp(-r*22.)*.54+exp(-r*53.)*.47));
      #include <colorspace_fragment>
    }`,
  }));
  stars.frustumCulled=false;
  scene.add(stars);
  const seedGeom=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
  const seedCore=new T.Points(seedGeom,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float age;void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=10.+49.*smoothstep(0.,1.6,age);}`,
    fragmentShader:`uniform float age;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p);
      float a=(exp(-r*15.)*.31+exp(-r*90.)*.75)*smoothstep(0.,.23,age);
      gl_FragColor=vec4(1.,.44,.76,a*(1.-smoothstep(1.3,3.85,age)));
    }`,
  }));
  scene.add(seedCore);

  const florals=new T.Group(), petalGeometry=new T.PlaneGeometry(.66,.92,8,9);
  const vertices=petalGeometry.getAttribute('position');
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),t=(y+.46)/.92;
    vertices.setXYZ(i,x*Math.sin(t*2.82)+.09*t*t,y,.26*t*t-.50*x*x);
  }
  petalGeometry.computeVertexNormals();
  const petals=new T.InstancedMesh(petalGeometry,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tex; uniform float age;void main(){
      float edge=smoothstep(.25,.5,abs(tex.x-.5));
      vec3 pigment=mix(vec3(.23,.024,.095),vec3(.92,.26,.57),tex.y*.54+edge*.40);
      gl_FragColor=vec4(pigment,smoothstep(2.5,4.5,age)*(.27+edge*.31));
      #include <colorspace_fragment>
    }`,
  }),compact?14:24);
  petals.frustumCulled=false;
  florals.add(petals);
  const petalData=Array.from({length:petals.count},()=>({
    x:(rand()-.5)*23,y:rand()*16,z:(rand()-.5)*10,phase:rand()*tau,speed:.23+rand()*.30,
    size:.25+rand()*.57,
  }));
  const traces=[],knots=[];
  for(const [cx,cy,z,scale] of [[-5.2,2.4,-.8,1.28],[4.8,-2.2,-.25,.97],[5.5,3.2,-1.8,.67]]){
    for(let layer=0;layer<3;layer++){
      let previous;
      for(let j=0;j<=100;j++){
        const a=j*tau/100+layer*.4;
        const r=scale*(1-layer*.24)*(.66+.20*Math.cos(a*(5-layer)+layer));
        const point=[cx+Math.cos(a)*r,cy+Math.sin(a)*r,z];
        if(previous)traces.push(...previous,...point);
        if(j%8===0)knots.push(...point);
        previous=point;
      }
    }
  }
  const lineGeo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(traces,3));
  const dotGeo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(knots,3));
  const lineMat=new T.LineBasicMaterial({color:'#f9abde',transparent:true,opacity:0,depthWrite:false});
  const dotMat=new T.PointsMaterial({color:'#ffe3f3',transparent:true,opacity:0,size:.044,depthWrite:false,blending:T.AdditiveBlending});
  florals.add(new T.LineSegments(lineGeo,lineMat),new T.Points(dotGeo,dotMat));
  scene.add(florals);
  const dummy=new T.Object3D();
  return {scene,background,update(age,aspect,motion){
    const t=motion?age:age<1.5?.39:4.8;
    u.age.value=t;u.birth.value=smooth(t,.4,3.1);u.aspect.value=aspect;
    u.drift.value.set(Math.sin(t*.17),Math.cos(t*.16));
    florals.scale.x=aspect<.8?.64:1;
    lineMat.opacity=.29*smooth(t,2.3,5.4);dotMat.opacity=.64*smooth(t,2.3,5.4);
    petalData.forEach(({x,y,z,phase,speed,size},i)=>{
      dummy.position.set(x+Math.sin(t*.49+phase)*.8,8-(y+t*speed)%16,z);
      dummy.rotation.set(t*.42+phase,t*.33+phase,t*.3+phase);
      dummy.scale.setScalar(size);dummy.updateMatrix();
      petals.setMatrixAt(i,dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate=true;
  }};
}
