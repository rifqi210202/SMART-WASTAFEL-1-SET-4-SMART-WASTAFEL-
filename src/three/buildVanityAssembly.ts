import * as THREE from 'three';
import {
  BasinStyle,
  CountertopFinish,
  FaucetFinish,
  MirrorStyle,
  VANITY_DIMENSIONS,
  VanityConfig,
} from './vanitySpec';
import { ProceduralTextureSet } from './proceduralTextures';

export interface ModelMetrics {
  meshCount: number;
  triangleCount: number;
  partGroups: number;
}

export interface FaucetDynamicRig {
  index: 0 | 1 | 2 | 3;
  group: THREE.Group;
  leverPivot: THREE.Group;
  sensorLedMaterial: THREE.MeshStandardMaterial;
  waterStreamMesh: THREE.Mesh;
  waterRippleMesh: THREE.Mesh;
  steamGroup: THREE.Group;
  steamPuffs: THREE.Mesh[];
  waterStreamMaterial: THREE.MeshPhysicalMaterial;
  waterRippleMaterial: THREE.MeshBasicMaterial;
  steamMaterial: THREE.MeshBasicMaterial;
}

export interface VanityAssemblyHandle {
  /** Pure 3D product assembly root exported 1:1 to .glb */
  exportRoot: THREE.Group;
  /** Runtime visual simulation group (water streams, ripples, steam) excluded from GLB */
  simulationRoot: THREE.Group;
  /** Explodable sub-groups */
  mirrorGroup: THREE.Group;
  faucetsGroup: THREE.Group;
  basinsGroup: THREE.Group;
  countertopGroup: THREE.Group;
  cabinetGroup: THREE.Group;
  plumbingGroup: THREE.Group;
  /** Dynamic references for live animation & state updates */
  faucetRigs: FaucetDynamicRig[];
  mirrorLedMaterial: THREE.MeshStandardMaterial;
  metrics: ModelMetrics;
  dispose: () => void;
}

/**
 * Rounded rectangle centered at (0,0) with all 4 corners rounded.
 */
function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

/**
 * Countertop / apron footprint shape:
 * - Rear corners (shape -Y -> world -Z after rotateX(PI/2)) are crisp 90° against the wall.
 * - Front corners (shape +Y -> world +Z after rotateX(PI/2)) sweep smoothly with frontRadius!
 */
function createFrontRoundedSlabShape(
  width: number,
  depth: number,
  frontRadius: number,
): THREE.Shape {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(frontRadius, hw * 0.45, hd * 0.85);
  const shape = new THREE.Shape();
  // Start rear-left (-hw, -hd) -> rear-right (hw, -hd) -> front-right rounded -> front-left rounded -> close
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd - r);
  shape.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-hw + r, hd);
  shape.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hw, -hd);
  return shape;
}

/**
 * Creates a thick sculpted curved-front waterfall outer end leg footprint matching the mockup.
 * side = -1 for left end leg, +1 for right end leg.
 * Shape Y maps to world +Z after rotateX(PI/2).
 */
function createCurvedOuterLegShape(
  side: -1 | 1,
  halfSpanX: number,
  depth: number,
  frontRadius: number,
  thickness: number,
): THREE.Shape {
  const hd = depth / 2;
  const rOut = Math.min(frontRadius, hd * 0.85);
  const rIn = Math.max(0.015, rOut - thickness);
  const shape = new THREE.Shape();

  if (side === -1) {
    const outerX = -halfSpanX;
    const innerX = outerX + thickness;
    const cx = outerX + rOut;
    const cz = hd - rOut;

    shape.moveTo(outerX, -hd);
    shape.lineTo(innerX, -hd);
    shape.lineTo(innerX, cz);
    shape.absarc(cx, cz, rIn, Math.PI, Math.PI / 2, true);
    shape.lineTo(cx + 0.04, hd - thickness);
    shape.lineTo(cx + 0.04, hd);
    shape.lineTo(cx, hd);
    shape.absarc(cx, cz, rOut, Math.PI / 2, Math.PI, false);
    shape.closePath();
  } else {
    const outerX = halfSpanX;
    const innerX = outerX - thickness;
    const cx = outerX - rOut;
    const cz = hd - rOut;

    shape.moveTo(outerX, -hd);
    shape.lineTo(outerX, cz);
    shape.absarc(cx, cz, rOut, 0, Math.PI / 2, false);
    shape.lineTo(cx - 0.04, hd);
    shape.lineTo(cx - 0.04, hd - thickness);
    shape.lineTo(cx, hd - thickness);
    shape.absarc(cx, cz, rIn, Math.PI / 2, 0, true);
    shape.lineTo(innerX, -hd);
    shape.closePath();
  }

  return shape;
}

/**
 * Generates an array of (x, z) points tracing a smooth rounded-rectangle perimeter for lofting
 * authentic sculpted tapered soft-rectangular white ceramic vessel basins!
 */
function sampleRoundedRectLoop(
  width: number,
  depth: number,
  cornerRadius: number,
  segmentsPerCorner = 10,
): Array<[number, number]> {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(cornerRadius, hw * 0.92, hd * 0.92);
  const pts: Array<[number, number]> = [];

  const corners: Array<{ cx: number; cz: number; start: number; end: number }> = [
    { cx: hw - r, cz: hd - r, start: 0, end: Math.PI / 2 },
    { cx: -hw + r, cz: hd - r, start: Math.PI / 2, end: Math.PI },
    { cx: -hw + r, cz: -hd + r, start: Math.PI, end: Math.PI * 1.5 },
    { cx: hw - r, cz: -hd + r, start: Math.PI * 1.5, end: Math.PI * 2 },
  ];

  for (const c of corners) {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const a = c.start + (i / segmentsPerCorner) * (c.end - c.start);
      pts.push([c.cx + Math.cos(a) * r, c.cz + Math.sin(a) * r]);
    }
  }
  return pts;
}

/**
 * Builds a true smooth lofted hollow ceramic vessel basin matching the mockup's
 * soft-rectangular flared pillow silhouette (wider curved top rim tapering smoothly to a smaller base).
 */
