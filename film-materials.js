import * as T from './vendor/three.module.min.js';

export const screenVertex=`varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const noise=`
float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.52;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.09+vec3(3.65,1.9,-2.1);a*=.48;}return s;}
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;

export function panel(fragmentShader, uniforms) {
  return new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms, vertexShader:screenVertex,fragmentShader,depthTest:false,depthWrite:false,
  }));
}

export function nebula() {
  const u={aspect:{value:1},view:{value:new T.Vector2()},time:{value:0},gravity:{value:0},hole:{value:new T.Vector2()}};
  const card=panel(`
    varying vec2 tex; uniform float aspect,time,gravity;uniform vec2 view,hole;
    ${noise}
    float ridges(vec3 p){return pow(1.-abs(fbm(p)*2.-1.),4.);}
    void main(){
      vec2 screen=(tex-.5)*vec2(aspect,1.), center=(screen-hole);
      float r=length(center);
      vec2 warp=center*(1.+gravity*.19/(.18+r));
      warp=rotate(gravity*.18/(.14+r))*warp;
      vec2 uv=warp+hole+view*.10;
      vec3 p=vec3(uv*vec2(3.1,3.55),2.2);
      vec2 flow=vec2(fbm(p+1.),fbm(p+9.));
      float feather=fbm(p*1.31+vec3(flow*2.1,.5));
      float cloud=pow(max(0.,feather-.20),2.)*2.4;
      float wisp=ridges(p*2.1+vec3(flow*3.,1.))*cloud;
      float band=exp(-abs(uv.y+.32*uv.x+.11)*2.35);
      vec3 deep=vec3(.002,.004,.013)+vec3(.033,.025,.099)*cloud*band;
      vec3 emerald=vec3(.025,.130,.100);
      vec3 violet=vec3(.100,.034,.144);
      float hue=fbm(p*.83+vec3(-4.,3.2,.2));
      vec3 col=deep+mix(emerald,violet,smoothstep(.25,.69,hue))*wisp*(.34+.68*band);
      float fine=hash(vec3(floor(uv*535.),1.));
      col+=step(.9986,fine)*vec3(.22,.36,.47)*(.55+.45*n(vec3(uv*41.,time*.21)));
      float junction=exp(-abs(r-.118)*139.)*gravity;
      col+=junction*vec3(.08,.20,.26);
      float fracture=0.;
      if(gravity>.2){
        float a=atan(center.y,center.x);
        float sector=floor((a+3.14159)*4.12);
        float edge=fract((a+3.14159)*4.12)-.5;
        float branch=(n(vec3(r*43.,sector*7.,1.))-.5)*.39+(n(vec3(r*95.,sector*5.,2.))-.5)*.16;
        float lengthLimit=.24+.65*hash(vec3(sector,17.,3.));
        fracture=exp(-abs(edge+branch)*100.)*smoothstep(.12,.22,r)*(1.-smoothstep(lengthLimit,lengthLimit+.14,r));
      }
      col+=fracture*vec3(.24,.64,.77)*smoothstep(.23,.66,gravity)*(1.-smoothstep(.87,1.,gravity));
      col*=.71*(1.-.59*smoothstep(.40,1.12,length(screen)));
      col+=(hash(vec3(gl_FragCoord.xy,3.))-.5)*.004;
      gl_FragColor=vec4(col,1.);
    }`,u);
  const scene=new T.Scene();scene.add(card);
  return {scene,u};
}

const sphereVertex=`
varying vec3 surfacePoint, worldN, worldP;
void main(){
  surfacePoint=normalize(position);
  worldP=(modelMatrix*vec4(position,1.)).xyz;
  worldN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(worldP,1.);
}`;

