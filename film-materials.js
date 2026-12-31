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