function createSoftRectVesselGeometry(): THREE.BufferGeometry {
  // Profile stations from center drain hole -> inner floor -> inner curve -> top bullnose rim -> outer flared wall -> outer base -> underside
  interface RingSpec {
    w: number;
    d: number;
    r: number;
    y: number;
  }

  const rings: RingSpec[] = [
    { w: 0.056, d: 0.056, r: 0.027, y: 0.018 }, // 0: inner drain rim
    { w: 0.32, d: 0.2, r: 0.044, y: 0.022 }, // 1: flat inner floor transition
    { w: 0.415, d: 0.275, r: 0.052, y: 0.036 }, // 2: inner cove curve
    { w: 0.455, d: 0.312, r: 0.056, y: 0.068 }, // 3: inner rising wall
    { w: 0.474, d: 0.328, r: 0.058, y: 0.104 }, // 4: inner top shoulder
    { w: 0.486, d: 0.34, r: 0.061, y: 0.116 }, // 5: top rim inner peak
    { w: 0.506, d: 0.358, r: 0.066, y: 0.118 }, // 6: top rim outer peak
    { w: 0.522, d: 0.372, r: 0.07, y: 0.108 }, // 7: outer top lip
    { w: 0.514, d: 0.364, r: 0.068, y: 0.072 }, // 8: outer upper flared wall
    { w: 0.488, d: 0.34, r: 0.064, y: 0.036 }, // 9: outer lower curve
    { w: 0.436, d: 0.294, r: 0.056, y: 0.011 }, // 10: outer tapered foot
    { w: 0.396, d: 0.26, r: 0.05, y: 0.002 }, // 11: flat resting base
    { w: 0.056, d: 0.056, r: 0.027, y: 0.002 }, // 12: underside drain cutout
  ];

  const sampledRings = rings.map((spec) => sampleRoundedRectLoop(spec.w, spec.d, spec.r, 9));
  const ringLen = sampledRings[0].length;
  const ringCount = rings.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ri = 0; ri < ringCount; ri++) {
    const pts = sampledRings[ri];
    const y = rings[ri].y;
    const v = ri / (ringCount - 1);
    for (let pi = 0; pi < ringLen; pi++) {
      const [x, z] = pts[pi];
      positions.push(x, y, z);
      uvs.push(pi / ringLen, v);
    }
  }

  for (let ri = 0; ri < ringCount - 1; ri++) {
    const rowA = ri * ringLen;
    const rowB = (ri + 1) * ringLen;
    for (let pi = 0; pi < ringLen; pi++) {
      const next = (pi + 1) % ringLen;
      const a = rowA + pi;
      const b = rowA + next;
      const c = rowB + next;
      const d = rowB + pi;
      // Outward-facing winding (inner bowl normals face +Y/inward, outer hull normals face outward)
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCountertopMaterial(
  finish: CountertopFinish,
  textures: ProceduralTextureSet,
): THREE.MeshPhysicalMaterial {
  switch (finish) {
    case 'nero-marquina':
      return new THREE.MeshPhysicalMaterial({
        name: 'Countertop_Nero_Marquina_Marble',
        color: 0xffffff,
        map: textures.neroColor,
        bumpMap: textures.neroBump,
        bumpScale: 0.002,
        roughness: 0.18,
        metalness: 0.04,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
      });
    case 'carrara':
      return new THREE.MeshPhysicalMaterial({
        name: 'Countertop_Carrara_Marble',
        color: 0xffffff,
        map: textures.carraraColor,
        bumpMap: textures.carraraBump,
        bumpScale: 0.002,
        roughness: 0.22,
        metalness: 0.02,
        clearcoat: 0.45,
        clearcoatRoughness: 0.16,
      });
    case 'terrazzo':
      return new THREE.MeshPhysicalMaterial({
        name: 'Countertop_Charcoal_Terrazzo',
        color: 0xffffff,
        map: textures.terrazzoColor,
        bumpMap: textures.terrazzoBump,
        bumpScale: 0.003,
        roughness: 0.32,
        metalness: 0.04,
        clearcoat: 0.25,
        clearcoatRoughness: 0.25,
      });
    case 'corian-white':
    default:
      return new THREE.MeshPhysicalMaterial({
        name: 'Countertop_Solid_White',
        color: 0xf6f5f2,
        roughness: 0.26,
        metalness: 0.0,
        clearcoat: 0.3,
        clearcoatRoughness: 0.22,
      });
  }
}

function createFaucetMetalMaterial(
  finish: FaucetFinish,
  textures: ProceduralTextureSet,
): THREE.MeshPhysicalMaterial {
  switch (finish) {
    case 'matte-black':
      return new THREE.MeshPhysicalMaterial({
        name: 'Faucet_Matte_Black_PVD',
        color: 0x22252a,
        bumpMap: textures.brushedMetalBump,
        bumpScale: 0.001,
        roughness: 0.36,
        metalness: 0.82,
        clearcoat: 0.1,
      });
    case 'brushed-brass':
      return new THREE.MeshPhysicalMaterial({
        name: 'Faucet_Brushed_Brass',
        color: 0xc29e62,
        bumpMap: textures.brushedMetalBump,
        bumpScale: 0.0015,
        roughness: 0.24,
        metalness: 0.94,
        anisotropy: 0.65,
      });
    case 'polished-chrome':
    default:
      return new THREE.MeshPhysicalMaterial({
        name: 'Faucet_Polished_Chrome',
        color: 0xe6ebf0,
        roughness: 0.075,
        metalness: 0.98,
        clearcoat: 0.45,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.3,
      });
  }
}

function addPopUpDrain(
  parent: THREE.Group,
  y: number,
  ceramicMat: THREE.MeshPhysicalMaterial,
  metalMat: THREE.MeshPhysicalMaterial,
  darkRecessMat: THREE.MeshStandardMaterial,
) {
  const drainGroup = new THREE.Group();
  drainGroup.name = 'PopUp_Drain_Assembly';
  drainGroup.position.set(0, y, 0.005);

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.027, 0.004, 24), metalMat);
  flange.name = 'Drain_Flange_Ring';
  drainGroup.add(flange);

  const shadowGap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.023, 0.023, 0.0045, 22),
    darkRecessMat,
  );
  shadowGap.position.y = 0.001;
  drainGroup.add(shadowGap);

  const capDome = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.021, 0.0045, 24), ceramicMat);
  capDome.name = 'Drain_PopUp_Ceramic_Cap';
  capDome.position.y = 0.006;
  drainGroup.add(capDome);

  parent.add(drainGroup);
}

/**
 * Adds the horizontal pill-shaped slotted overflow opening seen on the rear inner wall
 * of all 4 white ceramic basins in the mockup.
 */
function addSlottedOverflow(
  parent: THREE.Group,
  y: number,
  z: number,
  metalMat: THREE.MeshPhysicalMaterial,
  darkRecessMat: THREE.MeshStandardMaterial,
) {
  const overflowGroup = new THREE.Group();
  overflowGroup.name = 'Horizontal_Slotted_Overflow';
  overflowGroup.position.set(0, y, z);

  // Subtle metallic trim bezel around the horizontal pill slot
  const outerPill = createRoundedRectShape(0.036, 0.0095, 0.0045);
  const innerPill = createRoundedRectShape(0.031, 0.006, 0.0028);
  outerPill.holes.push(innerPill);

  const bezelGeo = new THREE.ExtrudeGeometry(outerPill, {
    depth: 0.0025,
    bevelEnabled: false,
  });
  const bezelMesh = new THREE.Mesh(bezelGeo, metalMat);
  bezelMesh.name = 'Overflow_Slot_Trim';
  overflowGroup.add(bezelMesh);

  const cavityGeo = new THREE.ShapeGeometry(innerPill);
  const cavityMesh = new THREE.Mesh(cavityGeo, darkRecessMat);
  cavityMesh.name = 'Overflow_Slot_Cavity';
  cavityMesh.position.z = 0.0012;
  overflowGroup.add(cavityMesh);

  parent.add(overflowGroup);
}

