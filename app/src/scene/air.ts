import * as THREE from 'three'
import { SUN_POSITION } from '../lib/terrain'

/** Hacia dónde está el sol. Fijo: las sombras del suelo están horneadas con él. */
export const SUN_DIR = new THREE.Vector3(...SUN_POSITION).normalize()

/**
 * El aire de la escena, compartido por todos los materiales: una bruma que
 * pesa más en el fondo del valle y se tiñe hacia el sol (perspectiva aérea).
 * Lo actualiza <Atmosphere> una vez por fotograma.
 */
export const air = {
  /** x densidad · y caída con la altura · z altura base · w cuánto se tiñe hacia el sol. */
  uHaze: { value: new THREE.Vector4(0, 0.02, 0, 0.7) },
  uHazeColor: { value: new THREE.Color('#c9a37a') },
  uHazeSun: { value: new THREE.Color('#ffd9a0') },
  uHazeSunDir: { value: SUN_DIR.clone() },
  /** Color del sol por su intensidad: para lo que no pasa por las luces de three (hojas a contraluz, humo). */
  uSunColor: { value: new THREE.Color(0, 0, 0) },
  /** Luz ambiente del cielo, con su intensidad. */
  uSkyColor: { value: new THREE.Color(0, 0, 0) },
}

// La niebla de three es una rampa por distancia. Aquí se le suma la bruma con
// altura. La rampa se conserva: es el humo a pocos metros del Acto I.
THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vAirRay;
#endif
`
THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	// Rayo de la cámara al punto, en ejes del mundo.
	vAirRay = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;
#endif
`
THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vAirRay;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	uniform vec4 uHaze;
	uniform vec3 uHazeColor;
	uniform vec3 uHazeSun;
	uniform vec3 uHazeSunDir;
#endif
`
THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	float airDist = length( vAirRay );
	// Densidad exponencial con la altura, integrada a lo largo del rayo.
	float airT = uHaze.y * vAirRay.y;
	float airInt = abs( airT ) > 0.001 ? ( 1.0 - exp( - airT ) ) / airT : 1.0;
	float haze = 1.0 - exp( - uHaze.x * exp( - uHaze.y * ( cameraPosition.y - uHaze.z ) ) * airDist * airInt );
	float toSun = pow( max( dot( vAirRay / max( airDist, 0.001 ), uHazeSunDir ), 0.0 ), 5.0 );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( uHazeColor, uHazeSun, toSun * uHaze.w ), haze );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`

/** Da a un shader los uniforms del aire (los comparte, no los copia). */
export function shareAir(shader: { uniforms: Record<string, THREE.IUniform> }) {
  Object.assign(shader.uniforms, air)
}

// Los materiales que no definen su propio onBeforeCompile (los del GLB, por
// ejemplo) reciben el aire por aquí. Los que sí lo definen llaman a shareAir().
THREE.Material.prototype.onBeforeCompile = function (shader) {
  shareAir(shader)
}
