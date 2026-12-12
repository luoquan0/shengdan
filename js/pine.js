import * as THREE from 'three';
import { TREE_BASE_Y as base, TREE_HEIGHT as height } from './config.js';

// Stable branch skeleton. Sample the bough, then its lateral twigs and their needles.
export function createPine(geo, uniforms) {
  let state = 1225;
  const rand = () => ((state = Math.imul(state,1664525) + 1013904223 >>> 0) / 4294967296);
  const jitter = () => rand()+rand()+rand()-1.5;
  const count = geo.attributes.position.count;
  const positions = new Float32Array(count*3), detail = new Float32Array(count*3);
  const tau = Math.PI*2, top = base+height;
  let index = 0;
  function dot(x,y,z,kind,size,light) {
    positions[index]=x; positions[index+1]=y; positions[index+2]=z;
    detail[index++]=kind; detail[index++]=size; detail[index++]=light;
  }
  for (let layer=0;layer<14;layer++) {
    const f=(layer+.56)/14, rMax=.15+5.85*f;
    const branches=6+Math.floor(f*9);
    for(let j=0;j<branches;j++) {
      const angle=tau*(j+.2*jitter())/branches+layer*2.4;
      const radius=rMax*(.82+.24*rand()), bend=jitter()*.45;
      const origin=top-(height-1.18)*f+.49+.34*jitter();
      const drop=.53+.57*f+.4*jitter();
      const n=Math.floor(190+465*f);
      for(let k=0;k<n;k++) {
        const twig=k%27, side=twig%2?1:-1;
        const b=twig/28, t=rand();
        const stem=rand()<.27, s=stem?rand()**.75:b+t*(1-b)*.39;
        const width=(1-s)*Math.sqrt(s)*rMax;
        const spread=stem?0:side*t*width*(.26+.1*Math.sin(twig*7));
        const a=angle+bend*s+.065*Math.sin(7*s+angle);
        const radiusAt=s*radius+.034*jitter();
        const loose=rand()<.18;
        const noise=loose ? .36 : stem ? .032 : .036+.084*t;
        const x=Math.cos(a)*radiusAt-Math.sin(a)*spread;
        const z=Math.sin(a)*radiusAt+Math.cos(a)*spread;
        const y=origin-drop*s*s+.14*Math.sin(5*s+angle)-Math.abs(spread)*.46-.23*s*t;
        const sparkle=rand()>.993;
        dot(x+noise*jitter(),y+noise*jitter(),z+noise*jitter(),0,
          sparkle?4+rand()*4:.84+rand()*1.48,
          (loose ? .28 : stem ? 1.32 : .72)*(.39+.61*s)*(.5+rand()));
      }
    }
  }
  // Copper bark and a broken, gold double thread curving round the branches.
  for(let i=0;i<2600;i++) {
    const t=rand(), a=(i%43)*2.4+.15*Math.sin(4*t), r=.44-.16*t+.026*jitter();
    dot(Math.cos(a)*r,base-1.95+2.55*t,Math.sin(a)*r,1,.8+rand(),.28+rand()*.6);
  }
  for(let i=0;i<1760;i++) {
    const t=i/1760, a=t*7.35*Math.PI+.8, r=.96+5.98*t;
    dot(Math.cos(a)*r+.067*jitter(),top-1.6-12.53*t+.09*jitter(),Math.sin(a)*r,2,
      i%24===0?10:.85+rand(),.36+rand()*.82);
  }
  for(let i=0;i<66;i++) {
    const f=.05+.944*rand(), a=i*2.4, r=(.51+6.25*f)*(.78+rand()*.29);
    dot(Math.cos(a)*r,top-f*height,Math.sin(a)*r,3,6+rand()*8,.7+.55*rand());
  }
  // Baubles are shaded point sprites. Strings, gift edges and bows are tiny beads.
  for(let i=0;i<39;i++) {
    const f=.14+.85*(i/39), a=2.39996*i+.62, r=.66+5.52*f;
    const x=r*Math.cos(a), z=r*Math.sin(a), y=top-(height-.74)*f-.08;
    const s=.19+.12*rand();
    for(let k=0;k<24;k++) dot(x,y+s+.36*k/24,z,2,1.12,.48);
    if(i%6!==3) {
      dot(x,y,z,4,s*2,1);
      for(let k=0;k<17;k++) dot(x+.15*jitter(),y+s,z,2,1.4,.6);
    } else {
      for(let k=0;k<380;k++) {
        const h=rand()*2-1, v=k%3===0?0:k%2?1:-1, w=rand()<.5?1:-1;
        const axes=[h,v,w];
        const m=k%5%3;
        dot(x+s*axes[m],y+s*.85*axes[(m+1)%3],z+s*axes[(m+2)%3],k%3===0?2:5,1.24,.74);
      }
      for(let k=0;k<85;k++) dot(x+s*.7*Math.sin(k),y+s*(1+.28*Math.sin(2*k)),z,2,1.25,.78);
    }
  }
  // Fine sprays of frost behind the defined needles, fading towards the core.
  while(index<positions.length) {
    const f=rand()**.77, a=tau*rand(), r=(.12+6*f)*Math.sqrt(rand());
    dot(r*Math.cos(a),top-height*f+jitter()*.38,r*Math.sin(a),0,.8+rand(),.06+rand()*.22);
  }
  geo.setAttribute('aPine',new THREE.BufferAttribute(detail,3));
  const material=new THREE.ShaderMaterial({uniforms, transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending, vertexShader:pineVertex,fragmentShader:pineFragment});
  return {positions,material};
}

