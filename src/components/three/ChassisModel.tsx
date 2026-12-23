"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { TierId } from "@/lib/types";

const MODEL_URL = "/models/workstation.glb";

function targetScale(tier: TierId): number {
  return tier === "rack" ? 1.12 : tier === "dual" ? 1.04 : 1;
}

interface ChassisModelProps {
  tier: TierId;
}

/**
 * Blender-authored workstation (blender/build_workstation.py -> GLB).
 * Layer groups keep their Blender names in the glTF graph — base,
 * motherboard, ram, heatsink, gpuPrimary, gpuSecondary, radiator, shroud,
 * rackKit — so Phase 3's exploded teardown can offset them by name.
 *
 * Tier animation is ref-damped inside useFrame (zero setState): the secondary
 * GPU drops/slides into the front slot for dual+rack, the whole chassis
 * scales per tier, and the rack kit slides out the rear for rack.
 */
export function ChassisModel({ tier }: ChassisModelProps) {
  const { scene } = useGLTF(MODEL_URL);
  const rootRef = useRef<THREE.Group>(null);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial) {
            // Flat authored panels wash out under the studio env; cap them.
            const n = material.name.toLowerCase();
            material.envMapIntensity = n.includes("grille")
              ? 0.3
              : n.includes("perf") || n === "case"
                ? 0.55
                : n.includes("rearpanel")
                  ? 0.7
                  : 1.1;
          }
        }
      }
    });
    return { scene: clone };
  }, [scene]);

  // Animated layer nodes live in refs (populated after mount) so useFrame can
  // mutate their three.js transforms without touching React state/render data.
  const secondaryRef = useRef<THREE.Object3D | null>(null);
  const rackRef = useRef<THREE.Object3D | null>(null);
  const secondaryBaseRef = useRef<THREE.Vector3 | null>(null);
  const rackBaseRef = useRef<THREE.Vector3 | null>(null);
  const rotorsRef = useRef<THREE.Object3D[]>([]);

  useEffect(() => {
    const secondary = model.scene.getObjectByName("gpuSecondary") ?? null;
    const rack = model.scene.getObjectByName("rackKit") ?? null;
    secondaryRef.current = secondary;
    rackRef.current = rack;
    secondaryBaseRef.current = secondary?.position.clone() ?? null;
    rackBaseRef.current = rack?.position.clone() ?? null;
    const rotors: THREE.Object3D[] = [];
    model.scene.traverse((obj) => {
      if (obj.name.includes("rotor")) rotors.push(obj);
    });
    rotorsRef.current = rotors;
  }, [model]);

  const progress = useRef({
    secondary: tier === "single" ? 0 : 1,
    rack: tier === "rack" ? 1 : 0,
    scale: targetScale(tier),
    intro: 0,
    fanSpeed: 0,
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = progress.current;
    const dampTo = (current: number, target: number) =>
      THREE.MathUtils.damp(current, target, 6, dt);

    p.secondary = dampTo(p.secondary, tier === "single" ? 0 : 1);
    p.rack = dampTo(p.rack, tier === "rack" ? 1 : 0);
    p.scale = THREE.MathUtils.damp(p.scale, targetScale(tier), 4, dt);
    p.intro = THREE.MathUtils.damp(p.intro, 1, 2.2, dt);
    const fanTarget = tier === "rack" ? 3.4 : tier === "dual" ? 2.2 : 1.1;
    p.fanSpeed = THREE.MathUtils.damp(p.fanSpeed, fanTarget, 1.6, dt);
    for (const rotor of rotorsRef.current) {
      rotor.rotateY(p.fanSpeed * dt);
    }

    const secondary = secondaryRef.current;
    const secondaryBase = secondaryBaseRef.current;
    if (secondary && secondaryBase) {
      secondary.visible = p.secondary > 0.02;
      secondary.scale.setScalar(Math.max(0.001, p.secondary));
      secondary.position.set(
        secondaryBase.x,
        secondaryBase.y + (1 - p.secondary) * 0.35,
        secondaryBase.z + (1 - p.secondary) * 0.15,
      );
    }
    const rack = rackRef.current;
    const rackBase = rackBaseRef.current;
    if (rack && rackBase) {
      rack.visible = p.rack > 0.02;
      rack.position.set(
        rackBase.x - (1 - p.rack) * 0.55,
        rackBase.y,
        rackBase.z,
      );
    }
    if (rootRef.current) {
      rootRef.current.scale.setScalar(p.scale * (0.93 + 0.07 * p.intro));
      rootRef.current.position.y = 0.09 - (1 - p.intro) * 0.3;
    }
  });

  return (
    <group ref={rootRef} position-y={0.09}>
      <primitive object={model.scene} />
    </group>
  );
}
