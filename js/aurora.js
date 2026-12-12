import * as THREE from 'three';
import { createPine } from './pine.js';

// Each line starts when the corresponding effect enters the scene.
const script = [
  [.45,'// Christmas Eve'],[1.15,'const tree = new Pine();'],[1.92,''],
  [2.04,'const wind = dust.drift();'],[3.05,'await wind.rise();'],
  [4.55,'silver.grow(tree);'],[5.18,'gold.weave(garland);'],[5.92,''],
  [6.08,'blue.light(bulbs);'],[6.85,'ruby.hang(ornaments);'],[8.5,'copper.grow(trunk);'],
  [10.3,'tree.tip = star();'],[12.05,'sky.wake(aurora);'],[14,'dust.write(greeting);']
];
const ramp=(v,a,b)=>THREE.MathUtils.smoothstep(v,a,b);
function typewriter() {
  const panel=document.createElement('div');
  panel.className='noel';panel.setAttribute('aria-hidden','true');
  panel.innerHTML='<strong>noel.js</strong>';
  document.body.append(panel);
  const lines=script.map(([,text],i)=>{
    const row=document.createElement('div');
    row.dataset.line=String(i+1).padStart(2,'0');
    panel.append(row);
    return row;
  });
  let previous=-1;
  return time=>{
    const frame=Math.min(620,Math.floor(time*40));
    if(frame===previous)return;
    previous=frame;
    lines.forEach((row,i)=>{
      const [start,text]=script[i];
      const active=time>=start && time<(script[i+1]?.[0]??Infinity);
      row.hidden=time<start;
      row.classList.toggle('typing',active);
      const str=text.slice(0,Math.max(0,Math.ceil((time-start)*37)));
      if(row.textContent!==str)row.textContent=str;
    });
  };
}

function makeStar() {
  const button=document.createElement('button');
  button.className='noel-star';button.title='点亮星辰';button.hidden=true;
  button.setAttribute('aria-label','点亮树顶星，播放星轨彩蛋');
  const coords=Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5, r=i%2?20:47;
    return [50+Math.sin(a)*r,50-Math.cos(a)*r];
  });
  const facets=coords.map(([x,y],i)=>`<path d="M50 50L${x} ${y}L${coords[(i+1)%10].join(' ')}Z" fill-opacity="${i%2?.06:.24}"/>`).join('');
  button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 100 100" stroke="currentColor" fill="white">
    <g stroke-width=".55" stroke-opacity=".65">${facets}</g>
    <polygon points="${coords.join(' ')}" fill="none" stroke-width="2"/>
    <polygon points="${coords.join(' ')}" fill="none" stroke-dasharray="1 3" stroke-width="4"/>
    <path class="star-hint" d="M235 119 Q175 121 110 63 l9 21 M110 63 l24 -2" fill="none" stroke-dasharray="2 2" stroke-width="2"/>
  </svg>`;
  document.body.append(button);
  return button;
}

// A pulse crosses the sky, then the dust follows the writing edge of the title.
function stardust(scene,uniform,tip,title) {
  const geometry=new THREE.BufferGeometry();
  const data=Float32Array.from({length:3400*3},Math.random);
  geometry.setAttribute('position',new THREE.BufferAttribute(data,3));
  const cursor=new THREE.Vector2();
  const material=new THREE.ShaderMaterial({
    uniforms:{...uniform,tip:{value:tip},cursor:{value:cursor}},
    transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float seconds,aspect,density;
      uniform vec3 tip;
      uniform vec2 cursor;
      varying float intensity;
      void main(){
        float u=position.x, jitter=position.y-.5, z=position.z;
        float t=seconds-10.85;
        float a=6.283185*u;
        float r=max(0.,t-.28*floor(z*3.));
        vec2 ring=vec2(cos(a)/aspect,sin(a)*.22)*(r*1.35+jitter*.018);
        vec2 p=tip.xy+ring;
        intensity=.38*smoothstep(.0,.22,r)*(1.-smoothstep(.28,1.75,r));
        if(t>2.9){
          float q=clamp((t-3.05-u*.73)*1.7,0.,1.);
          float s=.38+.62*sin(3.14159*q);
          p=mix(tip.xy,cursor,q);
          p+=vec2(jitter*.24/aspect,(z-.5)*.21+sin(u*13.6)*.105)*s;
          p.x-=u*.27/aspect;
          intensity=(.1+.65*z)*smoothstep(3.,3.69,t)*(1.-smoothstep(7.1,7.88,t));
          intensity*=step(u,.14+.86*(1.-q))*(1.-q*.52);
        }
        gl_PointSize=density*(1.+pow(z,16.)*3.);
        gl_Position=vec4(p,0.,1.);
      }`,
    fragmentShader:`varying float intensity;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        gl_FragColor=vec4(.84,.91,1.,intensity*exp(-dot(uv,uv)*14.));
      }`
  });
  const particles=new THREE.Points(geometry,material);
  particles.frustumCulled=false;particles.visible=false;scene.add(particles);
  return (t,v)=>{
    particles.visible=t>10.85&&t<18.74;
    if(t>13.7&&particles.visible){
      const box=title.getBoundingClientRect();
      cursor.set(2*(box.left+box.width*v)/innerWidth-1,1-2*(box.top+box.height*.51)/innerHeight);
    }
  };
}

