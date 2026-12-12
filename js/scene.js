// 冰晶圣诞树 · 雪花点水、星尘成树与照片交互
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  THEMES, TREE_BASE_Y, TREE_HEIGHT, TREE_BASE_R,
  buildTreeSandPositions,
} from './config.js';
import {
  TREE_SAND_VERT, TREE_SAND_FRAG, createNeedleStarTexture,
} from './shaders.js';
import { createFrost, LAND } from './frost.js';
import { createAurora } from './aurora.js';
import { createStarEffects } from './effects.js';
import { createSantaSystem } from './santa.js';

const TREE_COUNT = 102000;
const PHOTO_SIZES = [0.64, 0.38, 0.54, 0.42, 0.60, 0.36, 0.48, 0.58, 0.40, 0.46];

const LEAD_END = LAND + 1.84;

export function createStarlightScene(container, onPhotoClick) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040b1e');
  scene.fog = new THREE.FogExp2('#040b1e', 0.011);
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 7.2, 30.2);
  camera.lookAt(0, 2.45, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.38, 0.78);
  composer.addPass(bloomPass);

  const root = new THREE.Group();
  scene.add(root);

  const starTex = createNeedleStarTexture();
  const effects = createStarEffects(root, scene, starTex);
  const santa = createSantaSystem(scene, null);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const frost = createFrost(scene, root, dpr);
  const shapes = buildTreeSandPositions(TREE_COUNT);
  const curPos = new Float32Array(shapes.tree);
  let targetPos = shapes.tree;
  const treeGeo = new THREE.BufferGeometry();
  treeGeo.setAttribute('position', new THREE.BufferAttribute(curPos, 3));
  treeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TREE_COUNT * 3), 3));
  const treeSizes = Float32Array.from({ length: TREE_COUNT }, (_, i) =>
    i % 193 === 0 ? 3.5 : .69 + Math.random() * .98
  );
  const treePhases = Float32Array.from({ length: TREE_COUNT }, () => Math.random() * Math.PI * 2);
  treeGeo.setAttribute('aSize', new THREE.BufferAttribute(treeSizes, 1));
  treeGeo.setAttribute('aPhase', new THREE.BufferAttribute(treePhases, 1));
  treeGeo.setAttribute('aBirth', new THREE.BufferAttribute(shapes.births, 1));
  treeGeo.setAttribute('aHeight', new THREE.BufferAttribute(shapes.heights, 1));
  treeGeo.setAttribute('aAccent', new THREE.BufferAttribute(shapes.isAccent, 1));

  const treeMat = new THREE.ShaderMaterial({
    vertexShader: TREE_SAND_VERT, fragmentShader: TREE_SAND_FRAG,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: dpr }, uGrow: { value: 0 }, uSweep: { value: 0 }, uBeat: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  });
  const treePoints = new THREE.Points(treeGeo, treeMat);
  treePoints.frustumCulled = false;
  root.add(treePoints);
  const aurora = createAurora(scene,root,treeGeo,dpr);
  const frostPositions = shapes.tree;
  let polar = false;
  aurora.enable(false);

  // 4. 动态满钻雪花相框小吊坠（支持 0 张空相册、文件夹自动扫图、网页随时多选追加）
  const photoGroup = new THREE.Group();
  root.add(photoGroup);
  let photoMeshes = [];
  let photos = [];
  const loader = new THREE.TextureLoader();
  let realFrameTex;
  let photosVisible = true;
  let hiddenPhotoIdx = -1;

  const FRAME_ASPECT = 622 / 878;
  function rebuildPhotos(newList) {
    // 清理旧挂件释放显存
    while (photoGroup.children.length) {
      const cg = photoGroup.children[0];
      cg.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (obj.material.map && obj.material.map !== realFrameTex) obj.material.map.dispose();
          obj.material.dispose();
        }
      });
      photoGroup.remove(cg);
    }
    photoMeshes = [];
    photos = Array.isArray(newList) ? newList : [];
    const total = photos.length;
    if (!total) return;
    realFrameTex ??= loader.load('./assets/diamond-frame.png', (t) => { t.colorSpace = THREE.SRGBColorSpace; });

    photos.forEach((item, idx) => {
      const t = total === 1 ? 0.45 : (0.08 + (idx / (total - 1)) * 0.78);
      const y = TREE_BASE_Y + t * TREE_HEIGHT;
      const r = (1 - t) * TREE_BASE_R + 0.44;
      const angle = idx * 2.39996 + 0.5;
      const baseSize = PHOTO_SIZES[idx % PHOTO_SIZES.length] * (1.12 - t * 0.28);

      const fh = baseSize * 1.38;
      const fw = fh * FRAME_ASPECT;
      const pw = fw * 0.765;
      const ph = fh * 0.745;
      const boxAsp = pw / ph;

      const cardGroup = new THREE.Group();
      cardGroup.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      cardGroup.scale.setScalar(introTime >= LEAD_END ? 1.0 : 0.001);

      const rimMat = new THREE.MeshBasicMaterial({ map: realFrameTex, transparent: true, alphaTest: 0.03, depthWrite: false });
      const rimMesh = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), rimMat);
      rimMesh.position.z = 0.014;

      const picMat = new THREE.MeshBasicMaterial({ color: 0xdddddd });
      const picMesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), picMat);
      picMesh.position.set(0, -fh * 0.058, 0.004);
      picMesh.userData = { photoIndex: idx, item };
      rimMesh.userData = { photoIndex: idx, item };
      cardGroup.add(picMesh, rimMesh);

      const applyTex = (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const img = tex.image;
        if (img?.width && img?.height) {
          const imgAsp = img.width / img.height;
          if (imgAsp > boxAsp) {
            tex.repeat.set(boxAsp / imgAsp, 1);
            tex.offset.set((1 - boxAsp / imgAsp) / 2, 0);
          } else {
            tex.repeat.set(1, imgAsp / boxAsp);
            tex.offset.set(0, (1 - imgAsp / boxAsp) / 2);
          }
        }
        picMat.color.setRGB(0.92, 0.92, 0.92);
        picMat.map = tex;
        picMat.needsUpdate = true;
      };
      loader.load(item.url, applyTex, undefined, () => {
        if (item.fallbackUrl) loader.load(item.fallbackUrl, applyTex);
      });

      const nebAng = idx * 2.39996, nebR = 6.8 + (idx % 3) * 2.0;
      cardGroup.userData = {
        heightNorm: t,
        tilt: ((idx % 5) - 2) * 0.045,
        treePos: cardGroup.position.clone(),
        nebulaPos: new THREE.Vector3(Math.cos(nebAng) * nebR, -1.5 + t * 9.5, Math.sin(nebAng) * nebR),
      };
      photoGroup.add(cardGroup);
      photoMeshes.push(picMesh, rimMesh);
    });
  }

  // 主题、形态与开场导演状态机
  let activeTheme = 'silver', activeShape = 'tree', introTime = 0, introLandedBurst = false;
  let morphTime = 0;

  function setStyle(style) {
    polar = style === 'aurora';
    document.body.dataset.style = polar ? 'aurora' : 'frost';
    shapes.tree = polar ? aurora.positions : frostPositions;
    frost.enable(!polar);
    aurora.enable(polar);
    replayIntro();
  }

  function replayIntro() {
    aurora.reset();
    introTime = 0;
    introLandedBurst = false;
    treeMat.uniforms.uGrow.value = 0;
    treeMat.uniforms.uSweep.value = 0;
    ctrl.rotY = ctrl.targetRotY = 0;
    ctrl.rotX = ctrl.targetRotX = 0.02;
    ctrl.zoom = ctrl.targetZoom = 30.2;
    effects.resetTrail();
    photoGroup.children.forEach((cg) => cg.scale.setScalar(0.001));
    activeShape = 'tree';
    targetPos = shapes.tree;
    curPos.set(shapes.tree);
    treeGeo.attributes.position.needsUpdate = true;
    morphTime = 0;
  }

  function setTheme(key) {
    if (!THEMES[key]) return;
    activeTheme = key;
    const th = THEMES[key];
    document.documentElement.style.setProperty('--bg-top', th.bgTop);
    document.documentElement.style.setProperty('--bg-mid', th.bgMid);
    document.documentElement.style.setProperty('--bg-bot', th.bgBot);
    document.documentElement.style.setProperty('--accent', th.accent);
    document.documentElement.style.setProperty('--title-glow', th.titleGlow);
    const arcStop = document.getElementById('arcStopMid');
    if (arcStop) arcStop.setAttribute('stop-color', th.accent);
    scene.background.set(th.sceneBg);
    scene.fog.color.set(th.sceneBg);

    frost.setTheme(th);
    aurora.setTheme(th);
    santa.setTheme(th);
    effects.setEffectTheme(key, th);

    const tc = new THREE.Color();
    const colAttr = treeGeo.attributes.color;
    for (let i = 0; i < TREE_COUNT; i++) {
      tc.set(th.treeColors[i % th.treeColors.length]);
      colAttr.setXYZ(i, tc.r, tc.g, tc.b);
    }
    colAttr.needsUpdate = true;

  }

  function setShape(key) {
    if (!shapes[key]) return;
    activeShape = key;
    targetPos = shapes[key];
    const isTree = key === 'tree';
    morphTime = 2.25;
    if (!isTree && introTime < (polar?20.5:LEAD_END)) {
      introTime = polar?20.5:LEAD_END + 1.5;
      treeMat.uniforms.uGrow.value = 1;
      introLandedBurst = true;
    }
  }

  function setPhotosVisible(v) { photosVisible = v; photoGroup.visible = v; }
  function setPhotoHiddenIndex(idx) { hiddenPhotoIdx = idx; }

  // 算出树上第 idx 张照片在屏幕中心坐标系下的实时偏移像素（供 360° 旋飞出入使用）
  const projVec = new THREE.Vector3();
  function getPhotoScreenOffset(idx) {
    const cg = photoGroup.children[idx];
    if (!cg) return { dx: 0, dy: 80 };
    root.updateMatrixWorld();
    cg.getWorldPosition(projVec);
    projVec.project(camera);
    return {
      dx: projVec.x * (window.innerWidth * 0.5),
      dy: -projVec.y * (window.innerHeight * 0.5),
    };
  }

  const ctrl = {
    rotY: 0, rotX: 0.02, targetRotY: 0, targetRotX: 0.02,
    zoom: 30.2, targetZoom: 30.2, autoSpin: true,
    beat: 0, bass: 0, mid: 0, treble: 0,
  };
  setTheme('silver');
  replayIntro();
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function hitTestPhoto(clientX, clientY) {
    if (!photosVisible) return false;
    pointer.x = (clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(photoMeshes, false);
    if (hits.length && hits[0].object.userData.photoIndex !== undefined) {
      onPhotoClick(hits[0].object.userData.photoIndex);
      return true;
    }
    return false;
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  const invRootQuat = new THREE.Quaternion();
  const clock = new THREE.Clock();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let spinAngle = 0;

  function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    if(document.hidden) return;
    const dt = Math.min(delta, 0.05);
    const elapsed = clock.elapsedTime;
    introTime += Math.min(delta, 0.4);
    if(reduced.matches) introTime = Math.max(introTime, polar?20.5:10.5);

    treeMat.uniforms.uTime.value = elapsed;
    treeMat.uniforms.uBeat.value = ctrl.beat;
    const isTree = activeShape==='tree';
    const grow = polar ? THREE.MathUtils.clamp((introTime-4.7)/5,0,1) :
      THREE.MathUtils.clamp((introTime-LAND)/(LEAD_END-LAND),0,1);
    treeMat.uniforms.uGrow.value = grow;
    treeMat.uniforms.uSweep.value = 1.2 * grow;
    treePoints.material = polar && isTree ? aurora.material : treeMat;
    treePoints.visible = polar || grow > 0;
    if (!polar && introTime >= LAND && !introLandedBurst && isTree && !reduced.matches) {
      introLandedBurst = true;
      effects.emitSparkBurst(0, TREE_BASE_Y + TREE_HEIGHT + 1.32, 0, 220, 2.25, 0.5);
    }

    // 缓缓优雅自转
    if(introTime<=LEAD_END) spinAngle=0;
    if (ctrl.autoSpin && !reduced.matches && introTime > LEAD_END && !(polar && isTree)) spinAngle += dt * .084;
    ctrl.rotY += (ctrl.targetRotY - ctrl.rotY) * 0.08;
    ctrl.rotX += (ctrl.targetRotX - ctrl.rotX) * 0.08;
    ctrl.zoom += (ctrl.targetZoom - ctrl.zoom) * 0.08;
    root.rotation.set(ctrl.rotX, ctrl.rotY+spinAngle, 0);
    let magic=false;
    if (polar) {
      const wide = camera.aspect > 1.4;
      const fit = Math.max(wide?27.4:34.6,17.7/camera.aspect);
      const mid = wide ? 2.52 : 2.03-fit*.039;
      camera.position.z=ctrl.zoom*fit/30.2;
      camera.position.y=mid+.043*camera.position.z;
      camera.lookAt(0,mid,0);
      camera.updateMatrixWorld();
      magic=aurora.update(introTime,camera,isTree,ctrl.beat);
    } else {
      frost.update(reduced.matches?10.5:introTime,camera.aspect,isTree,ctrl.beat,spinAngle);
      camera.position.z = ctrl.zoom * Math.max(1, .765/camera.aspect);
      camera.position.y = 1.75 + 0.115*camera.position.z;
      camera.lookAt(0, 1.75, 0);
    }

    invRootQuat.copy(root.quaternion).invert();

    const posArr = treeGeo.attributes.position.array;
    const speed = Math.min(1, dt * 3.6);
    if (morphTime > 0) {
      morphTime -= dt;
      if (morphTime <= 0) posArr.set(targetPos);
      else for (let i = 0; i < posArr.length; i++) posArr[i] += (targetPos[i] - posArr[i]) * speed;
      treeGeo.attributes.position.needsUpdate = true;
    }

    const targetPhotoScale = activeShape === 'tree' ? 1.0 : 2.15;
    photoGroup.children.forEach((cg, idx) => {
      const dst = activeShape === 'tree' ? cg.userData.treePos : cg.userData.nebulaPos;
      cg.position.lerp(dst, speed * 0.9);
      cg.position.y += Math.sin(elapsed * 1.3 + idx) * 0.0016;
      const threshold = polar ? 1-cg.userData.heightNorm : cg.userData.heightNorm;
      const shouldShow = !magic && grow >= threshold && idx !== hiddenPhotoIdx;
      const goal = shouldShow ? targetPhotoScale : 0.001;
      cg.scale.setScalar(THREE.MathUtils.lerp(cg.scale.x, goal, Math.min(1, dt * 6.0)));
      cg.quaternion.copy(invRootQuat).multiply(camera.quaternion);
      cg.rotateZ(cg.userData.tilt + Math.sin(elapsed * 1.1 + idx) * 0.03);
    });

    santa.update(dt, elapsed);
    effects.updateTransients(dt, elapsed);
    composer.render();
  }
  animate();

  return {
    setStyle, setTheme, setShape, setPhotosVisible, setPhotoHiddenIndex, getPhotoScreenOffset, replayIntro, rebuildPhotos,
    triggerDiamondRain: () => effects.triggerDiamondRain(8.0),
    triggerSanta: () => santa.launchSanta(),
    spawnFirework: () => effects.spawnFirework(),
    launchWishStar: () => effects.launchWishStar(activeTheme),
    hitTestPhoto, ctrl,
    get photos() { return photos; },
  };
}
