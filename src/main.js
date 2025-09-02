import * as THREE from 'three';
import { Noise } from 'noisejs';

const noise = new Noise();

let scene, camera, renderer;
const lines = [];
let lineCount = 45;

// 🔧 control the gap between dots (in pixels)
let dotSpacing = 6;

// (optional) control dot size here too
let dotSize = 1.7;

let width = window.innerWidth;
let height = window.innerHeight;

let sharedTopY = height / 1.5;
let sharedBottomY = -height / 1.5;
let maxDist = height / 0.5;

init();
animate();

function init() {
  scene = new THREE.Scene();

  camera = new THREE.OrthographicCamera(
    -width / 2, width / 2,
    height / 2, -height / 2,
    1, 1000
  );
  camera.position.z = 1;

  renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('canvas'),
    antialias: true,
    alpha: true
  });
  renderer.setSize(width, height);
  renderer.autoClearColor = false;
  renderer.setClearColor(0x000000, 0.00);

  const material = new THREE.PointsMaterial({
    color: 0x6C6F7C,
    size: dotSize,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.4,
    map: createCircleTexture(),
    alphaTest: 0.1,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  for (let i = 0; i < lineCount; i++) {
    const geometry = new THREE.BufferGeometry();
    // placeholder; we’ll resize per frame based on spacing
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    const points = new THREE.Points(geometry, material.clone());
    points.userData.index = i;
    lines.push(points);
    scene.add(points);
  }

  window.addEventListener('resize', onWindowResize);
}

function createCircleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function onWindowResize() {
  width = window.innerWidth;
  height = window.innerHeight;

  sharedTopY = height / 1.5;
  sharedBottomY = -height / 1.5;
  maxDist = height / 0.5;

  camera.left = -width / 2;
  camera.right = width / 2;
  camera.top = height / 2;
  camera.bottom = -height / 2;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
}

function animate(time) {
  requestAnimationFrame(animate);
  const t = time * 0.00032;

  renderer.clearColor();

  lines.forEach((points, lineIndex) => {
    const baseX = 0;
    const amplitude = 100 + lineIndex * 15;

    const phaseShift = lineIndex * 0.2;
    const horizontalOffset = Math.sin(t * 2 + phaseShift) * 12;
    const verticalJitter = Math.sin(t * 1.5 + phaseShift) * 5;

    // keep it VERTICAL (bottom → top)
    const p0 = new THREE.Vector3(baseX + horizontalOffset, sharedBottomY + verticalJitter, 0);
    const p4 = new THREE.Vector3(baseX + horizontalOffset, sharedTopY + verticalJitter, 0);

    const midPoints = [];
    for (let j = 0; j < 3; j++) {
      let y = sharedBottomY + ((j + 1) / 4) * (sharedTopY - sharedBottomY) + verticalJitter;
      let x = baseX + horizontalOffset + noise.perlin2(j * (0.4 + lineIndex * 0.05), t + lineIndex * 0.07) * amplitude;
      midPoints.push(new THREE.Vector3(x, y, 0));
    }

    const curve = new THREE.CatmullRomCurve3([p0, ...midPoints, p4]);

    // 🔑 spacing-based sampling
    const curveLength = curve.getLength();
    const pointCount = Math.max(2, Math.floor(curveLength / dotSpacing)); // at least 2 points
    const curvePoints = curve.getSpacedPoints(pointCount);

    // resize buffer if needed
    const attr = points.geometry.getAttribute('position');
    if (!attr || attr.count !== curvePoints.length) {
      points.geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(curvePoints.length * 3), 3)
      );
    }
    const positions = points.geometry.attributes.position.array;

    for (let j = 0; j < curvePoints.length; j++) {
      const p = curvePoints[j];
      const idx = j * 3;
      positions[idx] = p.x;
      positions[idx + 1] = p.y;
      positions[idx + 2] = 0;
    }

    points.geometry.attributes.position.needsUpdate = true;

    const centerIndex = Math.floor(curvePoints.length / 2);
    const cy = curvePoints[centerIndex].y;
    const distToCenter = Math.abs(cy);
    const fade = 1.0 - Math.min(distToCenter / maxDist, 1);

    points.material.opacity = 0.15 + 0.35 * Math.sin(t * 4 + lineIndex * 0.4) * fade;
  });

  renderer.render(scene, camera);
}
