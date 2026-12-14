/**
 * Static geometry batching utilities for Lorong Bukti.
 * Merges static meshes sharing identical material, UV presence, and shadow flags
 * via Three.js BufferGeometryUtils.mergeGeometries to cut draw calls cleanly.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Exhibit } from "./exhibits";

const _mat4 = new THREE.Matrix4();

function collectUsedGeometries(root: THREE.Object3D, skip: Set<THREE.Mesh>): Set<THREE.BufferGeometry> {
  const used = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && !skip.has(mesh) && mesh.geometry) {
      used.add(mesh.geometry);
    }
  });
  return used;
}

function normalizeGeometry(raw: THREE.BufferGeometry, keepUv: boolean, relMatrix: THREE.Matrix4): THREE.BufferGeometry | null {
  if (!raw.attributes.position || raw.attributes.position.count === 0) return null;
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName === "position" || attrName === "normal") continue;
    if (attrName === "uv" && keepUv) continue;
    g.deleteAttribute(attrName);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (keepUv && !g.attributes.uv) {
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  g.applyMatrix4(relMatrix);
  return g;
}

function canCoalesceColor(m: THREE.Material): boolean {
  if (m.vertexColors) return false;
  const s = m as THREE.MeshPhysicalMaterial;
  if (s.map || s.emissiveMap || s.alphaMap || s.envMap) return false;
  if (m.type === "MeshBasicMaterial") return true;
  if (m.type === "MeshStandardMaterial") return (s.emissive?.getHex?.() ?? 0) === 0;
  return false;
}

function materialVisualKey(m: THREE.Material, ignoreColor: boolean, ignoreOpacity = false): string {
  const s = m as THREE.MeshPhysicalMaterial;
  const quantPbr = ignoreColor && m.type === "MeshStandardMaterial";
  const roughKey = quantPbr ? Math.round((s.roughness ?? 0) * 3) : Math.round((s.roughness ?? 0) * 1e3);
  const metalKey = quantPbr ? Math.round((s.metalness ?? 0) * 3) : Math.round((s.metalness ?? 0) * 1e3);
  const bumpScaleKey = quantPbr ? Math.round((s.bumpScale ?? 0) * 2e2) : Math.round((s.bumpScale ?? 0) * 1e4);
  return [
    m.type,
    ignoreColor ? -2 : (s.color?.getHex?.() ?? -1),
    s.emissive?.getHex?.() ?? -1,
    Math.round((s.emissiveIntensity ?? 0) * 1e3),
    roughKey,
    metalKey,
    Math.round((s.clearcoat ?? 0) * 1e3),
    Math.round((s.clearcoatRoughness ?? 0) * 1e3),
    Math.round((s.envMapIntensity ?? 1) * 1e3),
    m.transparent ? 1 : 0,
    ignoreOpacity ? -2 : Math.round(m.opacity * 1e3),
    m.side,
    m.blending,
    m.depthWrite ? 1 : 0,
    m.depthTest ? 1 : 0,
    m.toneMapped ? 1 : 0,
    s.wireframe ? 1 : 0,
    s.flatShading ? 1 : 0,
    m.vertexColors ? 1 : 0,
    Math.round(m.alphaTest * 1e3),
    m.polygonOffset ? 1 : 0,
    m.polygonOffsetFactor,
    s.map?.id ?? 0,
    s.bumpMap?.id ?? 0,
    bumpScaleKey,
    s.roughnessMap?.id ?? 0,
    s.emissiveMap?.id ?? 0,
    s.alphaMap?.id ?? 0,
  ].join("|");
}

function attachLinearColorAttribute(geometry: THREE.BufferGeometry, color: THREE.Color, scale = 1) {
  const count = geometry.attributes.position.count;
  const arr = new Float32Array(count * 3);
  const r = color.r * scale;
  const g = color.g * scale;
  const b = color.b * scale;
  for (let i = 0; i < count; i += 1) {
    const o = i * 3;
    arr[o] = r;
    arr[o + 1] = g;
    arr[o + 2] = b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(arr, 3));
}

/**
 * Merges eligible static `meshes` into `parent`, grouping by material (or visual properties
 * and optionally vertex colors), UV presence, and shadow flags.
 */