export function createAurora(scene,root,geometry,dpr) {
  const uniform={seconds:{value:0},density:{value:dpr},screenHeight:{value:innerHeight},
    tint:{value:new THREE.Color()},magic:{value:0},beat:{value:0},aspect:{value:1}};
  const pine=createPine(geometry,uniform);
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:uniform,depthWrite:false, depthTest:false,
    vertexShader:`varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,.999,1.);}`,
    fragmentShader:skyFragment
  }));
  sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
  const type=typewriter(), star=makeStar(), tip=new THREE.Vector3();
  const greeting=document.getElementById('greeting'), dedication=document.getElementById('dedication');
  const dust=stardust(scene,uniform,tip,greeting);
  const reveal=(el,v)=>el.style.clipPath=`inset(0 ${(1-v)*100}% 0 0)`;
  let start=-Infinity;
  star.onclick=()=>{ start=uniform.seconds.value; };
  function reset(){start=-Infinity;uniform.magic.value=0;star.hidden=true;type(0);dust(0,0);}
  return {
    ...pine,reset,
    enable(value){sky.visible=value;},
    setTheme(theme){uniform.tint.value.set(theme.accent).lerp(new THREE.Color('white'),.29);},
    update(t,camera,isTree,beat){
      uniform.seconds.value=t;uniform.aspect.value=camera.aspect;
      uniform.screenHeight.value=innerHeight;uniform.beat.value=beat;
      if(!isTree)start=-Infinity;
      const age=t-start;
      uniform.magic.value=age<6?age:0;
      type(t);
      const writing=isTree?ramp(t,14.35,18.8):0;
      reveal(greeting,writing);
      reveal(dedication,isTree?ramp(t,18.6,20.2):0);
      star.hidden=!isTree||t<10.55||age<5.55;
      if(!star.hidden){
        tip.set(0,11.1,0).applyQuaternion(root.quaternion).project(camera);
        star.style.left=`${50+tip.x*50}%`;
        star.style.top=`${50-tip.y*50}%`;
        star.style.width=`${Math.max(34,innerHeight*2.16/camera.position.z)}px`;
        const k=ramp(t,10.55,11.46)*ramp(age,5.55,6.1);
        star.style.transform=`translate(-50%,-50%) scale(${k}) rotate(${(1-k)*108}deg)`;
        star.style.setProperty('--hint',ramp(t,11.66,12.5));
      }
      dust(star.hidden?0:t,writing);
      return age<5.7;
    }
  };
}

const skyFragment=`
varying vec2 uv0;
uniform float seconds,aspect,magic;
float hash(vec2 v){
  vec3 a=fract(v.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(float x){
  float i=floor(x),f=fract(x);
  return mix(hash(vec2(i,.8)),hash(vec2(i+1.,.8)),smoothstep(0.,1.,f));
}
void main(){
  float t=seconds, x=(uv0.x-.5)*aspect, y=uv0.y;
  float curtain=smoothstep(12.25,14.87,t);
  float valley=.075*sin(magic*.524);
  float horizon=.68-valley+.046*sin(x*4.-.84)+.037*noise(x*8.)+.012*noise(x*36.);
  vec3 sky=vec3(.002,.003,.011);
  if(y>horizon-.078){
    sky+=vec3(.004,.018,.076)*curtain*(1.-.9*smoothstep(.64,1.17,y));
    for(int j=0;j<2;j++){
      float layer=float(j);
      float p=x+.058*sin(7.*x+t*.21)+.014*cos(x*22.-t*.33)+layer*.63;
      float edge=.705-valley+.041*sin(6.*p+t*.38)+.056*noise(p*8.+t*.18)+.012*noise(p*46.);
      float dy=y-edge+layer*.036;
      float u=p+dy*(.08+.19*sin(x*5.+t*.32))+.013*t;
      float stripe=.28+.52*noise(u*70.)+.34*noise(u*180.);
      float glow=exp(-abs(dy)*10.)*smoothstep(-.018,.012,dy);
      float light=(glow+.24*exp(-abs(dy)*94.))*stripe*(.17+.83*noise(p*4.));
      sky+=mix(vec3(.007,.25,.255),vec3(.03,.07,.25),smoothstep(.02,.24,dy))*light*curtain*.76;
    }
    if(y<horizon-.026)sky*=1.-curtain*.72;
    if(y<horizon-.06+.019*sin(11.*x))sky*=1.-curtain;
  }
  vec2 grid=vec2(x,y)*109.;
  float n=hash(floor(grid));
  sky+=vec3(.64,.78,1.)*step(.992,n)*exp(-dot(fract(grid)-.5,fract(grid)-.5)*68.)*(.13+.09*cos(n*3097.+t));
  sky+=vec3(.004,.006,.017)*exp(-10.*x*x-6.*(y-.58)*(y-.58));
  gl_FragColor=vec4(sky,1.);
}`;
