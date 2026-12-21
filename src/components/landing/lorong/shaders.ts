import * as THREE from "three";

export interface VolumetricBeamUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uCamZ: THREE.IUniform<number>;
  uColor: THREE.IUniform<THREE.Color>;
  uOpacity: THREE.IUniform<number>;
}

export interface VolumetricBeamMaterial extends THREE.ShaderMaterial {
  uniforms: VolumetricBeamUniforms;
}

export function createVolumetricBeamMaterial(options?: {
  color?: number;
  opacity?: number;
}): VolumetricBeamMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCamZ: { value: 100 },
      uColor: { value: new THREE.Color(options?.color ?? 0xf4f2ec) },
      uOpacity: { value: options?.opacity ?? 0.14 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vPhase;

      void main() {
        vUv = uv;
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
          vPhase = instanceMatrix[3].z * 0.27 + instanceMatrix[3].x * 0.19;
        #else
          vPhase = modelMatrix[3].z * 0.27 + modelMatrix[3].x * 0.19;
        #endif
        worldPos = modelMatrix * worldPos;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCamZ;
      uniform vec3 uColor;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vPhase;

      void main() {
        float edgeLeft = smoothstep(0.0, 0.28, vUv.x);
        float edgeRight = 1.0 - smoothstep(0.72, 1.0, vUv.x);
        float horiz = pow(edgeLeft * edgeRight, 1.25);

        float topFade = 1.0 - smoothstep(0.86, 1.0, vUv.y);
        float bottomFade = smoothstep(0.0, 0.26, vUv.y);
        float vert = topFade * bottomFade * (0.38 + 0.62 * pow(vUv.y, 0.8));

        float rayA = 0.74 + 0.26 * sin(vUv.x * 16.0 - uTime * 0.52 + vPhase);
        float rayB = 0.84 + 0.16 * sin(vUv.x * 29.0 + vUv.y * 3.8 + uTime * 0.34 - vPhase * 1.4);

        float moteField =
          sin(vWorldPos.x * 8.4 + uTime * 0.58 + vWorldPos.z * 1.9) *
          sin(vWorldPos.y * 6.8 - uTime * 0.38 + vPhase) *
          sin(vUv.x * 22.0 + vUv.y * 11.0 - uTime * 0.85);
        float motes = smoothstep(0.56, 0.96, moteField) * 0.52;

        float camDist = abs(vWorldPos.z - uCamZ);
        float nearFade = 0.2 + 0.8 * smoothstep(2.2, 7.5, camDist);
        float breathe = 0.88 + 0.12 * sin(uTime * 0.45 + vPhase);
        float alpha = uOpacity * horiz * vert * (rayA * rayB + motes) * breathe * nearFade;
        vec3 tint = mix(uColor * 0.88, vec3(0.99, 0.95, 0.86), horiz * 0.44 + motes * 0.55);

        gl_FragColor = vec4(tint, clamp(alpha, 0.0, 0.85));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return mat as VolumetricBeamMaterial;
}

export interface FiberRiverUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uFlowPhase: THREE.IUniform<number>;
  uRush: THREE.IUniform<number>;
  uSurge: THREE.IUniform<number>;
  uLeftColor: THREE.IUniform<THREE.Color>;
  uRightColor: THREE.IUniform<THREE.Color>;
}

export interface FiberRiverMaterial extends THREE.ShaderMaterial {
  uniforms: FiberRiverUniforms;
}

export function createFiberRiverMaterial(options?: {
  leftColor?: number;
  rightColor?: number;
}): FiberRiverMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlowPhase: { value: 0 },
      uRush: { value: 0 },
      uSurge: { value: 0 },
      uLeftColor: { value: new THREE.Color(options?.leftColor ?? 0xd8a66c) },
      uRightColor: { value: new THREE.Color(options?.rightColor ?? 0x6aa8ff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vSide;

      void main() {
        vUv = uv;
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
          vSide = instanceMatrix[3].x >= 0.0 ? 1.0 : 0.0;
        #else
          vSide = modelMatrix[3].x >= 0.0 ? 1.0 : 0.0;
        #endif
        worldPos = modelMatrix * worldPos;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowPhase;
      uniform float uRush;
      uniform float uSurge;
      uniform vec3 uLeftColor;
      uniform vec3 uRightColor;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vSide;

      void main() {
        float centerDist = abs(vUv.x - 0.5) * 2.0;
        float core = exp(-centerDist * centerDist * 14.0);
        float halo = exp(-centerDist * centerDist * 3.4) * 0.45;

        float endFade = smoothstep(0.0, 0.03, vUv.y) * (1.0 - smoothstep(0.97, 1.0, vUv.y));

        float waveA = sin(vWorldPos.z * 0.72 + uFlowPhase * 4.2 + vSide * 1.35);
        float packetA = smoothstep(0.32, 0.98, waveA);

        float waveB = sin(vWorldPos.z * 1.95 + uFlowPhase * 8.6 - vSide * 2.1);
        float packetB = smoothstep(0.68, 0.99, waveB);

        float ripple = 0.76 + 0.24 * sin(vWorldPos.z * 0.25 + uTime * 1.1 + vSide * 1.57);
        float energy = (core * (0.58 + 0.48 * packetA + 0.55 * packetB * (0.45 + uRush)) + halo * (0.36 + 0.28 * uRush)) * (1.0 + uSurge * 1.15);
        float alpha = clamp(energy * endFade * ripple * (0.52 + 0.34 * uRush + 0.22 * uSurge), 0.0, 0.96);

        vec3 baseColor = mix(uLeftColor, uRightColor, vSide);
        vec3 hotCore = mix(baseColor, vec3(0.99, 0.96, 0.88), clamp(core * (0.35 + 0.45 * packetB) + uSurge * 0.25, 0.0, 0.9));

        gl_FragColor = vec4(hotCore, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return mat as FiberRiverMaterial;
}

export interface HoverBeaconUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uColor: THREE.IUniform<THREE.Color>;
  uIntensity: THREE.IUniform<number>;
}

export interface HoverBeaconMaterial extends THREE.ShaderMaterial {
  uniforms: HoverBeaconUniforms;
}

export function createHoverBeaconMaterial(): HoverBeaconMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x6aa8ff) },
      uIntensity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;

      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        float outerRing = 1.0 - smoothstep(0.012, 0.042, abs(r - 0.84));
        float outerDash = 0.45 + 0.55 * smoothstep(-0.15, 0.35, sin(angle * 8.0 - uTime * 1.45));

        float innerRing = 1.0 - smoothstep(0.008, 0.032, abs(r - 0.62));
        float innerDash = 0.5 + 0.5 * smoothstep(-0.2, 0.4, sin(angle * 4.0 + uTime * 1.1));

        float cardinal = (1.0 - smoothstep(0.01, 0.035, abs(r - 0.92))) *
          smoothstep(0.86, 0.99, abs(cos(angle * 2.0)));

        float coreGlow = (1.0 - smoothstep(0.0, 0.72, r)) * 0.24;
        float edgeMask = 1.0 - smoothstep(0.88, 1.0, r);
        float pulse = 0.86 + 0.14 * sin(uTime * 3.1);

        float lum = (outerRing * outerDash * 0.95 + innerRing * innerDash * 0.62 + cardinal * 0.75 + coreGlow) * edgeMask * pulse;
        float alpha = clamp(lum * uIntensity, 0.0, 0.88);
        vec3 col = mix(uColor, vec3(1.0, 0.97, 0.9), clamp(outerRing * 0.5 + cardinal * 0.6, 0.0, 0.7));

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return mat as HoverBeaconMaterial;
}

export interface GateWaveUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uTrigger: THREE.IUniform<number>;
  uSealed: THREE.IUniform<number>;
  uColor: THREE.IUniform<THREE.Color>;
}

