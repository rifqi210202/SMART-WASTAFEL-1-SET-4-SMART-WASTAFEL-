import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  computeExplodedOffsets,
  computeThermalReadout,
  isFaucetRunning,
  VANITY_DIMENSIONS,
  VanityConfig,
} from '../three/vanitySpec';
import { createProceduralTextures, ProceduralTextureSet } from '../three/proceduralTextures';
import {
  buildVanityAssembly,
  ModelMetrics,
  VanityAssemblyHandle,
} from '../three/buildVanityAssembly';
import { exportAssemblyToGlb, GlbExportResult } from '../three/exportGlb';

export interface VanityViewportHandle {
  exportGlb: () => Promise<GlbExportResult>;
  resetCamera: () => void;
}

interface VanityViewportProps {
  config: VanityConfig;
  cameraPreset: CameraPresetId;
  cameraRequestNonce: number;
  onMetricsReady: (metrics: ModelMetrics) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _tempColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

export const VanityViewport = forwardRef<VanityViewportHandle, VanityViewportProps>(
  function VanityViewport({ config, cameraPreset, cameraRequestNonce, onMetricsReady }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);
    const [sceneReady, setSceneReady] = useState(false);

    // Keep live state accessible to the single-mount WebGL loop via refs
    const configRef = useRef<VanityConfig>(config);
    configRef.current = config;

    const onMetricsRef = useRef(onMetricsReady);
    onMetricsRef.current = onMetricsReady;

    const assemblyRef = useRef<VanityAssemblyHandle | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const texturesRef = useRef<ProceduralTextureSet | null>(null);
    const requestRenderRef = useRef<() => void>(() => {});
    const triggerCameraPresetRef = useRef<(id: CameraPresetId) => void>(() => {});

    // Track structural rebuild signature (materials/shapes that rebuild geometry)
    const structuralKey = `${config.countertopFinish}|${config.basinStyle}|${config.faucetFinish}|${config.mirrorStyle}`;
    const prevStructuralKeyRef = useRef<string>(structuralKey);

    useImperativeHandle(ref, () => ({
      exportGlb: async () => {
        if (!assemblyRef.current) {
          throw new Error('Model 3D belum siap diekspor.');
        }
        return exportAssemblyToGlb(assemblyRef.current.exportRoot, configRef.current);
      },
      resetCamera: () => {
        triggerCameraPresetRef.current('hero');
      },
    }));

    // Mount Three.js renderer, lighting, studio backdrop, and initial assembly ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf4f3f0);
      scene.fog = new THREE.Fog(0xf4f3f0, 7.5, 16.5);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 40);
      const heroPreset = CAMERA_PRESETS.hero;
      camera.position.set(...heroPreset.position);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      // Studio environment reflections via RoomEnvironment on every device
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Calibrated 3-point warm/cool architectural lighting rig
      const hemiLight = new THREE.HemisphereLight(0xf3f6fa, 0xbdb7ad, 0.72);
      hemiLight.position.set(0, 6, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.55);
      keyLight.position.set(2.8, 4.2, 3.4);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2.4;
      keyLight.shadow.camera.right = 2.4;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xdfe9f5, 0.52);
      fillLight.position.set(-3.2, 2.2, 2.4);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xfff1dc, 0.42);
      rimLight.position.set(0.4, 3.2, -2.5);
      scene.add(rimLight);

      // Elongated softbox reflection panel on hardware GPUs
      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
        const overheadSoftbox = new THREE.RectAreaLight(0xfffbf4, 2.2, 2.4, 0.45);
        overheadSoftbox.position.set(0, 2.45, 0.6);
        overheadSoftbox.lookAt(0, 0.9, 0);
        scene.add(overheadSoftbox);
      }

      // Procedural PBR textures
      const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const textures = createProceduralTextures(maxAnisotropy);
      texturesRef.current = textures;

      // Architectural studio stage (backdrop wall + tiled floor + contact shadow)
      const studioStage = new THREE.Group();
      studioStage.name = 'Studio_Architectural_Stage';

      const floorGeo = new THREE.PlaneGeometry(16, 16);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.floorTileColor,
        roughness: 0.78,
        metalness: 0.02,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = 0;
      floorMesh.receiveShadow = true;
      studioStage.add(floorMesh);

      // Soft radial contact shadow plane directly beneath the 2.86m 4-basin vanity table
      const shadowGeo = new THREE.PlaneGeometry(3.6, 1.45);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: textures.contactShadowAlpha,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.set(0, 0.004, 0);
      studioStage.add(contactShadow);

      // Clean bright architectural studio wall behind the vanity matching the mockup presentation
      const wallZ = -VANITY_DIMENSIONS.tableDepth / 2 - 0.01;
      const wallGeo = new THREE.BoxGeometry(8.6, 3.8, 0.08);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xeae8e3,
        roughness: 0.9,
        metalness: 0.0,
      });
      const wallMesh = new THREE.Mesh(wallGeo, wallMat);
      wallMesh.position.set(0, 1.9, wallZ - 0.04);
      wallMesh.receiveShadow = true;
      studioStage.add(wallMesh);

      // Subtle architectural skirting baseboard along wall bottom
      const skirtingMesh = new THREE.Mesh(
        new THREE.BoxGeometry(8.6, 0.08, 0.014),
        new THREE.MeshStandardMaterial({ color: 0xdedcd6, roughness: 0.78 }),
      );
      skirtingMesh.position.set(0, 0.04, wallZ + 0.007);
      studioStage.add(skirtingMesh);

      scene.add(studioStage);

      // OrbitControls
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...heroPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 0.55;
      controls.maxDistance = 6.2;
      controls.maxPolarAngle = Math.PI * 0.495; // Prevent camera clipping below floor
      controls.minPolarAngle = 0.12;
      controls.update();

      // Build initial 3D vanity assembly and save base positions for exploded view
      const mountAssembly = (cfg: VanityConfig) => {
        if (assemblyRef.current) {
          scene.remove(assemblyRef.current.exportRoot);
          scene.remove(assemblyRef.current.simulationRoot);
          assemblyRef.current.dispose();
        }
        const built = buildVanityAssembly(cfg, textures);
        const explodables = [
          built.mirrorGroup,
          built.faucetsGroup,
          built.basinsGroup,
          built.countertopGroup,
          built.cabinetGroup,
          built.plumbingGroup,
        ];
        for (const grp of explodables) {
          grp.userData.basePosition = grp.position.clone();
        }
        scene.add(built.exportRoot);
        scene.add(built.simulationRoot);
        assemblyRef.current = built;
        onMetricsRef.current(built.metrics);
      };

      mountAssembly(configRef.current);

      // Smooth state animation variables
      let currentExploded = configRef.current.explodedAmount;
      let currentLeverAngle = computeThermalReadout(configRef.current.waterTempC).leverAngleRad;
      let cameraAnimating = false;
      let simElapsed = 0;
      let lastFrameTime = performance.now();

      // Cancel camera glide immediately when the user grabs the viewport
      const onControlStart = () => {
        cameraAnimating = false;
      };
      controls.addEventListener('start', onControlStart);

      // Coalesced on-demand + software-WebGL paced render scheduler
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      };

      const stepScene = (dt: number): boolean => {
        let needsNextFrame = false;
        const cfg = configRef.current;
        const asm = assemblyRef.current;

        // 1. Smooth camera preset glide
        if (cameraAnimating) {
          const factor = isSoftwareGl ? 1 : 1 - Math.exp(-7.5 * dt);
          camera.position.lerp(_camTargetPos, factor);
          controls.target.lerp(_camLookTarget, factor);
          if (
            camera.position.distanceToSquared(_camTargetPos) < 0.0002 &&
            controls.target.distanceToSquared(_camLookTarget) < 0.0002
          ) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camLookTarget);
            cameraAnimating = false;
          } else {
            needsNextFrame = true;
          }
        }

        if (asm) {
          // 2. Smooth exploded assembly separation
          const explodedDiff = Math.abs(cfg.explodedAmount - currentExploded);
          if (explodedDiff > 0.001) {
            currentExploded = isSoftwareGl
              ? cfg.explodedAmount
              : THREE.MathUtils.damp(currentExploded, cfg.explodedAmount, 9, dt);
            if (Math.abs(cfg.explodedAmount - currentExploded) > 0.001) {
              needsNextFrame = true;
            }
          } else {
            currentExploded = cfg.explodedAmount;
          }

          const offsets = computeExplodedOffsets(currentExploded);
          const applyOffset = (grp: THREE.Group, dy: number, dz = 0) => {
            const base = grp.userData.basePosition as THREE.Vector3 | undefined;
            if (!base) return;
            grp.position.set(base.x, base.y + dy, base.z + dz);
          };

          applyOffset(asm.mirrorGroup, offsets.mirrorY, offsets.mirrorZ);
          applyOffset(asm.faucetsGroup, offsets.faucetsY);
          applyOffset(asm.basinsGroup, offsets.basinsY);
          applyOffset(asm.countertopGroup, offsets.countertopY);
          applyOffset(asm.cabinetGroup, offsets.cabinetY);
          applyOffset(asm.plumbingGroup, offsets.plumbingY, offsets.plumbingZ);

          // 3. Mirror Overhead Linear LED state
          asm.mirrorLedMaterial.emissiveIntensity = cfg.mirrorLedOn ? 2.4 : 0.0;
          asm.mirrorLedMaterial.color.setHex(cfg.mirrorLedOn ? 0xfff8e6 : 0xdcd9d0);

          // 4. Thermal mixer lever smooth rotation & automatic IR sensor water simulation
          const thermal = computeThermalReadout(cfg.waterTempC);
          const leverDiff = Math.abs(thermal.leverAngleRad - currentLeverAngle);
          if (leverDiff > 0.002) {
            currentLeverAngle = isSoftwareGl
              ? thermal.leverAngleRad
              : THREE.MathUtils.damp(currentLeverAngle, thermal.leverAngleRad, 10, dt);
            if (Math.abs(thermal.leverAngleRad - currentLeverAngle) > 0.002) {
              needsNextFrame = true;
            }
          } else {
            currentLeverAngle = thermal.leverAngleRad;
          }

          // Hide water streams while exploded so geometry inspection stays clean
          const allowWaterVisual = cfg.sensorActive && currentExploded < 0.08;

          if (allowWaterVisual) {
            simElapsed += dt;
            needsNextFrame = true;
          }

          for (const rig of asm.faucetRigs) {
            rig.leverPivot.rotation.x = currentLeverAngle;
            const running = isFaucetRunning(cfg.sensorActive, cfg.activeBasin, rig.index);

            // Sensor optical LED indicator glows crisp thermal tint when hand detected
            _tempColor.set(running ? thermal.indicatorHex : '#0ea5e9');
            rig.sensorLedMaterial.emissive.copy(_tempColor);
            rig.sensorLedMaterial.emissiveIntensity = running ? 2.6 : 0.14;

            const showFlow = running && allowWaterVisual;
            rig.waterStreamMesh.visible = showFlow;
            rig.waterRippleMesh.visible = showFlow;

            if (showFlow) {
              rig.waterStreamMaterial.color.set(thermal.waterHex);
              const pulse = 1 + Math.sin(simElapsed * 18 + rig.index * 1.4) * 0.06;
              rig.waterStreamMesh.scale.set(pulse, 1, pulse);

              const ripplePhase = (simElapsed * 1.7 + rig.index * 0.33) % 1;
              const rippleScale = 0.55 + ripplePhase * 1.65;
              rig.waterRippleMesh.scale.set(rippleScale, rippleScale, 1);
              rig.waterRippleMaterial.opacity = (1 - ripplePhase) * 0.55;
            }

            const showSteam = showFlow && thermal.steamIntensity > 0.02;
            rig.steamGroup.visible = showSteam;
            if (showSteam) {
              rig.steamMaterial.opacity = thermal.steamIntensity * 0.42;
              rig.steamPuffs.forEach((puff, pIdx) => {
                const phase = (simElapsed * 0.65 + pIdx * 0.21 + rig.index * 0.17) % 1;
                puff.position.y = phase * 0.19;
                puff.position.x = Math.sin(simElapsed * 2.2 + pIdx) * 0.018;
                const sc = 0.65 + phase * 1.15;
                puff.scale.setScalar(sc);
              });
            }
          }
        }

        const controlsChanged = controls.update();
        if (controlsChanged && !isSoftwareGl) {
          needsNextFrame = true;
        }

        return needsNextFrame;
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
          lastFrameTime = now;

          const keepGoing = stepScene(dt);
          renderer.render(scene, camera);

          const finish = () => {
            if (disposed) return;
            renderBusy = false;
            if (renderDirty || keepGoing) {
              requestRender();
            }
          };

          if (isSoftwareGl) {
            afterDraw(finish);
          } else {
            finish();
          }
        });
      };

      requestRenderRef.current = requestRender;

      triggerCameraPresetRef.current = (id: CameraPresetId) => {
        const preset = CAMERA_PRESETS[id];
        _camTargetPos.set(...preset.position);
        _camLookTarget.set(...preset.target);
        cameraAnimating = true;
        requestRender();
      };

      const onControlChange = () => {
        requestRender();
      };
      controls.addEventListener('change', onControlChange);

      // Handle container resize cleanly
      const resizeObserver = new ResizeObserver(() => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        if (w <= 0 || h <= 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      // Handle WebGL context loss gracefully
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // Pre-warm shaders on GPU devices
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      setSceneReady(true);
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', onControlChange);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

        if (assemblyRef.current) {
          assemblyRef.current.dispose();
          assemblyRef.current = null;
        }
        floorGeo.dispose();
        floorMat.dispose();
        shadowGeo.dispose();
        shadowMat.dispose();
        wallGeo.dispose();
        wallMat.dispose();
        textures.dispose();
        envRT.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Rebuild 3D geometry/materials when structural finish/shape changes (without recreating WebGLRenderer!)
    useEffect(() => {
      if (structuralKey === prevStructuralKeyRef.current) return;
      prevStructuralKeyRef.current = structuralKey;

      const scene = sceneRef.current;
      const textures = texturesRef.current;
      if (!scene || !textures) return;

      if (assemblyRef.current) {
        scene.remove(assemblyRef.current.exportRoot);
        scene.remove(assemblyRef.current.simulationRoot);
        assemblyRef.current.dispose();
      }
      const built = buildVanityAssembly(config, textures);
      const explodables = [
        built.mirrorGroup,
        built.faucetsGroup,
        built.basinsGroup,
        built.countertopGroup,
        built.cabinetGroup,
        built.plumbingGroup,
      ];
      for (const grp of explodables) {
        grp.userData.basePosition = grp.position.clone();
      }
      scene.add(built.exportRoot);
      scene.add(built.simulationRoot);
      assemblyRef.current = built;
      onMetricsRef.current(built.metrics);
      requestRenderRef.current();
    }, [structuralKey, config]);

    // Trigger render on dynamic state updates (sensor, temp, mirror LED, exploded slider)
    useEffect(() => {
      requestRenderRef.current();
    }, [
      config.sensorActive,
      config.activeBasin,
      config.waterTempC,
      config.mirrorLedOn,
      config.explodedAmount,
    ]);

    // Trigger camera glide when preset button is pressed
    useEffect(() => {
      if (cameraRequestNonce === 0) return;
      triggerCameraPresetRef.current(cameraPreset);
    }, [cameraPreset, cameraRequestNonce]);

    return (
      <div
        className="relative w-full h-full select-none"
        data-testid="vanity-canvas"
        data-scene-ready={sceneReady ? 'true' : 'false'}
        data-sensor-active={config.sensorActive ? 'true' : 'false'}
        data-temp-c={config.waterTempC}
        data-camera-preset={cameraPreset}
        data-exploded={Math.round(config.explodedAmount * 100)}
      >
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#ECEBE7] text-neutral-800 z-20">
            <div className="max-w-sm px-6 py-5 bg-white border border-neutral-200 rounded-xl shadow-sm text-center">
              <p className="text-sm font-semibold">Koneksi WebGL terputus sementara</p>
              <p className="mt-1 text-xs text-neutral-500">
                Memulihkan tampilan studio 3D secara otomatis...
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