function createCeramicBasinMesh(
  style: BasinStyle,
  ceramicMat: THREE.MeshPhysicalMaterial,
  metalMat: THREE.MeshPhysicalMaterial,
  darkRecessMat: THREE.MeshStandardMaterial,
  gasketMat: THREE.MeshStandardMaterial,
  sharedSoftRectGeo: THREE.BufferGeometry | null,
): { group: THREE.Group; waterSurfaceY: number; rimTopY: number } {
  const group = new THREE.Group();

  if (style === 'vessel-oval') {
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.024, 0.012),
      new THREE.Vector2(0.11, 0.018),
      new THREE.Vector2(0.155, 0.036),
      new THREE.Vector2(0.175, 0.092),
      new THREE.Vector2(0.178, 0.118),
      new THREE.Vector2(0.184, 0.124),
      new THREE.Vector2(0.192, 0.116),
      new THREE.Vector2(0.188, 0.078),
      new THREE.Vector2(0.162, 0.024),
      new THREE.Vector2(0.126, 0.004),
      new THREE.Vector2(0.024, 0.004),
    ];
    const bowlGeo = new THREE.LatheGeometry(profile, 40);
    bowlGeo.scale(1.36, 1.0, 0.94);
    bowlGeo.computeVertexNormals();

    const bowlMesh = new THREE.Mesh(bowlGeo, ceramicMat);
    bowlMesh.name = 'Ceramic_Oval_Bowl';
    bowlMesh.castShadow = true;
    bowlMesh.receiveShadow = true;
    group.add(bowlMesh);

    const gasket = new THREE.Mesh(
      new THREE.TorusGeometry(0.122, 0.0035, 8, 32),
      gasketMat,
    );
    gasket.rotation.x = Math.PI / 2;
    gasket.scale.set(1.34, 0.92, 1);
    gasket.position.y = 0.0025;
    group.add(gasket);

    addSlottedOverflow(group, 0.088, -0.162, metalMat, darkRecessMat);
    addPopUpDrain(group, 0.016, ceramicMat, metalMat, darkRecessMat);

    return { group, waterSurfaceY: 0.025, rimTopY: 0.124 };
  }

  if (style === 'undermount') {
    const rimBezelShape = createRoundedRectShape(0.49, 0.34, 0.048);
    const rimCutout = createRoundedRectShape(0.456, 0.306, 0.038);
    rimBezelShape.holes.push(rimCutout);

    const rimGeo = new THREE.ExtrudeGeometry(rimBezelShape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.0025,
      bevelSegments: 2,
    });
    rimGeo.rotateX(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, ceramicMat);
    rimMesh.name = 'Undermount_Flush_Rim';
    rimMesh.position.y = 0.005;
    rimMesh.receiveShadow = true;
    group.add(rimMesh);

    const wallShape = createRoundedRectShape(0.48, 0.33, 0.044);
    const wallInner = createRoundedRectShape(0.45, 0.3, 0.036);
    wallShape.holes.push(wallInner);
    const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
      depth: 0.14,
      bevelEnabled: false,
    });
    wallGeo.rotateX(Math.PI / 2);
    const wallMesh = new THREE.Mesh(wallGeo, ceramicMat);
    wallMesh.name = 'Undermount_Basin_Walls';
    group.add(wallMesh);

    const floorShape = createRoundedRectShape(0.476, 0.326, 0.042);
    const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    floorGeo.rotateX(Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, ceramicMat);
    floorMesh.name = 'Undermount_Basin_Floor';
    floorMesh.position.y = -0.128;
    group.add(floorMesh);

    addSlottedOverflow(group, -0.046, -0.149, metalMat, darkRecessMat);
    addPopUpDrain(group, -0.122, ceramicMat, metalMat, darkRecessMat);

    return { group, waterSurfaceY: -0.114, rimTopY: 0.008 };
  }

  // Default ('soft-rect-vessel'): Exact tapered soft-rectangular white ceramic vessel basin from the mockup!
  const vesselGeo = sharedSoftRectGeo ?? createSoftRectVesselGeometry();
  const vesselMesh = new THREE.Mesh(vesselGeo, ceramicMat);
  vesselMesh.name = 'SoftRect_Tapered_Ceramic_Basin';
  vesselMesh.castShadow = true;
  vesselMesh.receiveShadow = true;
  group.add(vesselMesh);

  // Subtle dark mounting shadow gasket under tapered foot
  const gasketShape = createRoundedRectShape(0.39, 0.255, 0.048);
  const gasketGeo = new THREE.ExtrudeGeometry(gasketShape, {
    depth: 0.0025,
    bevelEnabled: false,
  });
  gasketGeo.rotateX(Math.PI / 2);
  const gasketMesh = new THREE.Mesh(gasketGeo, gasketMat);
  gasketMesh.name = 'Silicone_Base_Gasket';
  gasketMesh.position.y = 0.0025;
  group.add(gasketMesh);

  // Horizontal pill-shaped slotted overflow on rear inner ceramic wall
  addSlottedOverflow(group, 0.084, -0.159, metalMat, darkRecessMat);

  // Pop-up ceramic/chrome waste drain centered in floor
  addPopUpDrain(group, 0.02, ceramicMat, metalMat, darkRecessMat);

  return { group, waterSurfaceY: 0.029, rimTopY: 0.118 };
}

/**
 * Builds the sleek, low-profile modern angled polished-chrome automatic IR sensor faucet
 * matching the mockup photo 100%, complete with:
 * - Rounded-rectangle escutcheon collar
 * - Forward-leaning sculpted architectural pillar body
 * - Flat-topped horizontal-angled rectangular-pill spout + recessed laminar aerator
 * - Recessed front IR optical sensor window (dark ruby glass + dual diodes + active LED)
 * - Compact right-side Hot/Cold micro-mixer lever with Blue (Cold) / Red (Hot) markings
 */
