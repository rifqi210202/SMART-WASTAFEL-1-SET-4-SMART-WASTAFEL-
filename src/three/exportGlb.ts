import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildGlbFilename, VanityConfig } from './vanitySpec';

export interface GlbExportResult {
  filename: string;
  byteLength: number;
  meshCount: number;
  validHeader: boolean;
}

/**
 * Serializes the unified 3D vanity + 3 basins + 3 automatic sensor faucets + plumbing + panoramic mirror
 * into a single binary glTF 2.0 (.glb) file and triggers a browser download.
 */
export async function exportAssemblyToGlb(
  exportRoot: THREE.Object3D,
  config: VanityConfig,
): Promise<GlbExportResult> {
  const exporter = new GLTFExporter();

  // Temporarily snapshot and reset any exploded-view offsets so exported GLB is properly assembled
  const savedPositions: Array<{ obj: THREE.Object3D; pos: THREE.Vector3 }> = [];
  for (const child of exportRoot.children) {
    if (child.userData.basePosition instanceof THREE.Vector3) {
      savedPositions.push({ obj: child, pos: child.position.clone() });
      child.position.copy(child.userData.basePosition);
    }
  }
  exportRoot.updateMatrixWorld(true);

  let meshCount = 0;
  exportRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshCount += 1;
  });

  try {
    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        exportRoot,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(result);
          } else {
            reject(new Error('GLTFExporter tidak menghasilkan binary GLB ArrayBuffer.'));
          }
        },
        (error) => {
          reject(error instanceof Error ? error : new Error('Gagal mengekspor model GLB.'));
        },
        {
          binary: true,
          onlyVisible: true,
          maxTextureSize: 1024,
        },
      );
    });

    // Validate glTF 2.0 binary magic header ("glTF" = 0x46546C67 little-endian)
    const view = new DataView(buffer);
    const magic = view.byteLength >= 12 ? view.getUint32(0, true) : 0;
    const version = view.byteLength >= 12 ? view.getUint32(4, true) : 0;
    const validHeader = magic === 0x46546c67 && version === 2;

    const filename = buildGlbFilename(config);
    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 5000);

    return {
      filename,
      byteLength: buffer.byteLength,
      meshCount,
      validHeader,
    };
  } finally {
    // Restore exploded offsets if active
    for (const item of savedPositions) {
      item.obj.position.copy(item.pos);
    }
    exportRoot.updateMatrixWorld(true);
  }
}
