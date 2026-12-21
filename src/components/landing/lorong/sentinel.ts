/**
 * FUSE Sentinel Companion Drone + Interactive Simulation Pulse System.
 * Floats cleanly in the foyer & gallery, glides to hovered/inspected 3D exhibits
 * with a holographic scanner cone, and triggers celebratory energy bursts when
 * users run live FUSE simulations.
 */
import * as THREE from "three";
import { mergeBucketMeshes } from "./batch";
import type { HotspotRole } from "./content";

export interface SentinelState {
  entered: boolean;
  camPos: THREE.Vector3;
  camYaw: number;
  targetPos: THREE.Vector3 | null;
  targetRole: HotspotRole;
  inspecting: boolean;
  activeMotion: boolean;
  still: boolean;
  rush?: number;
}

export interface SentinelDrone {
  group: THREE.Group;
  triggerPulse(origin: THREE.Vector3, tintHex?: number): void;
  update(time: number, dt: number, state: SentinelState): void;
}

const SHARD_COUNT = 18;

export function createSentinelDrone(scene: THREE.Scene): SentinelDrone {
  const group = new THREE.Group();
  group.position.set(2.35, 3.65, 16.5);
  group.userData.sentinelDrone = true;

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x111c33, metalness: 0.62, roughness: 0.32 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x36383b, metalness: 0.56, roughness: 0.3 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb2b5b8, metalness: 0.72, roughness: 0.26 });

  const body = new THREE.Group();
  group.add(body);
  const staticParts: THREE.Mesh[] = [];

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.22, 6), hullMat);
  core.userData.noShadowCast = true;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.08, 6), brassMat);
  topCap.position.y = 0.14;
  topCap.userData.noShadowCast = true;
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.07, 0.07, 6), brassMat);
  botCap.position.y = -0.14;
  botCap.userData.noShadowCast = true;
  body.add(core, topCap, botCap);
  staticParts.push(core, topCap, botCap);

  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.013, 8, 28), brassMat);
  ringOuter.userData.noShadowCast = true;
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.01, 8, 24), steelMat);
  ringInner.rotation.x = Math.PI / 3;
  ringInner.userData.noShadowCast = true;
  body.add(ringOuter, ringInner);

  for (const sx of [-1, 1] as const) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.04), brassMat);
    arm.position.set(sx * 0.21, 0.02, -0.02);
    arm.userData.noShadowCast = true;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.16, 8), steelMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx * 0.28, 0.02, -0.02);
    pod.userData.noShadowCast = true;
    const thruster = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.008, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0x5fbf8f, transparent: true, opacity: 0.72, toneMapped: false }),
    );
    thruster.rotation.x = Math.PI / 2;
    thruster.position.set(sx * 0.28, -0.06, -0.02);
    thruster.userData.noShadowCast = true;
    body.add(arm, pod, thruster);
    staticParts.push(arm, pod);
  }

  const eyeBezel = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.012, 8, 20), brassMat);
  eyeBezel.position.set(0, 0.01, 0.15);
  eyeBezel.userData.noShadowCast = true;
  staticParts.push(eyeBezel);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x93c0ff, toneMapped: false });
  const eyeCore = new THREE.Mesh(new THREE.CircleGeometry(0.068, 16), eyeMat);
  eyeCore.position.set(0, 0.01, 0.155);
  eyeCore.userData.noShadowCast = true;
  body.add(eyeBezel, eyeCore);

  const mergedChassis = mergeBucketMeshes(body, staticParts, {
    removeEmptyParents: false,
    coalesceByProperties: true,
    coalesceVertexColors: true,
  });
  for (const m of mergedChassis) m.userData.noShadowCast = true;
  group.scale.setScalar(0.68);

  const plumeGeo = new THREE.ConeGeometry(0.044, 0.22, 10, 1, true);
  plumeGeo.rotateX(Math.PI);
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0x5fbf8f,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const plumeMesh = new THREE.InstancedMesh(plumeGeo, plumeMat, 2);
  plumeMesh.userData.noShadowCast = true;
  plumeMesh.frustumCulled = false;
  const plumeMat4 = new THREE.Matrix4();
  plumeMat4.makeTranslation(-0.28, -0.17, -0.02);
  plumeMesh.setMatrixAt(0, plumeMat4);
  plumeMat4.makeTranslation(0.28, -0.17, -0.02);
  plumeMesh.setMatrixAt(1, plumeMat4);
  plumeMesh.instanceMatrix.needsUpdate = true;
  body.add(plumeMesh);

  const droneLight = new THREE.PointLight(0xf4f2ec, 2.6, 7.5, 2);
  droneLight.position.set(0, -0.08, 0.22);
  droneLight.userData.sentinelLight = true;
  group.add(droneLight);

  const hoverHaloMat = new THREE.MeshBasicMaterial({
    color: 0x6aa8ff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const hoverHalo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 24), hoverHaloMat);
  hoverHalo.rotation.x = -Math.PI / 2;
  hoverHalo.position.y = -0.22;
  hoverHalo.userData.noShadowCast = true;
  group.add(hoverHalo);

  // Holographic scanner beam cone extending along +Z from drone eye when inspecting/hovering
  const coneGeo = new THREE.ConeGeometry(0.46, 1.0, 18, 1, true);
  coneGeo.translate(0, -0.5, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const scanMat = new THREE.MeshBasicMaterial({
    color: 0x6aa8ff,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const scanCone = new THREE.Mesh(coneGeo, scanMat);
  scanCone.position.set(0, 0.01, 0.16);
  scanCone.visible = false;
  scanCone.userData.noShadowCast = true;
  group.add(scanCone);

  scene.add(group);

  // Interactive 3D Simulation Burst Rig (hidden cleanly at rest -> zero resting GPU cost)
  const simRingMat = new THREE.MeshBasicMaterial({
    color: 0x5fbf8f,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const simRing = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.028, 8, 32), simRingMat);
  simRing.rotation.x = -Math.PI / 2;
  simRing.visible = false;
  simRing.userData.noShadowCast = true;

  const simShardMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const simShardMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.055, 0), simShardMat, SHARD_COUNT);
  simShardMesh.visible = false;
  simShardMesh.frustumCulled = false;
  simShardMesh.userData.noShadowCast = true;
  scene.add(simRing, simShardMesh);

  const shardDirs = Array.from({ length: SHARD_COUNT }, (_, i) => {
    const a = (i / SHARD_COUNT) * Math.PI * 2;
    return {
      dx: Math.cos(a) * (0.9 + (i % 3) * 0.45),
      dy: 0.95 + (i % 4) * 0.42,
      dz: Math.sin(a) * (0.9 + (i % 3) * 0.45),
      spin: 2.5 + (i % 5) * 0.8,
    };
  });

  const wantPos = new THREE.Vector3(2.35, 3.65, 16.5);
  const lookTarget = new THREE.Vector3(0, 2.2, 10);
  const offsetDir = new THREE.Vector3();
  const pulseOrigin = new THREE.Vector3();
  const pulseColor = new THREE.Color(0x5fbf8f);
  const shardColor = new THREE.Color();
  const mShard = new THREE.Matrix4();
  const qShard = new THREE.Quaternion();
  const eShard = new THREE.Euler();
  const pShard = new THREE.Vector3();
  const sShard = new THREE.Vector3();
  let pulseRemaining = 0;
  let spinRoll = 0;

  return {
    group,
    triggerPulse(origin, tintHex = 0x5fbf8f) {
      pulseOrigin.copy(origin);
      pulseColor.setHex(tintHex);
      pulseRemaining = 1.35;
      spinRoll = Math.PI * 2;
      simRing.visible = true;
      simRing.position.set(origin.x, 0.06, origin.z);
      simRingMat.color.copy(pulseColor);
      simShardMesh.visible = true;
      for (let i = 0; i < SHARD_COUNT; i += 1) {
        shardColor.copy(pulseColor).lerp(new THREE.Color(0xf7f8fa), (i % 3) * 0.25);
        simShardMesh.setColorAt(i, shardColor);
      }
      if (simShardMesh.instanceColor) simShardMesh.instanceColor.needsUpdate = true;
    },
    update(time, dt, state) {
      const bob = state.still ? 0 : Math.sin(time * 2.15) * 0.095;
      const roleHex = state.targetRole === "action" ? 0x6aa8ff : 0x5fbf8f;
      const speedFactor = Math.min(1, state.rush ?? 0);
      eyeMat.color.setHex(state.targetPos ? roleHex : 0x93c0ff);
      hoverHaloMat.color.setHex(state.targetPos ? roleHex : 0x6aa8ff);
      droneLight.color.setHex(state.targetPos ? roleHex : 0x6aa8ff);
      const baseLight = state.entered ? (state.targetPos ? 4.1 : 3.2) : 2.6;
      const pulseBoost = pulseRemaining > 0 ? (pulseRemaining / 1.35) * 2.0 : 0;
      const waveLight = state.activeMotion ? 0.25 * Math.sin(time * 3.1) : 0;
      droneLight.intensity = baseLight + pulseBoost + waveLight;
      plumeMat.color.setHex(state.targetPos ? roleHex : 0x5fbf8f);
      plumeMat.opacity = (0.34 + speedFactor * 0.28) * (state.activeMotion ? 0.85 + 0.15 * Math.sin(time * 9.5) : 1);

      if (!state.entered) {
        wantPos.set(2.35, 3.65 + bob, 16.5);
        lookTarget.set(0.2, 2.55, 22.0);
        scanCone.visible = false;
      } else if (state.targetPos) {
        // Position Sentinel just inward/above target so scan cone clearly bathes machine without occluding inspect
        const sideSign = state.targetPos.x >= 0 ? -1 : 1;
        offsetDir.set(sideSign * 1.45, 0.85 + bob * 0.6, state.inspecting ? 0.92 : 0.45);
        wantPos.copy(state.targetPos).add(offsetDir);
        wantPos.y = Math.max(2.15, Math.min(4.8, wantPos.y));
        lookTarget.copy(state.targetPos);
        const dist = Math.max(0.6, Math.min(3.4, group.position.distanceTo(state.targetPos)));
        scanCone.visible = true;
        scanCone.scale.set(1, 1, dist / 0.68);
        scanMat.color.setHex(roleHex);
        scanMat.opacity = 0.11 + 0.06 * (0.5 + 0.5 * Math.sin(time * 4.5));
      } else {
        const forwardX = Math.sin(state.camYaw + 0.36);
        const forwardZ = -Math.cos(state.camYaw + 0.36);
        const hoverX = Math.max(-3.0, Math.min(3.0, state.camPos.x + forwardX * 3.55));
        wantPos.set(hoverX, 3.02 + bob, state.camPos.z + forwardZ * 3.55);
        lookTarget.set(hoverX + Math.sin(state.camYaw) * 4, 2.55, wantPos.z - Math.cos(state.camYaw) * 4);
        scanCone.visible = false;
      }

      const blend = state.still ? 1 : 1 - Math.exp(-Math.max(dt, 1 / 120) * 5.2);
      group.position.lerp(wantPos, Math.min(1, Math.max(0.04, blend)));
      group.lookAt(lookTarget);

      if (state.activeMotion) {
        ringOuter.rotation.y = time * 1.35;
        ringOuter.rotation.x = Math.sin(time * 0.9) * 0.38;
        ringInner.rotation.z = -time * 1.75;
        body.rotation.x = state.still ? 0 : -speedFactor * 0.22;
        hoverHaloMat.opacity = 0.32 + 0.22 * (0.5 + 0.5 * Math.sin(time * 3.8));
        if (spinRoll > 0.01) {
          spinRoll = Math.max(0, spinRoll - dt * 10.5);
          body.rotation.z = spinRoll;
        } else {
          body.rotation.z = 0;
        }

        if (pulseRemaining > 0) {
          pulseRemaining = Math.max(0, pulseRemaining - dt);
          const p = 1 - pulseRemaining / 1.35;
          simRing.position.set(pulseOrigin.x, 0.06 + p * 0.65, pulseOrigin.z);
          simRing.scale.setScalar(0.65 + p * 2.4);
          simRingMat.opacity = 0.88 * (1 - p);
          simShardMat.opacity = 0.92 * (1 - p * p);
          shardDirs.forEach((sd, idx) => {
            pShard.set(
              pulseOrigin.x + sd.dx * p,
              Math.max(0.08, pulseOrigin.y * (1 - p * 0.2) + sd.dy * Math.sin(p * Math.PI * 0.78)),
              pulseOrigin.z + sd.dz * p,
            );
            eShard.set(time * sd.spin + idx, time * sd.spin * 0.8, p * 4);
            qShard.setFromEuler(eShard);
            const sc = Math.max(0.01, (1 - p) * 1.35);
            sShard.setScalar(sc);
            mShard.compose(pShard, qShard, sShard);
            simShardMesh.setMatrixAt(idx, mShard);
          });
          simShardMesh.instanceMatrix.needsUpdate = true;
          if (pulseRemaining <= 0) {
            simRing.visible = false;
            simShardMesh.visible = false;
          }
        }
      }
    },
  };
}