function buildSensorFaucet(
  index: 0 | 1 | 2 | 3,
  x: number,
  counterTopY: number,
  faucetCenterZ: number,
  waterSurfaceY: number,
  rimTopY: number,
  isUndermount: boolean,
  metalMat: THREE.MeshPhysicalMaterial,
  darkRecessMat: THREE.MeshStandardMaterial,
  textures: ProceduralTextureSet,
): { faucetGroup: THREE.Group; simGroup: THREE.Group; rig: FaucetDynamicRig } {
  const faucetGroup = new THREE.Group();
  faucetGroup.name = `Automatic_Sensor_Faucet_${index + 1}`;
  faucetGroup.position.set(x, counterTopY, faucetCenterZ);

  // 1. Sleek rounded-rectangle base seal & chamfered deck escutcheon
  const baseSealShape = createRoundedRectShape(0.046, 0.052, 0.014);
  const baseSealGeo = new THREE.ExtrudeGeometry(baseSealShape, {
    depth: 0.003,
    bevelEnabled: false,
  });
  baseSealGeo.rotateX(Math.PI / 2);
  const baseSeal = new THREE.Mesh(baseSealGeo, darkRecessMat);
  baseSeal.name = 'Faucet_Base_Seal';
  baseSeal.position.y = 0.003;
  faucetGroup.add(baseSeal);

  const escutcheonShape = createRoundedRectShape(0.043, 0.049, 0.013);
  const escutcheonGeo = new THREE.ExtrudeGeometry(escutcheonShape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  escutcheonGeo.rotateX(Math.PI / 2);
  const escutcheon = new THREE.Mesh(escutcheonGeo, metalMat);
  escutcheon.name = 'Faucet_Escutcheon_Base';
  escutcheon.position.y = 0.013;
  escutcheon.castShadow = true;
  faucetGroup.add(escutcheon);

  // 2. Forward-leaning compact architectural pillar (cleanly clears basin rim just like mockup!)
  const pillarHeight = isUndermount ? 0.132 : 0.168;
  const tiltAngle = 0.14; // ~8 deg forward architectural lean matching mockup photo
  const pillarGroup = new THREE.Group();
  pillarGroup.name = 'Faucet_Tilted_Pillar_Group';
  pillarGroup.position.set(0, 0.01, 0);
  pillarGroup.rotation.x = tiltAngle;

  const pillarProfile = createRoundedRectShape(0.032, 0.038, 0.011);
  const pillarGeo = new THREE.ExtrudeGeometry(pillarProfile, {
    depth: pillarHeight,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 3,
  });
  pillarGeo.rotateX(-Math.PI / 2);
  const pillarMesh = new THREE.Mesh(pillarGeo, metalMat);
  pillarMesh.name = 'Faucet_Main_Pillar';
  pillarMesh.castShadow = true;
  pillarMesh.receiveShadow = true;
  pillarGroup.add(pillarMesh);

  // 3. Recessed Infrared Automatic Optical Sensor Window on front face of pillar (just above basin rim)
  const sensorLocalY = isUndermount ? 0.072 : Math.max(0.114, rimTopY + 0.012);
  const sensorHousing = new THREE.Group();
  sensorHousing.name = 'Infrared_Auto_Sensor_Module';
  sensorHousing.position.set(0, sensorLocalY, 0.0205);

  const bezelMesh = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.0145, 0.0055), metalMat);
  bezelMesh.name = 'IR_Sensor_Bezel';
  sensorHousing.add(bezelMesh);

  const irLensMat = new THREE.MeshPhysicalMaterial({
    name: 'IR_Ruby_Optical_Lens',
    color: 0x150408,
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const lensMesh = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.01, 0.003), irLensMat);
  lensMesh.name = 'IR_Optical_Window_Glass';
  lensMesh.position.z = 0.0022;
  sensorHousing.add(lensMesh);

  const diodeMat = new THREE.MeshStandardMaterial({
    name: 'IR_Emitter_Diode',
    color: 0x3b0b18,
    roughness: 0.22,
    metalness: 0.45,
  });
  const emitterL = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.0025, 12), diodeMat);
  emitterL.rotation.x = Math.PI / 2;
  emitterL.position.set(-0.0042, -0.0008, 0.0032);
  const emitterR = emitterL.clone();
  emitterR.position.x = 0.0042;
  sensorHousing.add(emitterL, emitterR);

  const sensorLedMaterial = new THREE.MeshStandardMaterial({
    name: `IR_Status_LED_${index + 1}`,
    color: 0x1f2937,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.15,
    roughness: 0.18,
  });
  const ledPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0014, 0.0014, 0.0024, 10),
    sensorLedMaterial,
  );
  ledPin.name = 'IR_Active_Indicator_LED';
  ledPin.rotation.x = Math.PI / 2;
  ledPin.position.set(0, 0.0032, 0.0035);
  sensorHousing.add(ledPin);

  pillarGroup.add(sensorHousing);

  // 4. Compact Integrated Right-Side Hot & Cold Temperature Micro-Mixer Lever
  const mixerGroup = new THREE.Group();
  mixerGroup.name = 'Hot_Cold_Temperature_Mixer';
  mixerGroup.position.set(0.0175, sensorLocalY + 0.004, 0);

  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0112, 0.01, 20), metalMat);
  boss.rotation.z = -Math.PI / 2;
  boss.position.x = 0.004;
  mixerGroup.add(boss);

  const dialMat = new THREE.MeshStandardMaterial({
    name: 'Hot_Cold_Thermal_Dial',
    color: 0xffffff,
    map: textures.thermalDialColor,
    roughness: 0.35,
    metalness: 0.25,
  });
  const dialDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.0025, 20), dialMat);
  dialDisc.name = 'Hot_Cold_Indicator_Ring';
  dialDisc.rotation.z = -Math.PI / 2;
  dialDisc.position.x = 0.0095;
  mixerGroup.add(dialDisc);

  const coldDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.0019, 10, 10),
    new THREE.MeshStandardMaterial({ name: 'Cold_Marker_Blue', color: 0x2563eb, roughness: 0.3 }),
  );
  coldDot.position.set(0.0092, 0.006, 0.0092);
  const hotDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.0019, 10, 10),
    new THREE.MeshStandardMaterial({ name: 'Hot_Marker_Red', color: 0xdc2626, roughness: 0.3 }),
  );
  hotDot.position.set(0.0092, 0.006, -0.0092);
  mixerGroup.add(coldDot, hotDot);

  const leverPivot = new THREE.Group();
  leverPivot.name = 'Hot_Cold_Mixer_Lever_Pivot';
  leverPivot.position.set(0.013, 0, 0);

  const leverHub = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.009, 0.008, 18), metalMat);
  leverHub.rotation.z = -Math.PI / 2;
  leverPivot.add(leverHub);

  const leverBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0038, 0.034, 14), metalMat);
  leverBar.name = 'Hot_Cold_Lever_Handle';
  leverBar.position.set(0.0025, 0.016, 0);
  leverBar.castShadow = true;
  leverPivot.add(leverBar);

  mixerGroup.add(leverPivot);
  pillarGroup.add(mixerGroup);

  faucetGroup.add(pillarGroup);

  // 5. Sleek Flat-Topped Architectural Horizontal-Angled Spout (exact silhouette from mockup!)
  const pillarTopZ = Math.sin(tiltAngle) * pillarHeight;
  const pillarTopY = 0.01 + Math.cos(tiltAngle) * pillarHeight;

  // Rounded mitered top cap joining pillar seamlessly into horizontal spout
  const spoutReach = 0.118;
  const spoutShape = createRoundedRectShape(0.032, 0.02, 0.008);
  const spoutGeo = new THREE.ExtrudeGeometry(spoutShape, {
    depth: spoutReach,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 3,
  });

  const spoutGroup = new THREE.Group();
  spoutGroup.name = 'Faucet_Architectural_Spout';
  spoutGroup.position.set(0, pillarTopY - 0.008, pillarTopZ - 0.016);
  spoutGroup.rotation.x = -0.08; // Very slight crisp upward architectural poise like the mockup

  const spoutMesh = new THREE.Mesh(spoutGeo, metalMat);
  spoutMesh.name = 'Faucet_Flat_Spout_Body';
  spoutMesh.castShadow = true;
  spoutMesh.receiveShadow = true;
  spoutGroup.add(spoutMesh);

  // Flush recessed laminar aerator tucked cleanly under spout front tip
  const aeratorCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0115, 0.011, 0.008, 20),
    metalMat,
  );
  aeratorCollar.name = 'Laminar_Aerator_Collar';
  aeratorCollar.position.set(0, -0.011, spoutReach - 0.016);
  aeratorCollar.rotation.x = 0.22; // gentle forward stream angle toward center of basin
  spoutGroup.add(aeratorCollar);

  const aeratorMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0088, 0.0088, 0.003, 18),
    darkRecessMat,
  );
  aeratorMesh.name = 'Laminar_Aerator_Honeycomb';
  aeratorMesh.position.set(0, -0.0145, spoutReach - 0.015);
  aeratorMesh.rotation.x = 0.22;
  spoutGroup.add(aeratorMesh);

  faucetGroup.add(spoutGroup);

  // 6. Runtime Simulation Elements (Water Stream + Surface Ripple + Hot Steam — excluded from GLB)
  const simGroup = new THREE.Group();
  simGroup.name = `Water_Sim_${index + 1}`;
  simGroup.position.set(x, counterTopY, faucetCenterZ);

  const localNozzlePos = new THREE.Vector3(0, -0.015, spoutReach - 0.015);
  spoutGroup.updateMatrix();
  const exitPos = localNozzlePos.clone().applyMatrix4(spoutGroup.matrix);
  const impactPos = new THREE.Vector3(
    0,
    waterSurfaceY,
    exitPos.z + (exitPos.y - waterSurfaceY) * 0.22,
  );
  const streamVec = impactPos.clone().sub(exitPos);
  const streamLen = Math.max(0.06, streamVec.length());
  const streamQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, -1, 0),
    streamVec.clone().normalize(),
  );

  const waterStreamMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.06,
    metalness: 0.02,
    transparent: true,
    opacity: 0.65,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const streamGeo = new THREE.CylinderGeometry(0.0058, 0.0084, streamLen, 14, 6, true);
  const waterStreamMesh = new THREE.Mesh(streamGeo, waterStreamMaterial);
  waterStreamMesh.position.copy(exitPos).addScaledVector(streamVec, 0.5);
  waterStreamMesh.quaternion.copy(streamQuat);
  waterStreamMesh.visible = false;
  simGroup.add(waterStreamMesh);

  const waterRippleMaterial = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterRippleMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.012, 0.032, 22),
    waterRippleMaterial,
  );
  waterRippleMesh.rotation.x = -Math.PI / 2;
  waterRippleMesh.position.set(impactPos.x, waterSurfaceY + 0.003, impactPos.z);
  waterRippleMesh.visible = false;
  simGroup.add(waterRippleMesh);

  const steamGroup = new THREE.Group();
  steamGroup.position.set(impactPos.x, waterSurfaceY + 0.03, impactPos.z);
  steamGroup.visible = false;

  const steamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const steamPuffs: THREE.Mesh[] = [];
  const puffGeo = new THREE.SphereGeometry(0.02, 10, 10);
  for (let s = 0; s < 5; s++) {
    const puff = new THREE.Mesh(puffGeo, steamMaterial);
    puff.position.set((s - 2) * 0.012, s * 0.028, ((s % 2) - 0.5) * 0.014);
    steamGroup.add(puff);
    steamPuffs.push(puff);
  }
  simGroup.add(steamGroup);

  return {
    faucetGroup,
    simGroup,
    rig: {
      index,
      group: faucetGroup,
      leverPivot,
      sensorLedMaterial,
      waterStreamMesh,
      waterRippleMesh,
      steamGroup,
      steamPuffs,
      waterStreamMaterial,
      waterRippleMaterial,
      steamMaterial,
    },
  };
}