export function mergeBucketMeshes(
  parent: THREE.Object3D,
  meshes: readonly THREE.Mesh[],
  opts?: { removeEmptyParents?: boolean; coalesceByProperties?: boolean; coalesceVertexColors?: boolean },
): THREE.Mesh[] {
  parent.updateWorldMatrix(true, false);
  const invParent = parent.matrixWorld.clone().invert();

  const buckets = new Map<
    string,
    {
      items: THREE.Mesh[];
      mat: THREE.Material;
      useVertexColors: boolean;
      isAdditiveBasic: boolean;
      needsUv: boolean;
      castShadow: boolean;
      receiveShadow: boolean;
      noShadowCast: boolean;
      shadowReceiver: boolean;
    }
  >();
  const matIds = new Map<THREE.Material, number>();
  let nextMatId = 1;

  for (const mesh of meshes) {
    if (!mesh.isMesh || mesh instanceof THREE.InstancedMesh || Array.isArray(mesh.material)) continue;
    if (mesh.userData.noBatch) continue;
    const posAttr = mesh.geometry?.attributes.position;
    if (!posAttr || posAttr.count === 0) continue;

    const mat = mesh.material;
    const vColEligible = Boolean(opts?.coalesceVertexColors) && canCoalesceColor(mat);
    const isAdditiveBasic = vColEligible && mat.type === "MeshBasicMaterial" && mat.blending === THREE.AdditiveBlending;
    let matKey: string;
    if (opts?.coalesceByProperties || vColEligible) {
      matKey = materialVisualKey(mat, vColEligible, isAdditiveBasic);
    } else {
      let id = matIds.get(mat);
      if (id === undefined) {
        id = nextMatId++;
        matIds.set(mat, id);
      }
      matKey = String(id);
    }
    const stdMat = mat as THREE.MeshStandardMaterial;
    const needsUv = Boolean(stdMat.map || stdMat.bumpMap || stdMat.roughnessMap || stdMat.emissiveMap || stdMat.alphaMap);
    const isOpaquePbr =
      (mat.type === "MeshStandardMaterial" || mat.type === "MeshPhysicalMaterial") && !mat.transparent;
    const noShadowCast = Boolean(mesh.userData.noShadowCast);
    const shadowReceiver = Boolean(mesh.userData.shadowReceiver);
    const shadowKey = isOpaquePbr
      ? `${noShadowCast ? 1 : 0}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`
      : "0";
    const key = `${matKey}#${vColEligible ? 1 : 0}|${shadowKey}`;

    let entry = buckets.get(key);
    if (!entry) {
      entry = {
        items: [],
        mat,
        useVertexColors: vColEligible,
        isAdditiveBasic,
        needsUv,
        castShadow: isOpaquePbr ? mesh.castShadow : false,
        receiveShadow: isOpaquePbr ? mesh.receiveShadow : false,
        noShadowCast: isOpaquePbr ? noShadowCast : true,
        shadowReceiver: isOpaquePbr ? shadowReceiver : false,
      };
      buckets.set(key, entry);
    }
    if (isOpaquePbr && shadowReceiver) entry.shadowReceiver = true;
    entry.items.push(mesh);
  }

  const replaced = new Set<THREE.Mesh>();
  const created: THREE.Mesh[] = [];
  const candidateParents = new Set<THREE.Object3D>();
  const oldGeosToCheck = new Set<THREE.BufferGeometry>();

  for (const bucket of buckets.values()) {
    if (bucket.items.length < 2) continue;

    let needVertexColors = false;
    if (bucket.useVertexColors) {
      const firstMat = bucket.mat as THREE.MeshStandardMaterial;
      const firstHex = firstMat.color?.getHex?.() ?? 0xffffff;
      const firstOp = Math.round(firstMat.opacity * 1e3);
      for (let i = 1; i < bucket.items.length; i += 1) {
        const srcMat = bucket.items[i].material as THREE.MeshStandardMaterial;
        const hex = srcMat.color?.getHex?.() ?? 0xffffff;
        if (hex !== firstHex || (bucket.isAdditiveBasic && Math.round(srcMat.opacity * 1e3) !== firstOp)) {
          needVertexColors = true;
          break;
        }
      }
    }

    const clones: THREE.BufferGeometry[] = [];
    const mergedSources: THREE.Mesh[] = [];
    for (const src of bucket.items) {
      src.updateWorldMatrix(true, false);
      _mat4.multiplyMatrices(invParent, src.matrixWorld);
      const norm = normalizeGeometry(src.geometry, bucket.needsUv, _mat4);
      if (!norm) continue;
      if (needVertexColors) {
        const srcMat = src.material as THREE.MeshStandardMaterial;
        attachLinearColorAttribute(norm, srcMat.color, bucket.isAdditiveBasic ? srcMat.opacity : 1);
      }
      clones.push(norm);
      mergedSources.push(src);
    }

    if (clones.length < 2) {
      for (const c of clones) c.dispose();
      continue;
    }

    const merged = mergeGeometries(clones, false);
    for (const c of clones) c.dispose();
    if (!merged) continue;

    merged.computeBoundingSphere();
    merged.computeBoundingBox();

    let finalMat = bucket.mat;
    if (needVertexColors) {
      const cloned = bucket.mat.clone();
      (cloned as THREE.MeshStandardMaterial).color.setHex(0xffffff);
      cloned.vertexColors = true;
      if (bucket.isAdditiveBasic) cloned.opacity = 1;
      finalMat = cloned;
    }

    const mergedMesh = new THREE.Mesh(merged, finalMat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    if (bucket.noShadowCast) mergedMesh.userData.noShadowCast = true;
    if (bucket.shadowReceiver) mergedMesh.userData.shadowReceiver = true;

    parent.add(mergedMesh);
    created.push(mergedMesh);

    for (const src of mergedSources) {
      replaced.add(src);
      oldGeosToCheck.add(src.geometry);
      if (src.parent) {
        if (opts?.removeEmptyParents) candidateParents.add(src.parent);
        src.parent.remove(src);
      }
    }
  }

  if (oldGeosToCheck.size > 0) {
    const stillUsed = collectUsedGeometries(parent, replaced);
    for (const geo of oldGeosToCheck) {
      if (!stillUsed.has(geo)) geo.dispose();
    }
  }

  if (opts?.removeEmptyParents && candidateParents.size > 0) {
    for (const group of candidateParents) {
      let cur: THREE.Object3D | null = group;
      while (cur && cur !== parent) {
        const next: THREE.Object3D | null = cur.parent;
        const protectedObj = Boolean(cur.userData.plinth || cur.userData.markerGroup);
        if (!protectedObj && cur.children.length === 0 && cur.constructor === THREE.Group) {
          next?.remove(cur);
          cur = next;
        } else {
          break;
        }
      }
    }
  }

  return created;
}

function materialSignature(mat: THREE.Material): string {
  const std = mat as THREE.MeshStandardMaterial;
  const col = std.color ? std.color.getHex() : -1;
  const em = std.emissive ? std.emissive.getHex() : -1;
  const emI = typeof std.emissiveIntensity === "number" ? Math.round(std.emissiveIntensity * 1e3) : 0;
  return `${mat.visible ? 1 : 0}|${Math.round(mat.opacity * 1e3)}|${mat.transparent ? 1 : 0}|${col}|${em}|${emI}`;
}

/**
 * Probes an exhibit across its full animation loop, detects rigid-body animated groups,
 * preserves hotspot containers and animated leaves, and merges static sub-meshes inside their
 * nearest owning rigid container using PBR-safe vertex colors.
 */
export function batchStaticExhibit(exhibit: Exhibit): { before: number; after: number } {
  const hotspotObjects = (exhibit.hotspots ?? []).map((h) => h.object);
  const hotspotSet = new Set<THREE.Object3D>(hotspotObjects);

  const probeTimes: number[] = [];
  const dur = Math.max(0.01, exhibit.duration || 1);
  for (let k = 0; k < 16; k += 1) probeTimes.push((k / 16) * dur);
  for (const frac of [0.137, 0.413, 0.729]) probeTimes.push(frac * dur);
  probeTimes.push(exhibit.rest);

  let markerRootSet = new Set<THREE.Object3D>();
  exhibit.group.traverse((obj) => {
    if (obj.userData.markerGroup) markerRootSet.add(obj);
  });

  const underMarker = (obj: THREE.Object3D) => {
    for (let cur: THREE.Object3D | null = obj; cur; cur = cur.parent) {
      if (markerRootSet.has(cur)) return true;
    }
    return false;
  };

  const allNodes: THREE.Object3D[] = [];
  const candidates: THREE.Mesh[] = [];
  exhibit.group.traverse((obj) => {
    if (underMarker(obj)) return;
    allNodes.push(obj);
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh instanceof THREE.InstancedMesh || Array.isArray(mesh.material)) return;
    if (mesh.userData.noBatch) return;
    if (!mesh.geometry?.attributes.position || mesh.geometry.attributes.position.count === 0) return;
    candidates.push(mesh);
  });

  const before = candidates.length;
  if (before < 2) {
    markerRootSet = new Set();
    return { before, after: before };
  }

  const baseLocalMatrix = new Map<THREE.Object3D, number[]>();
  const baseVis = new Map<THREE.Object3D, boolean>();
  const localDynamic = new Set<THREE.Object3D>();
  const baseMatSig = new Map<THREE.Material, string>();
  const dynamicMats = new Set<THREE.Material>();

  for (let p = 0; p < probeTimes.length; p += 1) {
    exhibit.update(probeTimes[p]);

    for (const node of allNodes) {
      if (node.matrixAutoUpdate) node.updateMatrix();
      const els = node.matrix.elements;
      if (p === 0) {
        baseLocalMatrix.set(
          node,
          els.map((v) => Math.round(v * 1e4)),
        );
        baseVis.set(node, node.visible);
        continue;
      }
      if (localDynamic.has(node)) continue;
      if (baseVis.get(node) !== node.visible) {
        localDynamic.add(node);
        continue;
      }
      const prev = baseLocalMatrix.get(node)!;
      for (let i = 0; i < 16; i += 1) {
        if (Math.round(els[i] * 1e4) !== prev[i]) {
          localDynamic.add(node);
          break;
        }
      }
    }

    for (const mesh of candidates) {
      const mat = mesh.material as THREE.Material;
      const sig = materialSignature(mat);
      if (p === 0) {
        if (!baseMatSig.has(mat)) baseMatSig.set(mat, sig);
      } else if (baseMatSig.get(mat) !== sig) {
        dynamicMats.add(mat);
      }
    }
  }

  exhibit.update(exhibit.rest);
  exhibit.group.updateMatrixWorld(true);

  const basePlinthContainer = exhibit.group.children.find((c) => Boolean(c.userData.plinth)) ?? exhibit.group;

  const byContainer = new Map<THREE.Object3D, THREE.Mesh[]>();
  for (const mesh of candidates) {
    if (hotspotSet.has(mesh)) continue;
    if (localDynamic.has(mesh)) continue;
    if (dynamicMats.has(mesh.material as THREE.Material)) continue;

    if (mesh.geometry instanceof THREE.PlaneGeometry) {
      mesh.userData.noShadowCast = true;
    }

    let container: THREE.Object3D = basePlinthContainer;
    for (let cur = mesh.parent; cur; cur = cur.parent) {
      if (cur.userData.plinth && cur.parent === exhibit.group) {
        container = basePlinthContainer;
        break;
      }
      if (cur === exhibit.group) {
        container = basePlinthContainer;
        break;
      }
      if (localDynamic.has(cur) || hotspotSet.has(cur)) {
        container = cur;
        break;
      }
    }

    let bucket = byContainer.get(container);
    if (!bucket) {
      bucket = [];
      byContainer.set(container, bucket);
    }
    bucket.push(mesh);
  }

  for (const [container, bucket] of byContainer) {
    mergeBucketMeshes(container, bucket, {
      removeEmptyParents: false,
      coalesceByProperties: true,
      coalesceVertexColors: true,
    });
  }

  let after = 0;
  exhibit.group.traverse((obj) => {
    if (underMarker(obj)) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh instanceof THREE.InstancedMesh || Array.isArray(mesh.material)) return;
    if (mesh.userData.noBatch) return;
    after += 1;
  });

  return { before, after };
}
