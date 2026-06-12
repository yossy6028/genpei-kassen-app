// 3D日本地図エンジン（Three.js）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import JAPAN_GEO from './japan-data.js';

const SCALE = 6;
const LON0 = 136, LAT0 = 36;
const LAND_DEPTH = 0.7;

const COLOR = {
  ocean: 0x16324f,
  landTop: [0x7da87b, 0x86b184, 0x90b88d, 0x9cc098],
  landSide: 0x4f6e4e,
  genji: 0xf5f5f0,
  heishi: 0xd4342a,
  gold: 0xc9a227,
};

export function project(lon, lat) {
  return {
    x: (lon - LON0) * SCALE * 0.82,
    z: -(lat - LAT0) * SCALE,
  };
}

export class GenpeiMap {
  constructor(container) {
    this.container = container;
    this.tweens = [];
    this.animated = [];     // 毎フレーム更新するオブジェクト
    this.eventGroup = null; // 現在のイベント演出
    this.clock = new THREE.Clock();

    this._initScene();
    this._buildOcean();
    this._buildJapan();
    this._animate();
    window.addEventListener('resize', () => this._onResize());
  }

  _initScene() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1b2e);
    this.scene.fog = new THREE.Fog(0x0d1b2e, 120, 320);

    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    this.camera.position.set(0, 70, 75);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 200;

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const sun = new THREE.DirectionalLight(0xfff3d6, 1.6);
    sun.position.set(-40, 80, 40);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0x88aaff, 0.5);
    fill.position.set(50, 30, -50);
    this.scene.add(fill);
  }

  _buildOcean() {
    const geo = new THREE.PlaneGeometry(600, 600);
    const mat = new THREE.MeshStandardMaterial({
      color: COLOR.ocean, roughness: 0.6, metalness: 0.2,
    });
    const ocean = new THREE.Mesh(geo, mat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.05;
    this.scene.add(ocean);
  }

  _buildJapan() {
    const group = new THREE.Group();
    JAPAN_GEO.features.forEach((feat, fi) => {
      const topColor = COLOR.landTop[fi % COLOR.landTop.length];
      const matTop = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.85 });
      const matSide = new THREE.MeshStandardMaterial({ color: COLOR.landSide, roughness: 0.9 });

      feat.geometry.coordinates.forEach(poly => {
        const ring = poly[0];
        const shape = new THREE.Shape();
        ring.forEach(([lon, lat], i) => {
          const x = (lon - LON0) * SCALE * 0.82;
          const y = (lat - LAT0) * SCALE; // rotateX(-90°)後に world z = -y となる
          if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
        });
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: LAND_DEPTH, bevelEnabled: false,
        });
        geo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, [matTop, matSide]);
        group.add(mesh);
      });
    });
    this.scene.add(group);
  }

  // ===== ラベルスプライト =====
  _makeLabel(text, opts = {}) {
    const { bg = 'rgba(43,37,32,0.88)', fg = '#fdf8ee', size = 44, scale = 1 } = opts;
    const pad = 26;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = `bold ${size}px "Hiragino Maru Gothic ProN", sans-serif`;
    const tw = ctx.measureText(text).width;
    canvas.width = Math.ceil(tw + pad * 2);
    canvas.height = size + pad * 1.4;
    const c2 = canvas.getContext('2d');
    const r = 18;
    c2.fillStyle = bg;
    c2.beginPath();
    c2.roundRect(0, 0, canvas.width, canvas.height, r);
    c2.fill();
    c2.font = `bold ${size}px "Hiragino Maru Gothic ProN", sans-serif`;
    c2.fillStyle = fg;
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    const aspect = canvas.width / canvas.height;
    sprite.scale.set(3.2 * aspect * scale, 3.2 * scale, 1);
    return sprite;
  }

  // ===== 旗（源氏=白 / 平氏=赤） =====
  _makeFlag(side) {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5a4632 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.2, 6), poleMat);
    pole.position.y = 2.1;
    g.add(pole);
    const color = side === 'genji' ? COLOR.genji : COLOR.heishi;
    const flagMat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.7 });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.3, 8, 1), flagMat);
    flag.position.set(1.05, 3.4, 0);
    g.add(flag);
    // はためきアニメ
    const base = flag.geometry.attributes.position.array.slice();
    this.animated.push({
      obj: g,
      update: (t) => {
        const pos = flag.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3];
          pos.setZ(i, Math.sin(t * 5 + x * 2.2) * 0.13 * (x + 1.0));
        }
        pos.needsUpdate = true;
      },
    });
    return g;
  }

  // ===== 戦闘マーカー（パルスするリング＋剣マーク） =====
  _makeBattleMarker() {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffb347, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.35, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xff6a00, transparent: true, opacity: 0.35, side: THREE.DoubleSide,
    });
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.06;
    g.add(glow);

    const swords = this._makeLabel('⚔️', { bg: 'rgba(0,0,0,0)', size: 64, scale: 0.9 });
    swords.position.y = 1.4;
    g.add(swords);

    this.animated.push({
      obj: g,
      update: (t) => {
        const s = 1 + Math.sin(t * 3.2) * 0.28;
        ring.scale.set(s, s, 1);
        ringMat.opacity = 0.55 + Math.sin(t * 3.2) * 0.35;
        swords.position.y = 1.4 + Math.sin(t * 2.0) * 0.15;
      },
    });
    return g;
  }

  // ===== 軍勢移動の矢印（アーチ状チューブ＋進む光点） =====
  _makeMoveArc(move, placeLabel) {
    const a = project(...move.from);
    const b = project(...move.to);
    const va = new THREE.Vector3(a.x, LAND_DEPTH + 0.3, a.z);
    const vb = new THREE.Vector3(b.x, LAND_DEPTH + 0.3, b.z);
    const dist = va.distanceTo(vb);
    const mid = va.clone().lerp(vb, 0.5);
    mid.y += Math.max(1.5, dist * 0.22);
    const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);

    const g = new THREE.Group();
    const color = move.side === 'genji' ? 0xffffff : 0xff4433;

    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 40, 0.1, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })
    );
    g.add(tube);

    // 矢じり（終点）
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 1.0, 8),
      new THREE.MeshBasicMaterial({ color })
    );
    const tangent = curve.getTangent(1);
    head.position.copy(vb);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent.normalize());
    g.add(head);

    // 進む光の玉
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 12),
      new THREE.MeshBasicMaterial({ color: move.side === 'genji' ? 0xfffbe8 : 0xff8877 })
    );
    g.add(orb);

    // 移動ラベル（placeLabel が重なりを避けて配置する）
    if (move.label) {
      const label = this._makeLabel(move.label, {
        bg: move.side === 'genji' ? 'rgba(245,245,240,0.92)' : 'rgba(212,52,42,0.92)',
        fg: move.side === 'genji' ? '#333' : '#fff',
        size: 38, scale: 0.45,
      });
      placeLabel(label, mid.clone().add(new THREE.Vector3(0, 1.3, 0)));
      g.add(label);
    }

    this.animated.push({
      obj: g,
      update: (t) => {
        const u = (t * 0.35) % 1;
        orb.position.copy(curve.getPoint(u));
      },
    });
    return g;
  }

  // ===== イベント表示 =====
  showEvent(ev) {
    // 前の演出を消す
    if (this.eventGroup) {
      this.scene.remove(this.eventGroup);
      this.animated = this.animated.filter(a => {
        let p = a.obj;
        while (p) { if (p === this.eventGroup) return false; p = p.parent; }
        return true;
      });
      this.eventGroup.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      });
    }

    const g = new THREE.Group();
    const p = project(...ev.loc);

    // ラベル同士が重ならないように、近接するものは上へずらして配置する
    const placed = [];
    const placeLabel = (sprite, basePos) => {
      const pos = basePos.clone();
      let bumped = true;
      while (bumped) {
        bumped = false;
        for (const q of placed) {
          const dh = Math.hypot(pos.x - q.x, pos.z - q.z);
          if (dh < 9.5 && Math.abs(pos.y - q.y) < 2.1) {
            pos.y = q.y + 2.2;
            bumped = true;
          }
        }
      }
      sprite.position.copy(pos);
      placed.push(pos);
    };

    // 戦闘マーカー（⚔️スプライトの位置も回避対象にする）
    const marker = this._makeBattleMarker();
    marker.position.set(p.x, LAND_DEPTH + 0.05, p.z);
    g.add(marker);
    placed.push(new THREE.Vector3(p.x, LAND_DEPTH + 1.5, p.z));

    // 地名ラベル
    const label = this._makeLabel(`${ev.year}年 ${ev.title}`, { size: 46, scale: 0.55 });
    placeLabel(label, new THREE.Vector3(p.x, LAND_DEPTH + 4.6, p.z));
    g.add(label);

    // 旗
    if (ev.winner === 'genji' || ev.winner === null) {
      const f = this._makeFlag('genji');
      f.position.set(p.x - 1.6, LAND_DEPTH, p.z + 0.6);
      g.add(f);
    }
    if (ev.winner === 'heishi' || ev.winner === null) {
      const f = this._makeFlag('heishi');
      f.position.set(p.x + 1.6, LAND_DEPTH, p.z + 0.6);
      g.add(f);
    }
    if (ev.winner === 'genji') {
      const f = this._makeFlag('heishi'); // 負けた側の旗は倒す
      f.position.set(p.x + 1.8, LAND_DEPTH, p.z + 0.8);
      f.rotation.z = -1.2;
      g.add(f);
    } else if (ev.winner === 'heishi') {
      const f = this._makeFlag('genji');
      f.position.set(p.x - 1.8, LAND_DEPTH, p.z + 0.8);
      f.rotation.z = 1.2;
      g.add(f);
    }

    // 軍勢移動
    (ev.moves || []).forEach(m => g.add(this._makeMoveArc(m, placeLabel)));

    this.scene.add(g);
    this.eventGroup = g;

    // カメラ移動
    const wide = ev.camera === 'wide';
    const dist = wide ? 55 : 26;
    const height = wide ? 42 : 18;
    this.flyTo(
      new THREE.Vector3(p.x, height, p.z + dist),
      new THREE.Vector3(p.x, 0, p.z)
    );
  }

  flyTo(camPos, target, duration = 1.6) {
    const startPos = this.camera.position.clone();
    const startTarget = this.controls.target.clone();
    this.tweens = this.tweens.filter(t => t.tag !== 'camera');
    this.tweens.push({
      tag: 'camera', t: 0, duration,
      step: (k) => {
        const e = 1 - Math.pow(1 - k, 3); // easeOutCubic
        this.camera.position.lerpVectors(startPos, camPos, e);
        this.controls.target.lerpVectors(startTarget, target, e);
      },
    });
  }

  resetView() {
    this.flyTo(new THREE.Vector3(0, 70, 75), new THREE.Vector3(0, 0, 0), 2.0);
  }

  _onResize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = this.clock.getDelta();
    const t = this.clock.elapsedTime;

    this.tweens = this.tweens.filter(tw => {
      tw.t += dt;
      const k = Math.min(tw.t / tw.duration, 1);
      tw.step(k);
      return k < 1;
    });

    this.animated.forEach(a => a.update(t));
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
