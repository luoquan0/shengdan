import * as THREE from 'three';
import { TREE_BASE_Y, TREE_HEIGHT, TREE_BASE_R } from './config.js';

export const LAND = 4.82;
const LEFT = .44, RIGHT = 1.35, LIFT = 2.16;
const TWOPI = 2 * Math.PI;
const tip = TREE_BASE_Y + TREE_HEIGHT + 1.32;
const sat = n => Math.min(1, Math.max(0, n));
const ease = t => t*t*(3-2*t);
const v = () => new THREE.Vector3();

// 由同一条空间轨迹采样领航雪花、余辉和最终留在树上的灯丝。
function spiral(t, out) {
  const a = TWOPI * (4.72*t + .014);
  const r = (1-t) * TREE_BASE_R * 1.085;
  const level = TREE_BASE_Y + 1.03;
  return out.set(Math.cos(a)*r, level + (tip-level)*t, Math.sin(a)*r*.51);
}

function flight(time, out, fit) {
  const end = spiral(0, out);
  const width = Math.min(1, Math.max(.56,fit/1.56));
  if (time < LEFT) {
    const t = Math.max(-.23,time/LEFT);
    return out.set((-24 + 15*t)*width, 6.48+4.2*t-11.7*t*t, 5);
  }
  if (time < RIGHT) {
    const t = (time-LEFT)/(RIGHT-LEFT);
    return out.set((-9 + 17*t + 3.42*Math.sin(t*Math.PI))*width,
      -1.02 + 26.5*t*(1-t) - 1.84*t, 5-3.8*t);
  }
  if (time < LIFT) {
    const t = (time-RIGHT)/(LIFT-RIGHT);
    return out.set(8*width+(end.x-8*width)*ease(t)-6.65*width*Math.sin(Math.PI*t)**2,
      -2.86+(end.y+2.86)*t-1.87*Math.sin(Math.PI*t), 1.2+(end.z-1.2)*t);
  }
  const u = sat((time-LIFT)/(LAND-LIFT));
  return spiral(.9*u+.1*ease(u), out);
}

function flakeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256,256);
  const halo = g.createRadialGradient(0,0,1,0,0,248);
  halo.addColorStop(0,'#fff'); halo.addColorStop(.19,'#edffffed');
  halo.addColorStop(.39,'#c4f4ff0a'); halo.addColorStop(.75,'#83cbff00');
  g.fillStyle=halo; g.fillRect(-256,-256,512,512);
  g.strokeStyle='#effdff';g.fillStyle='#fff';g.shadowColor='#99e4ff';
  g.shadowBlur=4;g.lineCap='round';g.lineJoin='round';
  for(let i=0;i<6;i++){
    g.rotate(Math.PI/3);
    g.lineWidth=9;g.beginPath();g.moveTo(0,0);g.lineTo(0,-198);g.stroke();
    for(const s of [-1,1]){
      for(let j=0;j<7;j++){
        const y=30+j*23, w=43-j*5.3;
        g.lineWidth=6.8-j*.43;
        g.beginPath();g.moveTo(0,-y);g.lineTo(s*w,-y-w*.86);g.stroke();
        if(j<4){
          g.lineWidth=3.5;
          g.beginPath();g.moveTo(s*w*.57,-y-w*.48);
          g.lineTo(s*w*.64,-y-w*.93);g.stroke();
        }
      }
    }
    g.beginPath();g.arc(0,-199,5,0,TWOPI);g.fill();
    g.beginPath();g.moveTo(0,-78);g.lineTo(29,-46);g.lineTo(0,-18);g.lineTo(-29,-46);g.closePath();g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const blend = {transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};
function snowfall(scene, uniforms) {
  const geo = new THREE.BufferGeometry();
  const data = Float32Array.from({length:(innerWidth<640?1700:4250)*3}, Math.random);
  geo.setAttribute('position',new THREE.BufferAttribute(data,3));
  const material = new THREE.ShaderMaterial({...blend, uniforms,
    vertexShader:`
      uniform float seconds, density;
      varying float alpha;
      void main(){
        float z=position.z, p=position.x*86.;
        float age=max(0.,seconds-${LAND});
        float burst=smoothstep(0.,.32,age);
        float farLayer=step(.59,z);
        float y=fract(position.y-seconds*.002);
        float fall=fract(position.y-age*(.025+.082*z*z));
        float x=position.x+.008*sin(seconds*.56+p);
        y=mix(fall,y,farLayer);
        gl_Position=vec4(vec2(x,y)*2.-1.,.99,1.);
        gl_PointSize=max(1.,(.78+1.24*z+burst*3.5*pow(fract(p*17.),36.))*density);
        alpha=(.1+.9*pow(.5+.5*sin(p+seconds*1.7),2.))*
          mix(burst*(.49+.37*exp(-age*.72)),.14+.08*burst,farLayer);
      }`,
    fragmentShader:`uniform vec3 tint;varying float alpha;
      void main(){gl_FragColor=vec4(mix(tint,vec3(1.),.62),alpha);}`
  });
  const obj=new THREE.Points(geo,material);
  obj.frustumCulled=false;scene.add(obj);
  return obj;
}

function makeCrownBurst(root,uniforms){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(Float32Array.from({length:6500*3},Math.random),3));
  const burst=new THREE.Points(geometry,new THREE.ShaderMaterial({...blend,uniforms,
    vertexShader:`uniform float seconds,density; varying float alpha;
      void main(){
        float t=max(0.,seconds-${LAND}), a=position.x*6.283185;
        float spread=(1.-exp(-2.65*t))*(1.+19.*sqrt(position.y));
        vec3 p=vec3(cos(a)*spread,${tip.toFixed(2)}+sin(a)*spread*(.18+.45*position.z)+position.z*2.-t*t*(.5+1.7*position.z),0.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=density*(.7+1.4*position.z+2.*pow(position.y,12.));
        alpha=smoothstep(0.,.16,t)*(1.-smoothstep(.47,3.62,t))*(.18+.71*position.z)*(1.-smoothstep(.74,1.,position.y));
      }`,
    fragmentShader:`uniform vec3 tint; varying float alpha;
      void main(){gl_FragColor=vec4(mix(tint,vec3(1.),.52),alpha);}`
  }));
  burst.frustumCulled=false;root.add(burst);
  return t=>burst.visible=t>=LAND&&t<LAND+3.62;
}

