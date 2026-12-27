import * as THREE from 'three';

/* ============================================================
   Custom GLSL Shaders:
   1. Gerstner Wave-Spectrum + Planar Reflection Ocean
   2. Radial God Rays (Crepuscular Rays) + Anamorphic Lens Flare
   3. Wind-Sway Instanced Grass (onBeforeCompile)
   ============================================================ */

/**
 * Multi-directional Gerstner Wave + Real-Time Planar Reflection Ocean Material
 */
export function createOceanMaterial(reflectionTexture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
      uSunColor: { value: new THREE.Color('#fff7df') },
      uDeepColor: { value: new THREE.Color('#045c70') },
      uShallowColor: { value: new THREE.Color('#1cc9d4') },
      uSkyHorizon: { value: new THREE.Color('#c8f3fc') },
      uFogColor: { value: new THREE.Color('#bfeefa') },
      uFogNear: { value: 360.0 },
      uFogFar: { value: 1120.0 },
      uReflectionMap: { value: reflectionTexture },
      uTextureMatrix: { value: new THREE.Matrix4() },
      uUseReflection: { value: 1.0 },
    },
    vertexShader: `
      uniform float uTime;
      uniform mat4 uTextureMatrix;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec4 vReflCoord;
      varying float vWaveCrest;

      // Gerstner wave helper: returns displacement and accumulates tangent/binormal
      vec3 gerstnerWave(vec2 pos, vec2 dir, float steepness, float wavelength, inout vec3 tangent, inout vec3 binormal) {
        float k = 6.2831853 / wavelength;
        float c = sqrt(9.8 / k);
        vec2 d = normalize(dir);
        float f = k * (dot(d, pos) - c * uTime);
        float a = steepness / k;

        tangent += vec3(
          -d.x * d.x * (steepness * sin(f)),
          d.x * (steepness * cos(f)),
          -d.x * d.y * (steepness * sin(f))
        );
        binormal += vec3(
          -d.x * d.y * (steepness * sin(f)),
          d.y * (steepness * cos(f)),
          -d.y * d.y * (steepness * sin(f))
        );

        return vec3(
          d.x * (a * cos(f)),
          a * sin(f),
          d.y * (a * cos(f))
        );
      }

      void main() {
        vec4 worldBase = modelMatrix * vec4(position, 1.0);
        vec2 p = worldBase.xz;

        vec3 tangent = vec3(1.0, 0.0, 0.0);
        vec3 binormal = vec3(0.0, 0.0, 1.0);
        vec3 disp = vec3(0.0);

        // 4 directional swells creating realistic wave spectrum
        disp += gerstnerWave(p, vec2(0.85, 0.52), 0.18, 42.0, tangent, binormal);
        disp += gerstnerWave(p, vec2(-0.62, 0.78), 0.15, 27.0, tangent, binormal);
        disp += gerstnerWave(p, vec2(0.32, -0.94), 0.12, 16.0, tangent, binormal);
        disp += gerstnerWave(p, vec2(-0.92, -0.38), 0.09, 9.5, tangent, binormal);

        // Attenuate wave height smoothly near the island sandbar so swells never clip the runway
        float islandDistV = length(vec2(p.x / 72.0, p.y / 108.0));
        float waveDamp = smoothstep(0.85, 1.45, islandDistV);
        disp *= waveDamp;

        vec4 displacedWorld = worldBase + vec4(disp, 0.0);
        vWorldPos = displacedWorld.xyz;
        vNormal = normalize(mix(vec3(0.0, 1.0, 0.0), cross(binormal, tangent), waveDamp));
        vWaveCrest = clamp(disp.y * 0.75 + 0.35, 0.0, 1.0);
        vReflCoord = uTextureMatrix * displacedWorld;

        gl_Position = projectionMatrix * viewMatrix * displacedWorld;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform sampler2D uReflectionMap;
      uniform float uUseReflection;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec4 vReflCoord;
      varying float vWaveCrest;

      // High-frequency procedural choppy ripple normal perturbation
      vec2 rippleGrad(vec2 p, float t) {
        float a = sin(p.x * 0.55 + t * 2.1) * cos(p.y * 0.48 - t * 1.6);
        float b = sin(p.x * 1.25 - t * 2.9 + p.y * 0.92) * 0.5;
        float c = cos(p.y * 1.75 + t * 2.4 - p.x * 1.1) * 0.35;
        return vec2(a * 0.4 + b + c * 0.5, a * 0.35 - b * 0.6 + c);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        vec2 rg = rippleGrad(p, uTime);
        vec3 N = normalize(vNormal + vec3(rg.x * 0.16, 0.0, rg.y * 0.16));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Island shoreline proximity for depth-based turquoise absorption & foam
        float islandDist = length(vec2(p.x / 72.0, p.y / 108.0));
        float shallowMask = 1.0 - smoothstep(0.85, 1.85, islandDist);

        // Subsurface scattering tint in wave crests + shallow turquoise water
        vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(shallowMask * 0.88 + vWaveCrest * 0.25, 0.0, 1.0));
        float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 3.0) * vWaveCrest;
        waterCol += vec3(0.12, 0.55, 0.52) * sss * 0.65;

        // Planar reflection lookup with normal distortion
        vec3 reflCol = uSkyHorizon;
        if (uUseReflection > 0.5 && vReflCoord.w > 0.001) {
          vec2 reflUv = vReflCoord.xy / vReflCoord.w;
          reflUv += N.xz * 0.032;
          reflUv = clamp(reflUv, vec2(0.002), vec2(0.998));
          reflCol = texture2D(uReflectionMap, reflUv).rgb;
        }

        // Schlick Fresnel blending
        float cosTheta = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.03 + 0.97 * pow(1.0 - cosTheta, 4.5);
        vec3 color = mix(waterCol, reflCol, clamp(fresnel * 0.9, 0.05, 0.92));

        // Crisp specular sun glints
        vec3 H = normalize(L + V);
        float specTight = pow(max(dot(N, H), 0.0), 260.0);
        float specBroad = pow(max(dot(N, H), 0.0), 38.0);
        color += uSunColor * (specTight * 2.2 + specBroad * 0.22);

        // Animated shoreline breaking foam + smooth whitecaps
        float shoreBand = (1.0 - smoothstep(0.92, 1.24, islandDist)) * smoothstep(0.80, 0.96, islandDist);
        float foamNoise = (sin(p.x * 0.28 + uTime * 1.9) * cos(p.y * 0.28 - uTime * 1.6)
          + 0.5 * sin(p.x * 0.61 - uTime * 2.4 + p.y * 0.53)) * 0.33 + 0.5;
        float crestFoam = smoothstep(0.78, 0.96, vWaveCrest) * smoothstep(0.45, 0.85, foamNoise) * 0.42;
        float foam = clamp(shoreBand * (0.55 + foamNoise * 0.55) + crestFoam, 0.0, 1.0);
        color = mix(color, vec3(0.96, 0.99, 1.0), foam * 0.82);

        // Distance atmospheric fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        color = mix(color, uFogColor, fogFactor);

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

/**
 * Screen-Space Radial God Rays (Crepuscular Rays) + Anamorphic Lens Flare Post Pass
 */
export const GodRayAnamorphicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSunScreen: { value: new THREE.Vector2(0.72, 0.78) },
    uSunVisible: { value: 1.0 },
    uRayIntensity: { value: 0.34 },
    uFlareIntensity: { value: 0.28 },
    uSunTint: { value: new THREE.Color('#ffe4b5') },
    uAspect: { value: 1.6 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uSunScreen;
    uniform float uSunVisible;
    uniform float uRayIntensity;
    uniform float uFlareIntensity;
    uniform vec3 uSunTint;
    uniform float uAspect;

    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      if (uSunVisible > 0.01) {
        // 1. Radial Crepuscular God Rays occluded by darker terrain/clouds/glider
        vec2 deltaUv = (vUv - uSunScreen);
        const int SAMPLES = 24;
        vec2 stepUv = deltaUv * (0.82 / float(SAMPLES));
        vec2 sampleUv = vUv;
        float illuminationDecay = 1.0;
        vec3 rays = vec3(0.0);

        for (int i = 0; i < SAMPLES; i++) {
          sampleUv -= stepUv;
          vec2 clamped = clamp(sampleUv, vec2(0.001), vec2(0.999));
          vec3 s = texture2D(tDiffuse, clamped).rgb;
          float lum = dot(s, vec3(0.299, 0.587, 0.114));
          // Only bright sky/sun pixels emit shafts; dark hills/clouds occlude them
          float skyMask = smoothstep(0.74, 0.98, lum);
          rays += s * skyMask * illuminationDecay;
          illuminationDecay *= 0.935;
        }
        rays /= float(SAMPLES);

        float sunDist = length((vUv - uSunScreen) * vec2(uAspect, 1.0));
        float radialFade = exp(-sunDist * 1.45);
        col += rays * uSunTint * uRayIntensity * radialFade * uSunVisible;

        // 2. Anamorphic horizontal lens flare streak when looking toward the sun
        vec2 d = vUv - uSunScreen;
        float horizStreak = exp(-abs(d.y) * 52.0) * exp(-abs(d.x) * 3.6);
        float coreGlow = exp(-sunDist * 6.5);
        float flare = (horizStreak * 0.85 + coreGlow * 0.45) * uFlareIntensity * uSunVisible;
        col += uSunTint * flare;
      }

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

/**
 * Inject vertex-shader wind sway into an InstancedMesh MeshStandardMaterial for grass tufts
 */
export function applyGrassWindSway(material, windUniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindDir = windUniforms.uWindDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec2 uWindDir;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Height-weighted wind sway (roots stay planted, tips sway organically)
        float hFactor = clamp(position.y / 1.1, 0.0, 1.0);
        float swayWeight = hFactor * hFactor;
        vec3 instPos = vec3(0.0);
        #ifdef USE_INSTANCING
          instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float wave = sin(uTime * 2.6 + instPos.x * 0.25 + instPos.z * 0.22) * 0.65
                   + sin(uTime * 4.8 + instPos.x * 0.65 - instPos.z * 0.45) * 0.35;
        transformed.x += (uWindDir.x * 0.28 + wave * 0.16) * swayWeight;
        transformed.z += (uWindDir.y * 0.28 + wave * 0.12) * swayWeight;`
      );
  };
  material.customProgramCacheKey = () => 'grass-wind-sway-v1';
  return material;
}