/**
 * Builds detailed under-counter plumbing for each of the 4 basins, tucked cleanly
 * behind the angled walnut modesty panels (visible in Bawah Meja & Exploded views).
 */
function buildUnderCounterPlumbing(
  index: 0 | 1 | 2 | 3,
  x: number,
  counterTopY: number,
  basinCenterZ: number,
  faucetCenterZ: number,
  wallZ: number,
  chromeMat: THREE.MeshPhysicalMaterial,
  braidedHoseMat: THREE.MeshStandardMaterial,
  solenoidBoxMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `UnderCounter_Plumbing_${index + 1}`;
  group.position.set(x, 0, 0);

  const trapY = 0.54;
  const drainZ = basinCenterZ * 0.3 - 0.06;

  // Tailpiece descending from basin drain (angled elbow into concealed trap space)
  const tailpieceCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, counterTopY - 0.04, basinCenterZ + 0.005),
    new THREE.Vector3(0, counterTopY - 0.14, basinCenterZ - 0.03),
    new THREE.Vector3(0, trapY + 0.06, drainZ),
  ]);
  const tailpiece = new THREE.Mesh(
    new THREE.TubeGeometry(tailpieceCurve, 14, 0.015, 12, false),
    chromeMat,
  );
  tailpiece.name = 'Drain_Tailpiece';
  group.add(tailpiece);

  // Architectural Chrome Bottle P-Trap
  const trapBody = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.095, 20), chromeMat);
  trapBody.name = 'Bottle_P_Trap_Body';
  trapBody.position.set(0, trapY, drainZ);
  group.add(trapBody);

  const trapCap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.029, 0.014, 20), chromeMat);
  trapCap.position.set(0, trapY - 0.05, drainZ);
  group.add(trapCap);

  // Wall waste pipe & escutcheon
  const armLen = Math.abs(drainZ - wallZ);
  const wasteArm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, armLen, 14), chromeMat);
  wasteArm.name = 'Waste_Wall_Arm';
  wasteArm.rotation.x = Math.PI / 2;
  wasteArm.position.set(0, trapY + 0.02, (drainZ + wallZ) / 2);
  group.add(wasteArm);

  const wasteEscutcheon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.032, 0.01, 18),
    chromeMat,
  );
  wasteEscutcheon.rotation.x = Math.PI / 2;
  wasteEscutcheon.position.set(0, trapY + 0.02, wallZ + 0.005);
  group.add(wasteEscutcheon);

  // Automatic Sensor Solenoid & Thermostatic Mixing Control Box
  const controlBox = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.048), solenoidBoxMat);
  controlBox.name = 'Auto_Sensor_Solenoid_Control_Box';
  controlBox.position.set(0.09, 0.64, wallZ + 0.045);
  group.add(controlBox);

  const hotMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const coldMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });

  const valveSpecs = [
    { name: 'Hot_Water_Angle_Valve', vx: -0.085, capMat: hotMat },
    { name: 'Cold_Water_Angle_Valve', vx: 0.085, capMat: coldMat },
  ];

  for (const spec of valveSpecs) {
    const vGroup = new THREE.Group();
    vGroup.name = spec.name;
    vGroup.position.set(spec.vx, 0.48, wallZ + 0.006);

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.008, 16), chromeMat);
    flange.rotation.x = Math.PI / 2;
    vGroup.add(flange);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.038, 14), chromeMat);
    stem.rotation.x = Math.PI / 2;
    stem.position.z = 0.02;
    vGroup.add(stem);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 16), chromeMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.z = 0.042;
    vGroup.add(knob);

    const colorCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.004, 14),
      spec.capMat,
    );
    colorCap.rotation.x = Math.PI / 2;
    colorCap.position.z = 0.049;
    vGroup.add(colorCap);

    group.add(vGroup);

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spec.vx, 0.49, wallZ + 0.03),
      new THREE.Vector3(spec.vx * 0.9, 0.58, wallZ + 0.06),
      new THREE.Vector3(spec.vx * 0.35, 0.69, faucetCenterZ + 0.02),
      new THREE.Vector3(spec.vx * 0.14, counterTopY - 0.03, faucetCenterZ),
    ]);
    const hoseMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 18, 0.0058, 8, false),
      braidedHoseMat,
    );
    hoseMesh.name = `${spec.name}_Supply_Hose`;
    group.add(hoseMesh);
  }

  return group;
}

/**
 * Builds the 1 wide panoramic brushed-brass framed mirror WITH the signature
 * full-width overhead linear brushed-brass & warm-white LED light bar from the mockup!
 */