export function planet(radius,type,palette,compact) {
  const [shadow, base, high, sky] = palette.map(c=>new T.Color(c));
  const u={kind:{value:type},shade:{value:shadow},baseTone:{value:base},highlight:{value:high},air:{value:sky},
    spin:{value:0},damage:{value:0},impact:{value:1}};
  const mat=new T.ShaderMaterial({
    uniforms:u,vertexShader:sphereVertex,
    fragmentShader:`
      varying vec3 surfacePoint,worldN,worldP;
      uniform vec3 shade,baseTone,highlight,air;uniform float kind,spin,damage,impact;
      ${noise}
      void main(){
        vec3 p=normalize(surfacePoint);
        vec3 q=p; q.xz=rotate(spin)*q.xz;
        float noiseA=fbm(q*4.5+vec3(7.,2.,4.));
        float rough=fbm(q*24.+noiseA*2.);
        float erosion=fbm(q*9.+vec3(1.7,3.3,5.1));
        vec3 albedo=shade;
        if(kind<.5){
          float land=smoothstep(.489,.532,noiseA+.19*(erosion-.5));
          float relief=clamp(.35+rough*.98,0.,1.);
          vec3 ocean=mix(shade,baseTone,.33+rough*.52);
          vec3 ground=mix(baseTone,highlight,relief*relief);
          albedo=mix(ocean,ground,land);
          float shore=exp(-abs(noiseA-.512)*114.);
          albedo+=baseTone*shore*.35;
          float vapour=fbm(q*6.6+vec3(noiseA*3.8,rough*2.,spin*1.4));
          float clouds=smoothstep(.57,.70,vapour+.047*sin(q.y*10.+q.x*6.));
          albedo=mix(albedo,vec3(.66,.79,.92),clouds*.43);
          albedo=mix(albedo,vec3(.72,.85,.94),smoothstep(.81,.99,abs(p.y)+.11*noiseA)*.56);
        }else if(kind<1.5){
          float bends=fbm(q*5.7+vec3(4.1,0.,2.1));
          float band=q.y*32.+bends*6.+.8*sin(q.x*13.+q.z*9.);
          float fine=.50+.5*sin(band*3.2);
          albedo=mix(shade,baseTone,.5+.5*sin(band));
          albedo=mix(albedo,highlight,fine*.42+smoothstep(.37,.84,rough)*.25);
          vec2 spot=vec2((q.x-.38)*3.6,(q.y+.27)*8.5);
          albedo=mix(albedo,highlight,exp(-dot(spot,spot)*1.4)*smoothstep(0.,.7,q.z)*.73);
        }else{
          float rings=pow(.5+.5*sin(erosion*41.),7.);
          albedo=mix(shade,highlight,rough*.67+noiseA*.23-rings*.22);
          albedo+=baseTone*rough*.37;
        }
        vec3 N=normalize(worldN), V=normalize(cameraPosition-worldP);
        vec3 L=normalize(vec3(-.55,.47,.61)), fill=normalize(vec3(.84,.18,-.53));
        float diffuse=max(.0,dot(N,L)), bounce=max(.0,dot(N,fill));
        float fresnel=pow(1.-max(0.,dot(N,V)),3.8);
        float sheen=pow(max(0.,dot(reflect(-L,N),V)),33.);
        vec3 lit=albedo*(.032+diffuse*1.17+bounce*.21)+air*fresnel*(.16+.73*diffuse)+sheen*.11;
        float breakage=p.x*impact+.32*(rough-.5)+.17*(erosion-.5);
        float cut=mix(1.19,-1.20,damage);
        if(damage>.001 && breakage>cut)discard;
        float crack=exp(-abs(cut-breakage)*14.)*smoothstep(.018,.19,damage);
        lit+=crack*vec3(1.6,.50,.078)*(1.+rough*2.);
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }
      `,
  });
  const root=new T.Group();
  const globe=new T.Mesh(new T.SphereGeometry(radius,compact?44:68,compact?24:44),mat);
  root.add(globe);
  const haze=new T.Mesh(new T.SphereGeometry(radius*1.035,32,20),new T.ShaderMaterial({
    uniforms:{air:{value:sky}},vertexShader:sphereVertex, side:T.BackSide,
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    fragmentShader:`
      uniform vec3 air;varying vec3 worldN,worldP;
      void main(){
        vec3 v=normalize(cameraPosition-worldP),nrm=normalize(worldN);
        float rim=pow(1.-abs(dot(v,nrm)),4.);
        float sun=.22+.78*smoothstep(-.25,.9,dot(nrm,normalize(vec3(-.55,.47,.61))));
        gl_FragColor=vec4(air*rim*sun,rim*sun*.62);
        #include <colorspace_fragment>
      }`,
  }));
  root.add(haze);
  return {root,u,haze,radius};
}

export function rings(radius) {
  const u={inner:{value:radius*1.28},outer:{value:radius*2.35},disrupt:{value:0}};
  const mesh=new T.Mesh(new T.RingGeometry(u.inner.value,u.outer.value,160,18),new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 p;uniform float inner,outer,disrupt;
      ${noise}
      void main(){
        float r=(length(p)-inner)/(outer-inner);
        float angle=atan(p.y,p.x);
        float grain=n(vec3(r*239.,angle*11.,2.));
        float lane=.62+.16*sin(r*597.)+.12*sin(r*197.)+.10*sin(r*75.);
        float cassini=smoothstep(.018,.052,abs(r-.64))*smoothstep(.01,.03,abs(r-.31));
        float profile=(.29+.71*exp(-pow((r-.53)*1.9,2.)))*smoothstep(0.,.066,r)*(1.-smoothstep(.91,1.,r));
        float shadow=smoothstep(-.23,.04,cos(angle-.48)*.45+sin(angle)*.31+.14);
        vec3 color=mix(vec3(.31,.29,.39),vec3(.93,.80,.65),lane)*(.45+.55*shadow);
        float fragments=n(vec3(angle*9.,r*3.,1.));
        float intact=1.-smoothstep(fragments*.57,fragments*.57+.21,disrupt);
        gl_FragColor=vec4(color,lane*profile*cassini*(.58+.38*grain)*.92*intact);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.set(-.98,.30,-.27);
  return mesh;
}

export function accretion() {
  const u={clock:{value:0},intensity:{value:0}};
  const mat=new T.ShaderMaterial({
    uniforms:u,depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 p;uniform float clock,intensity;
      ${noise}
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        vec2 wave=vec2(cos(a),sin(a));
        float inner=smoothstep(1.0,1.34,r);
        float streak=fbm(vec3(wave*(2.1+r*.31)+clock*.13,r*8.6));
        float twist=.52+.48*sin(r*9.5+a*4.+streak*5.7-clock*1.7);
        float disk=inner*exp(-pow((r-1.85)*.65,2.))*(.30+.70*twist)*(.37+streak);
        float ring=exp(-abs(r-1.29)*31.)*.93;
        float doppler=.43+.57*pow(.5+.5*cos(a-.42),1.7);
        vec3 color=mix(vec3(.06,.45,.65),vec3(.76,.93,.89),exp(-max(0.,r-1.25)*.86));
        color=mix(color,vec3(.32,.095,.68),smoothstep(2.15,4.7,r)*.76);
        float edge=1.-smoothstep(4.2,5.4,r);
        if(r>5.4)discard;
        gl_FragColor=vec4(color*doppler*(.75+disk+ring),clamp((disk*.82+ring)*intensity*edge,0.,1.));
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(11,11),mat);
  const black=new T.Mesh(new T.SphereGeometry(1.17,40,24),new T.MeshBasicMaterial({color:0x000107}));
  const group=new T.Group();group.add(black,mesh);
  mesh.rotation.set(-.95,.12,-.25);
  return {group,u};
}