export interface GateWaveMaterial extends THREE.ShaderMaterial {
  uniforms: GateWaveUniforms;
}

export function createGateWaveMaterial(options?: { color?: number }): GateWaveMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTrigger: { value: 0 },
      uSealed: { value: 0 },
      uColor: { value: new THREE.Color(options?.color ?? 0x6aa8ff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTrigger;
      uniform float uSealed;
      uniform vec3 uColor;

      varying vec2 vUv;

      void main() {
        float xNorm = abs(vUv.x - 0.5) * 2.0;
        float jambFocus = smoothstep(0.35, 0.92, xNorm) * (1.0 - smoothstep(0.92, 1.0, xNorm));
        float archFocus = smoothstep(0.72, 0.96, vUv.y) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
        float archMask = clamp(jambFocus + archFocus * (1.0 - smoothstep(0.88, 1.0, xNorm)), 0.0, 1.0);

        float vertMask = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
        float chevron = pow(0.5 + 0.5 * sin((vUv.y - uTime * 0.45) * 26.0 - xNorm * 4.5), 3.0);

        float sweepPos = 1.0 - clamp(uTrigger, 0.0, 1.0);
        float sweepBand = exp(-pow((vUv.y - sweepPos) * 5.2, 2.0)) * uTrigger;
        float centerShimmer = (1.0 - smoothstep(0.0, 0.95, xNorm)) * sweepBand * 0.65;

        vec3 sealedEmerald = vec3(0.37, 0.75, 0.56);
        vec3 baseTint = mix(uColor, sealedEmerald, uSealed * 0.72);
        vec3 col = mix(baseTint, vec3(0.99, 0.95, 0.85), clamp(sweepBand * 0.65 + uSealed * 0.18, 0.0, 0.8));

        float idleGlow = (0.045 + 0.11 * uSealed) * archMask * (0.45 + 0.55 * chevron);
        float surgeGlow = (0.34 * uTrigger * archMask + centerShimmer) * vertMask;
        float alpha = clamp((idleGlow * vertMask) + surgeGlow, 0.0, 0.68);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return mat as GateWaveMaterial;
}

export interface FloorCausticUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uCamZ: THREE.IUniform<number>;
  uCamX: THREE.IUniform<number>;
  uRush: THREE.IUniform<number>;
  uSurge: THREE.IUniform<number>;
  uGold: THREE.IUniform<THREE.Color>;
  uEmerald: THREE.IUniform<THREE.Color>;
}

export interface FloorCausticMaterial extends THREE.ShaderMaterial {
  uniforms: FloorCausticUniforms;
}

export function createFloorCausticMaterial(): FloorCausticMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCamZ: { value: 16 },
      uCamX: { value: 0 },
      uRush: { value: 0 },
      uSurge: { value: 0 },
      uGold: { value: new THREE.Color(0xe4d7b9) },
      uEmerald: { value: new THREE.Color(0xb2b5b8) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCamZ;
      uniform float uCamX;
      uniform float uRush;
      uniform float uSurge;
      uniform vec3 uGold;
      uniform vec3 uEmerald;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        float dz = vWorldPos.z - uCamZ;
        float dx = vWorldPos.x - uCamX;
        float dist = length(vec2(dx, dz));

        // Mask center trench carefully so glass & fiber river stay crisp while polished terrazzo gleans outside +/-0.95m
        float laneMask = smoothstep(0.88, 1.32, abs(vWorldPos.x));
        float edgeMask = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x)
          * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float fogFade = 1.0 - smoothstep(14.0, 44.0, dist);

        // Parallax skylight & chandelier specular pools gliding with visitor camera position
        float aisleStreak = exp(-pow((abs(vWorldPos.x) - 2.7) * 0.85, 2.0));
        float centerSpec = exp(-pow(vWorldPos.x * 1.15, 2.0)) * 0.25;
        float specularWave = pow(0.5 + 0.5 * sin(vWorldPos.z * 0.628 - dz * 0.14), 3.0);
        float skySheen = (aisleStreak + centerSpec) * specularWave * 0.58;

        // Subtle interfering architectural light caustics across terrazzo tiles
        float w1 = sin(vWorldPos.x * 1.45 + vWorldPos.z * 0.42 + uTime * 0.55);
        float w2 = sin(vWorldPos.x * -1.1 + vWorldPos.z * 0.68 - uTime * 0.38);
        float caustic = pow(clamp(0.5 + 0.25 * (w1 + w2), 0.0, 1.0), 4.0) * (0.45 + 0.55 * laneMask);

        // Soft warm ambient halo trailing visitor footsteps
        float footPool = exp(-dist * dist * 0.022) * (0.34 + uRush * 0.26 + uSurge * 0.32);

        float rightWeight = smoothstep(-2.4, 2.4, vWorldPos.x);
        float tintMix = clamp(rightWeight * 0.42 + (0.5 + 0.5 * w2) * 0.18 + uSurge * 0.2, 0.0, 0.72);
        vec3 col = mix(uGold, uEmerald, tintMix);
        col = mix(col, vec3(0.99, 0.95, 0.88), clamp(specularWave * 0.35 + footPool * 0.25, 0.0, 0.5));

        float energy = (skySheen * (0.35 + 0.65 * laneMask) + caustic * 0.22 + footPool * laneMask) * edgeMask * fogFade;
        float alpha = clamp(energy * 0.28, 0.0, 0.14);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  return mat as FloorCausticMaterial;
}

