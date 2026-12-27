import { useTexture } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { groundField } from '../lib/ground'
import { quality, textures } from '../lib/quality'
import { FF_POS } from '../lib/shot'
import { TERRAIN_CENTRE_SIZE, TERRAIN_MESH_SIZE } from '../lib/terrain'
import { shareAir } from './air'
import { fireUniforms } from './fireMaterial'
import { GROUND_COVER } from './groundCover'

/** Cada cuántos metros se repite el escaneo de detalle del suelo. */
const DETAIL_METRES = 3.2
const DETAIL_REPEAT = TERRAIN_MESH_SIZE / DETAIL_METRES

function setup(t: THREE.Texture, color: boolean, repeat = false) {
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = quality.anisotropy
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}

/**
 * El suelo del valle. El color y la luz salen de Blender (rawBlender/scripts/
 * fotoreal/terreno.py). El color es una foto cenital del suelo sembrado de matas
 * de pasto, como en Primland: una para todo el valle y otra, con más detalle,
 * para el centro. La luz es otro mapa, con las sombras de los árboles (canal
 * verde) y la oclusión del cielo (canal rojo). El sol y el cielo los pone three
 * en tiempo real, así que el paso del día a la noche funciona. Muy de cerca se
 * suma un escaneo de detalle que se repite.
 */
