"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import type { TierId } from "@/lib/types";
import { ChassisModel } from "./ChassisModel";
import type { PerfStats } from "./PerfHud";

interface WorkstationSceneProps {
  tier: TierId;
  statsRef: { current: PerfStats };
}

/**
 * Writes renderer stats into a ref (never setState) at frame rate; the DOM
 * PerfHud polls the ref at 4 Hz. FPS is an exponential moving average.
 * gl.info.autoReset is disabled (see Canvas onCreated): this subscriber runs
 * before the frame renders, so reading here yields last frame's complete
 * totals. Reset immediately so the coming frame accumulates fresh.
 */
function PerfProbe({ statsRef }: { statsRef: { current: PerfStats } }) {
  const fpsRef = useRef(60);
  useFrame((state, delta) => {
    const instant = delta > 0 ? 1 / delta : 0;
    fpsRef.current += (instant - fpsRef.current) * 0.06;
    const { calls, triangles } = state.gl.info.render;
    state.gl.info.reset();
    statsRef.current = {
      fps: fpsRef.current,
      calls,
      triangles,
      dpr: state.gl.getPixelRatio(),
    };
  });
  return null;
}

// Rear I/O end (-X) + open long side (+Z in three.js) toward the viewer,
// matching the reference hero angle.
const CAMERA_DIRECTION = new THREE.Vector3(-4.2, 3.2, 5.1).normalize();
const CAMERA_TARGET = new THREE.Vector3(0, 1.05, 0);

/**
 * Product-orbit rig: damped pointer parallax (±small azimuth/elevation),
 * per-tier dolly (rack pulls back to fit), and distance that grows as the
 * viewport narrows so the chassis never crops on mobile. All lerped in
 * useFrame — zero setState per frame.
 */
function CameraRig({ tier }: { tier: TierId }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const baseDistRef = useRef(6.9);
  const tmp = useRef({
    dir: new THREE.Vector3(),
    pos: new THREE.Vector3(),
    euler: new THREE.Euler(),
    quat: new THREE.Quaternion(),
  });

  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    baseDistRef.current = 6.9 * THREE.MathUtils.clamp(1.15 / aspect, 1, 1.9);
  }, [size]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const dolly = tier === "rack" ? 1.15 : tier === "dual" ? 0.55 : 0;
    const t = tmp.current;
    t.euler.set(state.pointer.y * 0.05, -state.pointer.x * 0.13, 0);
    t.quat.setFromEuler(t.euler);
    t.dir.copy(CAMERA_DIRECTION).applyQuaternion(t.quat);
    t.pos.copy(CAMERA_TARGET).addScaledVector(t.dir, baseDistRef.current + dolly);
    const k = 1 - Math.exp(-4.5 * dt);
    camera.position.lerp(t.pos, k);
    camera.lookAt(CAMERA_TARGET);
  });
  return null;
}

export function WorkstationScene({ tier, statsRef }: WorkstationSceneProps) {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      frameloop="always"
      camera={{ position: [-4.2, 3.2, 5.1], fov: 38, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true }}
      onCreated={(state) => {
        state.gl.info.autoReset = false;
        state.scene.environmentIntensity = 1.3;
        state.gl.toneMappingExposure = 1.45;
      }}
      className="touch-none"
    >
      <CameraRig tier={tier} />
      {/* Soft studio key + restrained warm amber rim, matte obsidian palette. */}
      <ambientLight intensity={0.9} />
      <directionalLight
        position={[-4, 6, 4]}
        intensity={3.6}
        color="#ffffff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[5, 2.5, -4]} intensity={0.85} color="#d9822b" />
      <directionalLight position={[-3, 1.5, 5]} intensity={0.8} color="#cfd6e4" />
      <Environment resolution={256}>
        <group rotation={[-Math.PI / 3, 0, 0]}>
          <Lightformer
            form="rect"
            intensity={4}
            position={[0, 5, -2]}
            scale={[8, 2.2, 1]}
            color="#f4f4f5"
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            position={[-5, 1, -3]}
            scale={[4, 0.8, 1]}
            color="#d9822b"
          />
          <Lightformer
            form="rect"
            intensity={2}
            position={[5, 1, 2]}
            scale={[4, 1.4, 1]}
            color="#a1a1aa"
          />
        </group>
      </Environment>

      <Suspense fallback={null}>
        <ChassisModel tier={tier} />
      </Suspense>

      {/* Dark studio floor with a blurred reflection, soft shadow catcher. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0}>
        <planeGeometry args={[60, 60]} />
        {narrow ? (
          <meshStandardMaterial color="#070708" roughness={0.95} metalness={0.2} />
        ) : (
          <MeshReflectorMaterial
            blur={[280, 70]}
            resolution={1024}
            mixBlur={0.92}
            mixStrength={8}
            roughness={1.0}
            depthScale={1.15}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.5}
            color="#070708"
            metalness={0.5}
            mirror={0.4}
          />
        )}
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <shadowMaterial transparent opacity={0.32} color="#000000" />
      </mesh>
      <ContactShadows
        position={[0, 0.01, 0]}
        opacity={0.4}
        scale={12}
        blur={2.4}
        far={3.5}
        resolution={512}
        color="#000000"
      />
      <PerfProbe statsRef={statsRef} />
    </Canvas>
  );
}
