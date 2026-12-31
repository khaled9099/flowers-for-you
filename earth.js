import * as T from './vendor/three.module.min.js';
import { noise } from './film-materials.js';

export async function loadEarthMaps(renderer, mobile) {
  const loader=new T.TextureLoader();
  const maps=await Promise.all(['daymap','nightmap','clouds'].map(name=>
    loader.loadAsync(new URL('./assets/earth-'+name+(mobile?'-mobile':'')+'.webp',import.meta.url).href)));
  for(const [i,map] of maps.entries()){
    if(i!==2)map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
  return maps;
}

const vertex=`
  varying vec2 tex;varying vec3 w,nrm,local;
  uniform vec3 contact;uniform float press;
  void main(){
    tex=uv;local=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;
    nrm=normalize(mat3(modelMatrix)*normal);
    float facing=max(0.,dot(nrm,normalize(contact)));
    w+=nrm*press*(pow(facing,7.)*.24-pow(facing,2.)*.052);
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`;

export function earth(radius,alternate,maps,mobile){
  const [day,night,clouds]=maps;
  const u={land:{value:day},night:{value:night},clouds:{value:clouds},
    air:{value:new T.Color(alternate?'#30dbaa':'#498fff')},alt:{value:alternate?1:0},spin:{value:0},
    heat:{value:0},damage:{value:0},press:{value:0},contact:{value:new T.Vector3(1,0,0)}};
  const body=new T.Mesh(new T.SphereGeometry(radius,mobile?64:104,mobile?36:64),new T.ShaderMaterial({
    uniforms:u,vertexShader:vertex,
    fragmentShader:`
      varying vec2 tex;varying vec3 w,nrm,local;
      uniform sampler2D land,night,clouds;
      uniform vec3 air,contact;uniform float alt,spin,heat,damage;
      ${noise}
      void main(){
        vec3 N=normalize(nrm), V=normalize(cameraPosition-w);
        vec3 sun=normalize(vec3(-.49,.73,.48));
        vec2 uv=vec2(fract(tex.x+spin),tex.y);
        vec3 albedo=texture2D(land,uv).rgb;
        float sea=smoothstep(.016,.13,albedo.b-albedo.r)*smoothstep(.011,.10,albedo.b-albedo.g);
        albedo=mix(albedo,albedo*vec3(mix(.66,.34,sea),mix(.90,.64,sea),mix(.78,.68,sea)),alt);
        float daylight=dot(N,sun);
        float lambert=max(0.,daylight);
        float dusk=smoothstep(-.35,.13,daylight);
        vec3 sunColor=vec3(1.,.91,.79);
        vec3 landLight=albedo*(.022+lambert*mix(1.13,.77,alt)+max(0.,dot(N,vec3(.93,-.12,.33)))*.075)*sunColor;
        float spec=pow(max(0.,dot(reflect(-sun,N),V)),36.)*sea*.31;
        vec2 cloudUV=vec2(fract(uv.x+spin*.10+alt*.014),uv.y);
        float cloud=smoothstep(.07,.84,texture2D(clouds,cloudUV).r);
        float shadow=smoothstep(.26,.85,texture2D(clouds,cloudUV+vec2(.003,-.002)).r);
        vec3 city=texture2D(night,uv).rgb*(1.-dusk)*(1.-cloud*.68)*mix(.85,1.24,alt);
        vec3 atmosphere=air*pow(1.-max(0.,dot(N,V)),3.35)*(.08+dusk*.56);
        float hit=dot(N,normalize(contact));
        float rim=smoothstep(-.12,.97,hit);
        float terrain=fbm(local*12.);
        float detail=fbm(local*32.);
        float edge=hit+terrain*.27+detail*.13;
        float boundary=mix(1.36,-1.12,damage);
        if(damage>.001&&edge>boundary)discard;
        float cuts=exp(-abs(edge-boundary)*45.)*smoothstep(.035,.23,damage);
        vec3 fissureSpace=local*13.+vec3(terrain,detail,terrain-detail)*2.7;
        float fault=abs(fbm(fissureSpace)-.52);
        float vein=abs(fbm(fissureSpace*2.07+terrain*.49)-.50);
        float rifts=(exp(-fault*111.)*.76+exp(-vein*93.)*.24)*rim*heat*
          smoothstep(.25,.72,terrain+.41*rim);
        vec3 glow=vec3(1.,.42,.16)*(cuts*1.89+rifts*1.35+rim*rim*heat*.26);
        vec3 cloudColor=mix(vec3(.65,.74,.90),vec3(.64,.83,.76),alt)
          *(.025+pow(lambert,.73)*.94+rim*heat*.64);
        vec3 lit=mix(landLight*(1.-shadow*.29)+spec*.49,cloudColor,cloud*.88)+city+atmosphere+glow;
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }
    `,
  }));
  const haze=new T.Mesh(new T.SphereGeometry(radius*1.049,64,40),new T.ShaderMaterial({
    uniforms:u,vertexShader:vertex,side:T.BackSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    fragmentShader:`
      varying vec3 w,nrm;
      uniform vec3 air,contact;uniform float heat,damage;
      void main(){
        vec3 N=normalize(nrm),V=normalize(cameraPosition-w);
        float mu=abs(dot(N,V));
        float rim=smoothstep(0.,.14,mu)*pow(1.-mu,5.1);
        float lit=smoothstep(-.30,.78,dot(N,normalize(vec3(-.49,.73,.48))));
        float hot=smoothstep(.55,.99,dot(N,normalize(contact)))*heat;
        gl_FragColor=vec4(air*(.35+.72*lit)+vec3(1.,.41,.16)*hot,
          rim*(.12+.39*lit+hot*.43)*(1.-damage));
        #include <colorspace_fragment>
      }`,
  }));
  const root=new T.Group();root.add(body,haze);
  return {root,body,haze,u,radius};
}