const pineVertex = `
attribute vec3 aPine;
attribute float aPhase;
uniform float seconds, magic, density, screenHeight, beat;
uniform vec3 tint;
varying vec3 light;
varying float kind;
void main(){
  float seed=aPhase/6.283185, t=seconds;
  vec3 p=position;
  kind=aPine.x;
  float size=aPine.y;
  float wave=.5+.5*sin(aPhase*13.+t*(1.6+seed*2.4));
  float bright=pow(wave,9.);
  float h=clamp((10.-p.y)/17.2,0.,1.);
  float age=t-(4.72+5.0*h+.28*seed);
  float opacity=smoothstep(-.36,.34,age);
  float flash=exp(-age*age*9.);
  light=tint*aPine.z*(.29+.71*wave+.52*bright+.34*beat)*(1.1-.27*h);
  if(kind==1.) light=vec3(.74,.31,.136)*aPine.z*(.28+.46*wave);
  if(kind==2.) light=vec3(1.,.66,.27)*aPine.z*(.36+.6*wave);
  if(kind==3.) light=vec3(.36,.65,1.)*(.72+1.34*wave);
  if(kind==4.) light=vec3(1.,.16,.28)*(.48+.34*wave);
  if(kind==5.) light=vec3(.88,.35,.45)*(.52+.44*wave);
  light*=opacity*(1.+flash*2.25)*(.37+.63*smoothstep(-.8,.36,p.z));
  if(age<.4){
    float spin=(1.-opacity)*2.8;
    p.xz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p.xz;
    p.y+=sin(aPhase*67.)*(1.-opacity)*1.23;
  }
  // Wind lifts a single curling plume. Its head converges at the tip of the pine.
  if(t<5.95 && seed<.134 && kind==0.){
    float u=seed/.134, q=fract(aPhase*987.);
    float head=smoothstep(.64,5.18,t);
    float s=head-u*min(.61,head+.11);
    float angle=s*12.7-1.45;
    float width=.17+4.3*sin(3.14159*clamp(s,0.,1.));
    float fuzz=(.04+pow(q,3.)*2.65)*(.28+sin(3.14*head))*(1.-smoothstep(4.,5.45,t));
    vec3 wind=vec3(width*cos(angle),-6.2+s*16.3,width*sin(angle)*.51);
    wind+=fuzz*vec3(sin(aPhase*1532.+t),cos(aPhase*1654.-t),sin(aPhase*987.));
    float dissolve=smoothstep(4.73,5.95,t);
    p=mix(wind,p,dissolve);
    float tail=smoothstep(-.06,.14,s)*(1.-smoothstep(.09,1.,u));
    light=mix(tint*tail*(.14+.83*wave)*(.25+q)*smoothstep(.25,1.6,t),light,dissolve);
    size=mix(q>.996?8.:1.2+1.74*q,size,dissolve);
  }
  // A click releases the tree into several looping strings of stars, then snow.
  if(magic>0. && magic<6.){
    float open=smoothstep(0.,1.32,magic), close=smoothstep(3.3,5.86,magic);
    float k=open*(1.-close);
    float u=fract(seed*11.), arm=floor(seed*11.);
    float a=arm*2.4+magic*1.42+u*5.7;
    float y=sin(u*3.9+arm*.51+magic*.78);
    float r=(7.1+sin(a*3.+arm))*(1.-y*y*.53);
    vec3 track=vec3(r*cos(a),1.8+7.8*y,r*sin(a)*.42);
    vec3 cloud=vec3(5.*sin(seed*435.)*cos(aPhase*84.),2.+sin(aPhase*57.)*7.,4.*sin(aPhase*74.));
    float disperse=smoothstep(2.75,4.36,magic);
    p=mix(p,mix(track,cloud,disperse),k);
    float sparkle=fract(aPhase*846.33);
    float pearl=step(.966,sparkle);
    light=mix(light,tint*mix(pearl*(.33+.65*wave),.075+.15*wave,disperse),k);
    size=mix(size,mix(1.7+9.*smoothstep(.993,1.,sparkle),1.5,disperse),k);
    if(k>.08) kind=0.;
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  float px=screenHeight*projectionMatrix[1][1]*.5/max(1.,-view.z);
  float scale=clamp(px/34.,.65,2.);
  gl_PointSize=max(1.,density*size*(kind==4.?px:scale));
  gl_Position=projectionMatrix*view;
  if(max(light.r,max(light.b,light.g))<.003) gl_Position.x=3.*gl_Position.w;
}`;
const pineFragment = `
varying vec3 light;
varying float kind;
void main(){
  vec2 st=gl_PointCoord*2.-1.;
  float d=length(st);
  if(d>1.) discard;
  if(abs(kind-4.)<.1){
    float noise=fract(sin(dot(floor(gl_PointCoord*40.),vec2(41.2,75.3)))*4625.1);
    float glitter=pow(noise,6.);
    vec2 spec=st+vec2(.34,.45);
    float highlight=exp(-34.*dot(spec,spec));
    float rim=pow(d,7.);
    vec3 red=light*(.059+.61*rim+glitter*.91+.26*highlight);
    gl_FragColor=vec4(red+vec3(.92,.8,.84)*(highlight*.82+glitter*rim),1.);
  } else {
    float v=exp(-d*d*4.6);
    if(kind>1.5 && kind<3.5) v=.32*exp(-d*d*5.)+1.3*exp(-d*d*46.);
    gl_FragColor=vec4(light*v,1.);
  }
}`;