function buildPanoramicMirror(
  style: MirrorStyle,
  ledOn: boolean,
  wallZ: number,
  brassMat: THREE.MeshPhysicalMaterial,
  textures: ProceduralTextureSet,
): {
  mirrorGroup: THREE.Group;
  mirrorLedMaterial: THREE.MeshStandardMaterial;
} {
  const { mirrorWidth, mirrorHeight, mirrorBottomY } = VANITY_DIMENSIONS;
  const centerY = mirrorBottomY + mirrorHeight / 2;
  const mirrorGroup = new THREE.Group();
  mirrorGroup.name = '05_Panoramic_Mirror_Assembly';
  mirrorGroup.position.set(0, centerY, wallZ + 0.032);

  // Rear mounting chassis
  const chassisMat = new THREE.MeshStandardMaterial({
    name: 'Mirror_Rear_Chassis',
    color: 0x26292e,
    roughness: 0.6,
    metalness: 0.65,
  });
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(mirrorWidth - 0.06, mirrorHeight - 0.06, 0.022),
    chassisMat,
  );
  chassis.name = 'Mirror_Subframe_Chassis';
  chassis.position.z = -0.015;
  chassis.castShadow = true;
  mirrorGroup.add(chassis);

  // Cool-silver architectural mirror glass pane (mapped cleanly with sky-silver studio gradient)
  const frameBorder = style === 'frameless-led' ? 0 : 0.038;
  const glassW = mirrorWidth - frameBorder * 2 + 0.006;
  const glassH = mirrorHeight - frameBorder * 2 + 0.006;

  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
    name: 'Silvered_Mirror_Glass',
    color: 0xffffff,
    map: textures.mirrorReflectionColor,
    metalness: 0.58,
    roughness: 0.045,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 1.15,
  });

  const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(glassW, glassH, 0.006), mirrorGlassMat);
  glassMesh.name = 'Panoramic_Mirror_Glass';
  glassMesh.position.z = 0.003;
  glassMesh.receiveShadow = true;
  mirrorGroup.add(glassMesh);

  // Chamfered architectural outer frame (Brushed Brass matching mockup, or Matte Black option)
  if (style !== 'frameless-led') {
    const frameMat =
      style === 'framed-black'
        ? new THREE.MeshPhysicalMaterial({
            name: 'Mirror_Frame_Matte_Black',
            color: 0x1d1f23,
            bumpMap: textures.brushedMetalBump,
            bumpScale: 0.001,
            roughness: 0.36,
            metalness: 0.82,
          })
        : brassMat;

    // 4 crisp mitered extruded rails forming the deep luxury metal frame
    const frameDepth = 0.044;
    const outerShape = new THREE.Shape();
    const hw = mirrorWidth / 2;
    const hh = mirrorHeight / 2;
    outerShape.moveTo(-hw, -hh);
    outerShape.lineTo(hw, -hh);
    outerShape.lineTo(hw, hh);
    outerShape.lineTo(-hw, hh);
    outerShape.closePath();

    const innerHole = new THREE.Path();
    const ihw = hw - frameBorder;
    const ihh = hh - frameBorder;
    innerHole.moveTo(-ihw, -ihh);
    innerHole.lineTo(ihw, -ihh);
    innerHole.lineTo(ihw, ihh);
    innerHole.lineTo(-ihw, ihh);
    innerHole.closePath();
    outerShape.holes.push(innerHole);

    const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: frameDepth,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.name = 'Mirror_Outer_Metal_Frame';
    frameMesh.position.z = -0.022;
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    mirrorGroup.add(frameMesh);
  }

  // Signature Full-Width Overhead Linear Brushed-Brass & Warm-White LED Light Bar (exact mockup match!)
  const mirrorLedMaterial = new THREE.MeshStandardMaterial({
    name: 'Mirror_Linear_LED_Diffuser',
    color: ledOn ? 0xfff8e6 : 0xdcd9d0,
    emissive: new THREE.Color(0xffe4b5),
    emissiveIntensity: ledOn ? 2.4 : 0.0,
    roughness: 0.22,
  });

  const lightBarGroup = new THREE.Group();
  lightBarGroup.name = 'Overhead_Linear_LED_Light_Bar';
  const barY = mirrorHeight / 2 + 0.032;
  const barWidth = mirrorWidth - 0.01;
  lightBarGroup.position.set(0, barY, 0.016);

  // Top brushed-brass canopy cap
  const barCap = new THREE.Mesh(
    new THREE.BoxGeometry(barWidth, 0.014, 0.042),
    style === 'framed-black' ? chassisMat : brassMat,
  );
  barCap.name = 'Linear_Light_Brass_Canopy';
  barCap.position.y = 0.007;
  barCap.castShadow = true;
  lightBarGroup.add(barCap);

  // Glowing warm-white acrylic LED diffuser strip along the underside of the overhead bar
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(barWidth - 0.016, 0.012, 0.032),
    mirrorLedMaterial,
  );
  diffuser.name = 'Linear_Light_LED_Diffuser';
  diffuser.position.y = -0.004;
  lightBarGroup.add(diffuser);

  // 4 discreet brass mounting standoffs connecting the overhead light bar cleanly to the top mirror rail
  for (const sx of [-barWidth * 0.38, -barWidth * 0.13, barWidth * 0.13, barWidth * 0.38]) {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 12),
      style === 'framed-black' ? chassisMat : brassMat,
    );
    standoff.name = 'Light_Bar_Standoff';
    standoff.position.set(sx, -0.018, -0.012);
    lightBarGroup.add(standoff);
  }

  mirrorGroup.add(lightBarGroup);

  return { mirrorGroup, mirrorLedMaterial };
}