function makeRipple(root,uniforms,when,tilt){
  const group = new THREE.Group();root.add(group);
  const material = new THREE.ShaderMaterial({...blend,uniforms:{...uniforms,when:{value:when}},
    vertexShader:`varying vec2 st;
      void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float seconds,when;uniform vec3 tint;varying vec2 st;
      void main(){
        float t=seconds-when,r=length(st);
        float a=.94*(1.-exp(-3.42*t));
        float d=abs(r-a);
        float bright=exp(-d*46.)*3.1+exp(-d*20.)*.27;
        bright+=exp(-abs(r-a*.63)*55.)*1.17+exp(-abs(r-a*.31)*56.)*.48;
        bright+=exp(-r*4.2)*.42+exp(-r*r*25.)*exp(-t*24.)*1.85;
        gl_FragColor=vec4(tint*bright,(1.-smoothstep(.19,1.17,t))*(1.-smoothstep(.91,.999,r)));
      }`
  });
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(10.65,10.65),material);
  pool.rotation.x=-1.478;group.rotation.z=tilt;group.add(pool);
  const sparks = new THREE.BufferGeometry();
  sparks.setAttribute('position',new THREE.BufferAttribute(Float32Array.from({length:245*3},Math.random),3));
  const dust = new THREE.Points(sparks,new THREE.ShaderMaterial({...blend,uniforms:material.uniforms,
    vertexShader:`uniform float seconds,when,density;varying float fade;
      void main(){
        float t=seconds-when,w=position.x*6.2832;
        float radius=(.45+position.y*4.5)*sqrt(t);
        vec3 p=vec3(cos(w)*radius,t*(3.+position.z*9.-16.*t),sin(w)*radius);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=density*(1.2+3.*position.z);
        fade=(1.-smoothstep(.22,.74,t))*smoothstep(-.14,0.,p.y);
      }`,
    fragmentShader:`uniform vec3 tint;varying float fade;void main(){gl_FragColor=vec4(tint*1.6,fade);}`
  }));
  group.add(dust);
  return (time,fit)=>{
    group.visible=time>=when&&time<when+1.22;
    if(group.visible)flight(when,group.position,fit);
  };
}

function createTail(group, uniforms) {
  const count=300, strands=5, points=720;
  const position=v(), samples=Array.from({length:count},v);
  const lines=[];
  for(let s=0;s<strands;s++){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
    const colors=new Float32Array(count*3);
    for(let j=0;j<count;j++) colors.fill((1-j/count)**1.8,3*j,3*j+3);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    const line=new THREE.Line(geo,new THREE.LineBasicMaterial({...blend,vertexColors:true,opacity:s===0?.28:.13}));
    line.frustumCulled=false;group.add(line);lines.push(line);
  }
  const dustGeo=new THREE.BufferGeometry();
  const dustPos=new THREE.BufferAttribute(new Float32Array(points*3),3);
  dustGeo.setAttribute('position',dustPos);
  const seeds=Float32Array.from({length:points*3},Math.random);
  dustGeo.setAttribute('randoms',new THREE.BufferAttribute(seeds,3));
  const dust=new THREE.Points(dustGeo,new THREE.ShaderMaterial({...blend,uniforms,
    vertexShader:`attribute vec3 randoms; uniform float density,seconds; varying float alpha;
      void main(){
        vec3 p=position;
        p.xy+=(randoms.yz-.5)*(.12+randoms.x*1.3);
        p.y-=randoms.x*randoms.x*.36;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=density*(.85+2.1*pow(randoms.z,4.));
        alpha=(1.-randoms.x)*(.41+.36*sin(seconds*10.+randoms.y*43.));
      }`,
    fragmentShader:`varying float alpha;uniform vec3 tint;void main(){gl_FragColor=vec4(tint*1.6,alpha);}`
  }));
  dust.frustumCulled=false;group.add(dust);
  return (time,fit)=>{
    group.visible=time<LAND+.8;
    if(!group.visible)return;
    for(let j=0;j<count;j++) {
      const u=j/(count-1);
      flight(time-u*(.92+.62*ease(sat((time-LIFT)/.9))),samples[j],fit);
      for(let s=0;s<strands;s++){
        const a=1.257*s+u*9-time*3, r=s===0?0:.35*Math.sqrt(u);
        position.copy(samples[j]);position.x+=r*Math.cos(a);position.y+=r*Math.sin(a);
        lines[s].geometry.attributes.position.setXYZ(j,position.x,position.y,position.z);
      }
    }
    lines.forEach(line=>{
      line.geometry.attributes.position.needsUpdate=true;
      line.material.color.copy(uniforms.tint.value).multiplyScalar(1-sat((time-LAND)/.8));
    });
    for(let i=0;i<points;i++){
      const p=samples[Math.floor(seeds[i*3]*count)];
      dustPos.setXYZ(i,p.x,p.y,p.z);
    }
    dustPos.needsUpdate=true;
  };
}