export function Terrain() {
  // Se arranca con 1K (300 KB) y se sube de resolución en segundo plano.
  const [albedo, light, detail, normal, burnt] = useTexture([
    textures.terrain('albedo', '1k'),
    textures.terrain('light', '1k'),
    textures.detail('ground_detail'),
    textures.detail('ground_normal'),
    textures.detail('burnt_color'),
  ])

  const geometry = useMemo(() => {
    // La altura y la hora de llegada salen de lib/ground.ts: la hierba lee las mismas.
    const { n, data } = groundField()
    const g = new THREE.PlaneGeometry(TERRAIN_MESH_SIZE, TERRAIN_MESH_SIZE, n, n)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position as THREE.BufferAttribute
    const arrival = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, data[i * 2])
      arrival[i] = data[i * 2 + 1]
    }
    g.setAttribute('aArrival', new THREE.BufferAttribute(arrival, 1))
    g.computeVertexNormals()
    return g
  }, [])

  const material = useMemo(() => {
    setup(albedo, true)
    setup(light, false)
    setup(detail, false, true)
    setup(burnt, true, true)
    setup(normal, false, true).repeat.set(DETAIL_REPEAT, DETAIL_REPEAT)

    const mat = new THREE.MeshStandardMaterial({
      map: albedo,
      aoMap: light,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 1,
      metalness: 0,
      envMapIntensity: 0.3,
    })
    const uniforms = {
      uDetail: { value: detail },
      uBurnt: { value: burnt },
      uDetailRepeat: { value: DETAIL_REPEAT },
      uGrassFar: { value: new THREE.Vector2(quality.grassFar * 0.6, quality.grassFar) },
      uMound: { value: new THREE.Vector2(FF_POS.x, FF_POS.z) },
      // La foto del centro llega después: hasta entonces pesa 0.
      uCentre: { value: albedo as THREE.Texture },
      uCentreOn: { value: 0 },
    }

    mat.onBeforeCompile = (shader) => {
      shareAir(shader)
      Object.assign(shader.uniforms, fireUniforms, uniforms)

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
          attribute float aArrival;
          varying float vArrival;
          varying vec3 vGroundPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `#include <begin_vertex>
          vArrival = aArrival;
          vGroundPos = position;`,
        )

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
          uniform float uFront;
          uniform float uTime;
          uniform float uBurn;
          uniform float uIso;
          uniform float uForecast;
          uniform float uFireGlow;
          uniform sampler2D uDetail;
          uniform sampler2D uBurnt;
          uniform float uDetailRepeat;
          uniform vec2 uGrassFar;
          uniform vec2 uMound;
          uniform sampler2D uCentre;
          uniform float uCentreOn;
          varying float vArrival;
          varying vec3 vGroundPos;
          float bakedSun = 1.0;
          ${GROUND_COVER}`,
        )
        .replace(
          '#include <map_fragment>',
          /* glsl */ `#include <map_fragment>
          // El centro del valle tiene su propia foto, con más detalle.
          vec2 centreUv = vec2(vGroundPos.x, -vGroundPos.z) / ${TERRAIN_CENTRE_SIZE.toFixed(1)} + 0.5;
          float inCentre = uCentreOn * (1.0 - smoothstep(0.47, 0.5, max(abs(centreUv.x - 0.5), abs(centreUv.y - 0.5))));
          diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uCentre, centreUv).rgb, inCentre);

          // Grano del suelo, solo de cerca: desde el aire el detalle ya está en la foto.
          vec2 dUv = vMapUv * uDetailRepeat;
          vec3 det = texture2D(uDetail, dUv).rgb * 2.0;
          vec3 detFar = texture2D(uDetail, dUv * 0.137 + 0.31).rgb * 2.0;
          float nearW = 1.0 - smoothstep(10.0, 40.0, length(vViewPosition));
          diffuseColor.rgb *= mix(vec3(1.0), det, 0.9 * nearW) * mix(vec3(1.0), detFar, 0.15);

          // Debajo de las briznas (Grass.tsx) lo que asoma es suelo en sombra.
          float blades = grassCover(vGroundPos.xz, uMound) * (1.0 - smoothstep(uGrassFar.x, uGrassFar.y, length(vViewPosition)));
          diffuseColor.rgb *= mix(1.0, 0.76, blades);

          // Lo quemado: el borde no es una línea limpia.
          float since = uFront - vArrival;
          float burnt = smoothstep(0.0, 0.12, since + (det.g - 1.0) * 0.07);
          vec3 burntCol = texture2D(uBurnt, dUv * 0.71).rgb * 0.5;
          diffuseColor.rgb = mix(diffuseColor.rgb, burntCol, burnt * 0.94);

          bakedSun = texture2D(aoMap, vAoMapUv).g;`,
        )
        .replace(
          '#include <lights_fragment_begin>',
          // El sol llega multiplicado por la sombra horneada de árboles y rocas.
          THREE.ShaderChunk.lights_fragment_begin.replace(
            'getDirectionalLightInfo( directionalLight, directLight );',
            'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= bakedSun;',
          ),
        )
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `#include <emissivemap_fragment>
          float flick = 0.8 + 0.2 * sin(uTime * 13.0 + vArrival * 40.0) * sin(uTime * 7.3 + vGroundPos.x * 0.7);
          // El frente a ras de suelo y los rescoldos que deja.
          float frontLine = smoothstep(0.0, 0.015, since) * (1.0 - smoothstep(0.02, 0.09, since));
          float embers = smoothstep(0.02, 0.1, since) * (1.0 - smoothstep(0.15, uBurn * 1.2, since));
          float speck = smoothstep(1.1, 1.6, det.r + detFar.g * 0.5);
          totalEmissiveRadiance += vec3(1.0, 0.33, 0.05) * (frontLine * 3.0 * flick + embers * speck * 1.6);
          // La luz de las llamas sobre el suelo de alrededor.
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.12) * exp(-abs(since) * 1.8) * uFireGlow * flick;

          // Lectura del modelo, como líneas finas de mapa: isócronas cada hora
          // por detrás del frente y previsión en cian por delante.
          float lineW = fwidth(vArrival) * 0.9;
          float hourLine = 1.0 - smoothstep(0.0, lineW, abs(fract(vArrival + 0.5) - 0.5));
          float behind = step(vArrival, uFront) * step(0.0, vArrival);
          totalEmissiveRadiance += vec3(1.0, 0.82, 0.6) * hourLine * behind * uIso * 0.4;
          float ahead = step(uFront, vArrival) * (1.0 - smoothstep(uFront + uForecast * 0.6, uFront + uForecast, vArrival));
          totalEmissiveRadiance += vec3(0.3, 0.85, 1.0) * (hourLine * 0.75 + 0.035) * ahead * step(0.01, uForecast);`,
        )
    }
    mat.customProgramCacheKey = () => 'terreno'
    mat.userData.centre = uniforms
    return mat
  }, [albedo, light, detail, normal, burnt])

  // Texturas definitivas, cuando la escena ya se está viendo.
  useEffect(() => {
    let alive = true
    const loader = new THREE.TextureLoader()
    const centre = material.userData.centre as { uCentre: THREE.IUniform<THREE.Texture>; uCentreOn: THREE.IUniform<number> }
    const upgrade = (name: 'albedo' | 'light', apply: (t: THREE.Texture) => void) =>
      loader.load(textures.terrain(name), (t) => {
        if (!alive) return t.dispose()
        setup(t, name === 'albedo')
        apply(t)
      })
    const timer = window.setTimeout(() => {
      if (textures.terrain('albedo') !== textures.terrain('albedo', '1k')) upgrade('albedo', (t) => (material.map = t))
      upgrade('light', (t) => (material.aoMap = t))
      loader.load(textures.terrainCentre(), (t) => {
        if (!alive) return t.dispose()
        centre.uCentre.value = setup(t, true)
        centre.uCentreOn.value = 1
      })
    }, 1200)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [material])

  return <mesh geometry={geometry} material={material} receiveShadow />
}