export interface LivingDustUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uCamZ: THREE.IUniform<number>;
  uPixelRatio: THREE.IUniform<number>;
}

export interface LivingDustMaterial extends THREE.ShaderMaterial {
  uniforms: LivingDustUniforms;
}

export function createLivingDustMaterial(pixelRatio = 1): LivingDustMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCamZ: { value: 16 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uCamZ;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vTwinkle;
      varying float vFade;

      void main() {
        vec3 pos = position;
        pos.x += sin(uTime * 0.34 + aPhase * 6.28318) * 0.38;
        float yNorm = fract((pos.y - 0.45 + uTime * 0.09 + aPhase * 3.1) / 6.2);
        pos.y = 0.45 + yNorm * 6.2;
        pos.z += cos(uTime * 0.22 + aPhase * 4.7) * 0.45;

        vColor = aColor;
        vTwinkle = 0.45 + 0.55 * sin(uTime * (1.2 + fract(aPhase * 7.3) * 1.4) + aPhase * 19.0);
        float zDist = abs(pos.z - uCamZ);
        vFade = (1.0 - smoothstep(22.0, 52.0, zDist)) * smoothstep(0.7, 2.2, zDist);

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (240.0 / max(-mvPos.z, 1.0)), 1.5, 16.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vFade;

      void main() {
        float dist = length(gl_PointCoord - 0.5);
        if (dist > 0.5) discard;
        float core = exp(-dist * dist * 16.0);
        float halo = smoothstep(0.5, 0.05, dist) * 0.42;
        float alpha = (core * 0.8 + halo) * vTwinkle * vFade * 0.52;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return mat as LivingDustMaterial;
}