export function createFrost(scene, root, dpr) {
  const group=new THREE.Group(); root.add(group);
  const uniforms={seconds:{value:0},tint:{value:new THREE.Color()},density:{value:dpr}};
  const flake=new THREE.Sprite(new THREE.SpriteMaterial({...blend,map:flakeTexture()}));
  const tail=new THREE.Group();
  group.add(flake,tail);
  const trail=createTail(tail,uniforms);
  const impacts=[makeRipple(group,uniforms,LEFT,.095),makeRipple(group,uniforms,RIGHT,-.09)];
  const burst=makeCrownBurst(group,uniforms);
  const snow=snowfall(scene,uniforms);
  const path = new THREE.CatmullRomCurve3(Array.from({length:481},(_,i)=>spiral(i/480,v())));
  const threads=[.023,.056,.126].map((width,i)=>{
    const mat=new THREE.MeshBasicMaterial({...blend,opacity:0});
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(path,640,width,6,false),mat);
    mesh.userData.strength=[1.18,.086,.012][i];group.add(mesh);return mesh;
  });
  const foot=new THREE.Mesh(new THREE.PlaneGeometry(8.2,8.2),new THREE.ShaderMaterial({
    ...blend,uniforms,
    vertexShader:`varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform float seconds;uniform vec3 tint;
      void main(){float r=length(st);float s=exp(-r*r*6.)*.21+exp(-r*r*18.)*.09;
        gl_FragColor=vec4(tint*s,smoothstep(4.86,5.46,seconds));}`
  }));
  foot.position.y=TREE_BASE_Y-1.06;foot.rotation.x=-1.538;group.add(foot);
  const greeting=document.getElementById('greeting');
  const dedication=document.getElementById('dedication');
  const reveal=(el,t)=>el.style.clipPath=`inset(0 ${(1-sat(t))*100}% 0 0)`;
  return {
    enable(value){ snow.visible=group.visible=value; },
    setTheme(th){
      uniforms.tint.value.set(th.accent).lerp(new THREE.Color(0xffffff),.26);
      flake.material.color.set(th.starTint);
      threads.forEach(m=>m.material.color.copy(uniforms.tint.value));
    },
    update(time,aspect,isTree,beat,spinAngle){
      group.visible=isTree;
      uniforms.seconds.value=time;
      reveal(greeting,isTree?(time-6.27)/2.67:0);
      reveal(dedication,isTree?(time-8.83)/1.42:0);
      if(!isTree)return;
      // 横向跟拍两次弹跳，镜头随后退回树的中轴。
      const fit=Math.min(1,Math.max(.56,aspect/1.56));
      group.position.x=fit*(12-13.6*ease(sat((time-.32)/.89))+1.6*ease(sat((time-1.23)/.71)));
      group.position.y=.76*ease(sat((time-1.72)/.69))*(1-ease(sat((time-2.45)/2)));
      group.rotation.y=-spinAngle;
      flight(time,flake.position,aspect);
      const spin=sat(time/LAND);
      flake.material.rotation=(1-spin)**1.5*9.25+.024*Math.sin(time*1.5);
      const pop=Math.exp(-(((time-LAND)*5)**2));
      const diameter=2.22+2.05*(1-ease(sat((time-1.05)/.67)))+1.36*ease(sat((time-4.44)/.46))+.72*pop+.1*beat;
      const flip=.36+.64*Math.abs(Math.cos((time-.94)*3.34));
      flake.scale.set(diameter*(flip+(1-flip)*ease(sat((time-4.24)/.54))),diameter,1);
      trail(time,aspect);
      burst(time);
      impacts.forEach(update=>update(time,aspect));
      threads.forEach(mesh=>{
        mesh.material.opacity=mesh.userData.strength*ease(sat((time-4.72)/.58))*(1+.1*beat);
        mesh.visible=mesh.material.opacity>.0001;
      });
    }
  };
}