export function buildVanityAssembly(
  config: VanityConfig,
  textures: ProceduralTextureSet,
): VanityAssemblyHandle {
  const dims = VANITY_DIMENSIONS;
  const wallZ = -dims.tableDepth / 2;

  const exportRoot = new THREE.Group();
  exportRoot.name = 'Vanity_Set_4_Wastafel_Cermin';

  const simulationRoot = new THREE.Group();
  simulationRoot.name = 'Runtime_Water_Simulation';

  // Calibrated PBR Materials matching the attached mockup
  const countertopMat = createCountertopMaterial(config.countertopFinish, textures);
  const faucetMetalMat = createFaucetMetalMaterial(config.faucetFinish, textures);

  // Signature Warm Brushed Champagne-Brass used across Mirror Frame, Overhead Light Bar,
  // Countertop Under-Trim, and All 4 Leg Plinth Shoes!
  const brushedBrassMat = new THREE.MeshPhysicalMaterial({
    name: 'Architectural_Brushed_Brass',
    color: 0xb6915c,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.0014,
    roughness: 0.27,
    metalness: 0.91,
    anisotropy: 0.6,
    envMapIntensity: 1.15,
  });

  // Signature Matte Deep Slate-Navy Blue-Grey for the vanity apron & 4 sculptural legs
  const slateNavyMat = new THREE.MeshStandardMaterial({
    name: 'Vanity_Matte_Slate_Navy',
    color: 0x242a35,
    roughness: 0.52,
    metalness: 0.1,
  });

  // Rich Dark American Walnut vertical-grain wood for the 3 angled under-counter modesty baffles
  const walnutModestyMat = new THREE.MeshStandardMaterial({
    name: 'Modesty_Panel_Dark_Walnut',
    color: 0xffffff,
    map: textures.walnutColor,
    bumpMap: textures.walnutBump,
    bumpScale: 0.004,
    roughness: 0.56,
    metalness: 0.02,
  });

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    name: 'Glazed_Sanitary_Ceramic_White',
    color: 0xfcfcfb,
    roughness: 0.085,
    metalness: 0.0,
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
  });

  const darkRecessMat = new THREE.MeshStandardMaterial({
    name: 'Dark_Recess_Interior',
    color: 0x16181c,
    roughness: 0.72,
    metalness: 0.1,
  });

  const gasketMat = new THREE.MeshStandardMaterial({
    name: 'Silicone_Gasket_Seal',
    color: 0x2b2e33,
    roughness: 0.85,
    metalness: 0.0,
  });

  const chromePlumbingMat = new THREE.MeshPhysicalMaterial({
    name: 'Plumbing_Polished_Chrome',
    color: 0xe2e6eb,
    roughness: 0.12,
    metalness: 0.96,
  });

  const braidedHoseMat = new THREE.MeshStandardMaterial({
    name: 'Braided_Stainless_Hose',
    color: 0x9aa0a8,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.004,
    roughness: 0.44,
    metalness: 0.85,
  });

  const solenoidBoxMat = new THREE.MeshStandardMaterial({
    name: 'Sensor_Solenoid_Housing_ABS',
    color: 0x262930,
    roughness: 0.58,
    metalness: 0.15,
  });

  // =========================================================================
  // 1. ROUNDED-FRONT DARK MARBLE COUNTERTOP SLAB + BACKSPLASH + BRASS TRIM
  // =========================================================================
  const countertopGroup = new THREE.Group();
  countertopGroup.name = '01_Countertop_Slab_Group';

  const slabShape = createFrontRoundedSlabShape(
    dims.tableWidth,
    dims.tableDepth,
    dims.frontCornerRadius,
  );
  if (config.basinStyle === 'undermount') {
    for (const bx of dims.basinCentersX) {
      const hole = new THREE.Path();
      const hw = 0.228;
      const hd = 0.152;
      const r = 0.036;
      const cz = dims.basinCenterZ; // shape +Y maps to world +Z after rotateX(PI/2)
      hole.moveTo(bx - hw + r, cz - hd);
      hole.lineTo(bx + hw - r, cz - hd);
      hole.quadraticCurveTo(bx + hw, cz - hd, bx + hw, cz - hd + r);
      hole.lineTo(bx + hw, cz + hd - r);
      hole.quadraticCurveTo(bx + hw, cz + hd, bx + hw - r, cz + hd);
      hole.lineTo(bx - hw + r, cz + hd);
      hole.quadraticCurveTo(bx - hw, cz + hd, bx - hw, cz + hd - r);
      hole.lineTo(bx - hw, cz - hd + r);
      hole.quadraticCurveTo(bx - hw, cz - hd, bx - hw + r, cz - hd);
      slabShape.holes.push(hole);
    }
  }

  const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: dims.slabThickness - 0.006,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 3,
  });
  slabGeo.rotateX(Math.PI / 2);
  // Blend Y into UV so marble veins flow organically across both the top face AND vertical bullnose edge (zero vertical stripe stretching!)
  const slabPos = slabGeo.attributes.position;
  const slabUv = slabGeo.attributes.uv;
  for (let i = 0; i < slabPos.count; i++) {
    const px = slabPos.getX(i);
    const py = slabPos.getY(i);
    const pz = slabPos.getZ(i);
    slabUv.setXY(
      i,
      (px + dims.tableWidth / 2 + py * 1.4) / dims.tableWidth,
      (pz + dims.tableDepth / 2 + py * 1.8) / dims.tableDepth,
    );
  }
  slabUv.needsUpdate = true;

  const slabMesh = new THREE.Mesh(slabGeo, countertopMat);
  slabMesh.name = 'Nero_Marble_Countertop_Slab';
  slabMesh.position.y = dims.counterTopY - 0.003;
  slabMesh.castShadow = true;
  slabMesh.receiveShadow = true;
  countertopGroup.add(slabMesh);

  // Straight matching dark marble rear backsplash lip
  const backsplashW = dims.tableWidth - dims.frontCornerRadius * 1.1;
  const backsplashMesh = new THREE.Mesh(
    new THREE.BoxGeometry(backsplashW, dims.backsplashHeight, 0.022),
    countertopMat,
  );
  backsplashMesh.name = 'Countertop_Rear_Backsplash';
  backsplashMesh.position.set(0, dims.counterTopY + dims.backsplashHeight / 2, wallZ + 0.011);
  backsplashMesh.castShadow = true;
  backsplashMesh.receiveShadow = true;
  countertopGroup.add(backsplashMesh);

  // Continuous recessed brushed-brass reveal trim strip directly under the countertop slab
  const brassInset = 0.01;
  const brassShape = createFrontRoundedSlabShape(
    dims.tableWidth - brassInset * 2,
    dims.tableDepth - brassInset * 2,
    dims.frontCornerRadius - brassInset,
  );
  const brassRevealGeo = new THREE.ExtrudeGeometry(brassShape, {
    depth: dims.brassRevealHeight,
    bevelEnabled: false,
  });
  brassRevealGeo.rotateX(Math.PI / 2);
  const brassRevealMesh = new THREE.Mesh(brassRevealGeo, brushedBrassMat);
  brassRevealMesh.name = 'Countertop_Under_Brass_Trim';
  brassRevealMesh.position.y = dims.counterTopY - dims.slabThickness;
  brassRevealMesh.castShadow = true;
  countertopGroup.add(brassRevealMesh);

  exportRoot.add(countertopGroup);

  // =========================================================================
  // 2. MATTE SLATE-NAVY 3-BAY BASE + CURVED OUTER LEGS + BRASS SHOES + ANGLED WALNUT PANELS
  // =========================================================================
  const cabinetGroup = new THREE.Group();
  cabinetGroup.name = '02_Vanity_Table_Structure';

  const baseInset = 0.016;
  const baseW = dims.tableWidth - baseInset * 2;
  const baseD = dims.tableDepth - baseInset;
  const baseR = dims.frontCornerRadius - baseInset;
  const apronTopY = dims.counterTopY - dims.slabThickness - dims.brassRevealHeight;
  const apronBottomY = dims.legClearanceHeight;

  // 2a. Upper continuous matte slate-navy apron fascia wrapping the rounded front corners
  const apronShape = createFrontRoundedSlabShape(baseW, baseD, baseR);
  const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
    depth: dims.apronHeight,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  apronGeo.rotateX(Math.PI / 2);
  const apronMesh = new THREE.Mesh(apronGeo, slateNavyMat);
  apronMesh.name = 'Vanity_Upper_Slate_Navy_Apron';
  apronMesh.position.set(0, apronTopY, -baseInset / 2);
  apronMesh.castShadow = true;
  apronMesh.receiveShadow = true;
  cabinetGroup.add(apronMesh);

  // Crisp vertical hairline shadow seams on the front apron aligned with the 2 inner divider legs
  const innerLegXPositions = [-0.45, 0.45];
  const apronFrontZ = dims.tableDepth / 2 - baseInset + 0.002;
  for (const sx of innerLegXPositions) {
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, dims.apronHeight - 0.006, 0.005),
      darkRecessMat,
    );
    seam.name = sx < 0 ? 'Apron_Bay_Seam_Left' : 'Apron_Bay_Seam_Right';
    seam.position.set(sx, apronTopY - dims.apronHeight / 2, apronFrontZ);
    cabinetGroup.add(seam);
  }
  // Subtle vertical seam separating curved outer corner cheeks from the 3 front bays (exact mockup detail!)
  for (const side of [-1, 1] as const) {
    const cheekSeamX = side * (baseW / 2 - baseR - 0.02);
    const cheekSeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, dims.apronHeight - 0.006, 0.005),
      darkRecessMat,
    );
    cheekSeam.position.set(cheekSeamX, apronTopY - dims.apronHeight / 2, apronFrontZ);
    cabinetGroup.add(cheekSeam);
  }

  // 2b. Left & Right Thick Curved-Front Waterfall Outer End Legs + Wrapped Brushed Brass Plinth Shoes
  const outerLegThickness = 0.095;
  const legBodyHeight = apronBottomY - dims.plinthShoeHeight;

  for (const side of [-1, 1] as const) {
    const legShape = createCurvedOuterLegShape(
      side,
      baseW / 2,
      baseD,
      baseR,
      outerLegThickness,
    );

    const outerLegGeo = new THREE.ExtrudeGeometry(legShape, {
      depth: legBodyHeight,
      bevelEnabled: false,
    });
    outerLegGeo.rotateX(Math.PI / 2);
    const outerLegMesh = new THREE.Mesh(outerLegGeo, slateNavyMat);
    outerLegMesh.name = side < 0 ? 'Outer_Curved_Leg_Left' : 'Outer_Curved_Leg_Right';
    outerLegMesh.position.set(0, apronBottomY, -baseInset / 2);
    outerLegMesh.castShadow = true;
    outerLegMesh.receiveShadow = true;
    cabinetGroup.add(outerLegMesh);

    // Matching wrapped Brushed-Brass Plinth Shoe grounded cleanly at y = 0
    const shoeShape = createCurvedOuterLegShape(
      side,
      baseW / 2 + 0.002,
      baseD + 0.003,
      baseR + 0.002,
      outerLegThickness + 0.004,
    );
    const shoeGeo = new THREE.ExtrudeGeometry(shoeShape, {
      depth: dims.plinthShoeHeight,
      bevelEnabled: false,
    });
    shoeGeo.rotateX(Math.PI / 2);
    const shoeMesh = new THREE.Mesh(shoeGeo, brushedBrassMat);
    shoeMesh.name = side < 0 ? 'Outer_Leg_Brass_Plinth_Left' : 'Outer_Leg_Brass_Plinth_Right';
    shoeMesh.position.set(0, dims.plinthShoeHeight, -baseInset / 2);
    shoeMesh.castShadow = true;
    shoeMesh.receiveShadow = true;
    cabinetGroup.add(shoeMesh);
  }

  // 2c. Two Slim Vertical Matte Slate-Navy Inner Divider Legs + Wrapped Brass Plinth Shoes (forming 3 bays!)
  const innerLegW = 0.044;
  const innerLegD = baseD - 0.032;
  const innerLegZ = -baseInset / 2 - 0.016;

  innerLegXPositions.forEach((ix, idx) => {
    const dividerLeg = new THREE.Mesh(
      new THREE.BoxGeometry(innerLegW, legBodyHeight, innerLegD),
      slateNavyMat,
    );
    dividerLeg.name = `Inner_Divider_Leg_${idx + 1}`;
    dividerLeg.position.set(ix, dims.plinthShoeHeight + legBodyHeight / 2, innerLegZ);
    dividerLeg.castShadow = true;
    dividerLeg.receiveShadow = true;
    cabinetGroup.add(dividerLeg);

    // Wrapped Brushed-Brass Plinth Shoe at bottom of inner divider leg grounded at y = 0
    const innerShoe = new THREE.Mesh(
      new THREE.BoxGeometry(innerLegW + 0.005, dims.plinthShoeHeight, innerLegD + 0.005),
      brushedBrassMat,
    );
    innerShoe.name = `Inner_Leg_Brass_Plinth_${idx + 1}`;
    innerShoe.position.set(ix, dims.plinthShoeHeight / 2, innerLegZ);
    innerShoe.castShadow = true;
    innerShoe.receiveShadow = true;
    cabinetGroup.add(innerShoe);
  });

  // 2d. Three Signature Angled Warm Dark Walnut Wood Modesty Panels inside each of the 3 bays!
  const baySpans: Array<{ name: string; xMin: number; xMax: number }> = [
    { name: 'Bay_Left_Walnut_Modesty', xMin: -baseW / 2 + outerLegThickness - 0.005, xMax: -0.45 - innerLegW / 2 },
    { name: 'Bay_Center_Walnut_Modesty', xMin: -0.45 + innerLegW / 2, xMax: 0.45 - innerLegW / 2 },
    { name: 'Bay_Right_Walnut_Modesty', xMin: 0.45 + innerLegW / 2, xMax: baseW / 2 - outerLegThickness + 0.005 },
  ];

  // Slopes cleanly INWARD/BACKWARD from behind the upper navy apron (top forward, bottom tucked toward wall)
  const panelSlopeRad = 0.34;
  const panelHeight = 0.42;

  for (const bay of baySpans) {
    const w = bay.xMax - bay.xMin;
    const cx = (bay.xMin + bay.xMax) / 2;

    const modestyPanel = new THREE.Mesh(
      new THREE.BoxGeometry(w, panelHeight, 0.022),
      walnutModestyMat,
    );
    modestyPanel.name = bay.name;
    modestyPanel.position.set(cx, 0.46, 0.04);
    modestyPanel.rotation.x = panelSlopeRad;
    modestyPanel.castShadow = true;
    modestyPanel.receiveShadow = true;
    cabinetGroup.add(modestyPanel);

    // Subtle recessed bottom closing soffit connecting bottom edge of walnut modesty panel back to wall
    const soffit = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.018, 0.24),
      slateNavyMat,
    );
    soffit.position.set(cx, 0.265, wallZ + 0.13);
    cabinetGroup.add(soffit);
  }

  exportRoot.add(cabinetGroup);

  // =========================================================================
  // 3. FOUR WHITE CERAMIC BASINS + FOUR AUTO SENSOR FAUCETS + PLUMBING
  // =========================================================================
  const basinsGroup = new THREE.Group();
  basinsGroup.name = '03_Four_Ceramic_Basins';

  const faucetsGroup = new THREE.Group();
  faucetsGroup.name = '04_Four_Auto_Sensor_Faucets';

  const plumbingGroup = new THREE.Group();
  plumbingGroup.name = '06_UnderCounter_Plumbing_Sets';

  const sharedSoftRectGeo =
    config.basinStyle === 'soft-rect-vessel' ? createSoftRectVesselGeometry() : null;

  const faucetRigs: FaucetDynamicRig[] = [];

  dims.basinCentersX.forEach((bx, idx) => {
    const basinIndex = idx as 0 | 1 | 2 | 3;
    const {
      group: basinUnit,
      waterSurfaceY,
      rimTopY,
    } = createCeramicBasinMesh(
      config.basinStyle,
      ceramicMat,
      faucetMetalMat,
      darkRecessMat,
      gasketMat,
      sharedSoftRectGeo,
    );
    basinUnit.name = `Basin_Unit_${idx + 1}`;
    basinUnit.position.set(bx, dims.counterTopY, dims.basinCenterZ);
    basinsGroup.add(basinUnit);

    const { faucetGroup, simGroup, rig } = buildSensorFaucet(
      basinIndex,
      bx,
      dims.counterTopY,
      dims.faucetCenterZ,
      waterSurfaceY,
      rimTopY,
      config.basinStyle === 'undermount',
      faucetMetalMat,
      darkRecessMat,
      textures,
    );
    faucetsGroup.add(faucetGroup);
    simulationRoot.add(simGroup);
    faucetRigs.push(rig);

    const plumbingUnit = buildUnderCounterPlumbing(
      basinIndex,
      bx,
      dims.counterTopY,
      dims.basinCenterZ,
      dims.faucetCenterZ,
      wallZ,
      chromePlumbingMat,
      braidedHoseMat,
      solenoidBoxMat,
    );
    plumbingGroup.add(plumbingUnit);
  });

  exportRoot.add(basinsGroup, faucetsGroup, plumbingGroup);

  // =========================================================================
  // 4. ONE WIDE PANORAMIC BRUSHED-BRASS MIRROR + OVERHEAD LINEAR LED LIGHT BAR
  // =========================================================================
  const { mirrorGroup, mirrorLedMaterial } = buildPanoramicMirror(
    config.mirrorStyle,
    config.mirrorLedOn,
    wallZ,
    brushedBrassMat,
    textures,
  );
  exportRoot.add(mirrorGroup);

  // Compute exact mesh & triangle metrics for the unified exportable GLB model
  let meshCount = 0;
  let triangleCount = 0;
  exportRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshCount += 1;
      const geo = (obj as THREE.Mesh).geometry;
      if (geo.index) {
        triangleCount += Math.floor(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangleCount += Math.floor(geo.attributes.position.count / 3);
      }
    }
  });

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    const cleanupTree = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
            mesh.geometry.dispose();
            disposedGeos.add(mesh.geometry);
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat && !disposedMats.has(mat)) {
              mat.dispose();
              disposedMats.add(mat);
            }
          }
        }
      });
    };

    cleanupTree(exportRoot);
    cleanupTree(simulationRoot);
  };

  return {
    exportRoot,
    simulationRoot,
    mirrorGroup,
    faucetsGroup,
    basinsGroup,
    countertopGroup,
    cabinetGroup,
    plumbingGroup,
    faucetRigs,
    mirrorLedMaterial,
    metrics: {
      meshCount,
      triangleCount,
      partGroups: 6,
    },
    dispose,
  };
}
