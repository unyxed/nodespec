#!/usr/bin/env bash
set -euo pipefail

# Extract studio-enhanced WebP frame sequences from public/media/raw/<name>.mp4.
#
# When Vulkan GPU AI tools are installed in ~/.local/share/nodespec-tools/
# (rife-ncnn-vulkan + realesrgan-ncnn-vulkan), runs the full neural pipeline:
#   1. RIFE v4.6 GPU optical flow (24fps -> 48fps, zero double-exposure blur)
#   2. Real-ESRGAN (realesr-animevideov3 -s 2 -> 2560x1440 neural upscale)
#   3. Supersample 2560x1440 -> 2048x1152 obsidian-matched WebP
#
# Otherwise falls back cleanly to crisp unblended native 24fps FFmpeg CAS+Lanczos.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RAW_DIR="${ROOT_DIR}/public/media/raw"
OUT_ROOT="${ROOT_DIR}/public/media/sequences"
TOOLS_DIR="${HOME}/.local/share/nodespec-tools"
RIFE_BIN="${TOOLS_DIR}/rife-ncnn-vulkan-20221029-ubuntu/rife-ncnn-vulkan"
RIFE_MODEL="${TOOLS_DIR}/rife-ncnn-vulkan-20221029-ubuntu/rife-v4.6"
ESRGAN_BIN="${TOOLS_DIR}/realesrgan/realesrgan-ncnn-vulkan"
ESRGAN_MODELS="${TOOLS_DIR}/realesrgan/models"

MAX_WIDTH="${MAX_WIDTH:-2048}"
MAX_HEIGHT="${MAX_HEIGHT:-1152}"
QUALITY="${QUALITY:-84}"

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "error: ffmpeg is required but not installed." >&2
  exit 1
fi

if [[ "$#" -gt 0 ]]; then
  CLIPS=("$@")
else
  CLIPS=("master")
fi

found_any=0

for name in "${CLIPS[@]}"; do
  src="${RAW_DIR}/${name}.mp4"
  if [[ ! -f "${src}" ]]; then
    echo "skip: ${src} not found"
    continue
  fi
  found_any=1
  out_dir="${OUT_ROOT}/${name}"
  rm -rf "${out_dir}"
  mkdir -p "${out_dir}"

  if [[ -x "${RIFE_BIN}" && -x "${ESRGAN_BIN}" && "${USE_CPU_ONLY:-0}" != "1" ]]; then
    work="/tmp/nodespec-ai-${name}"
    rm -rf "${work}"
    mkdir -p "${work}/raw" "${work}/rife" "${work}/upscaled"

    echo "gpu pass 1/3: extracting lossless native frames..."
    ffmpeg -y -i "${src}" -fps_mode passthrough "${work}/raw/frame_%04d.png" -loglevel error

    echo "gpu pass 2/3: RIFE v4.6 neural optical flow (24fps -> 48fps)..."
    "${RIFE_BIN}" -i "${work}/raw" -o "${work}/rife" -m "${RIFE_MODEL}" -g 0 -j 2:4:4 -f frame_%04d.png

    echo "gpu pass 3/3: Real-ESRGAN neural 2x (2560x1440) -> ${MAX_WIDTH}x${MAX_HEIGHT} WebP..."
    "${ESRGAN_BIN}" -i "${work}/rife" -o "${work}/upscaled" -m "${ESRGAN_MODELS}" \
      -n realesr-animevideov3 -s 2 -t 512 -j 2:2:4 -g 0 -f jpg

    ffmpeg -y -framerate 48 -i "${work}/upscaled/frame_%04d.jpg" \
      -vf "scale=${MAX_WIDTH}:${MAX_HEIGHT}:flags=lanczos+accurate_rnd+full_chroma_int,eq=contrast=1.04:brightness=-0.006:saturation=1.02" \
      -c:v libwebp -lossless 0 -q:v "${QUALITY}" -compression_level 4 \
      "${out_dir}/frame_%04d.webp" -loglevel error -stats

    rm -rf "${work}"
    actual_fps=48
  else
    echo "cpu fallback: crisp unblended 24fps CAS+Lanczos..."
    ffmpeg -y -i "${src}" \
      -vf "fps=24,hqdn3d=1.0:0.8:2.5:2.0,scale=${MAX_WIDTH}:${MAX_HEIGHT}:flags=lanczos+accurate_rnd+full_chroma_int:force_original_aspect_ratio=decrease,cas=0.65,unsharp=3:3:0.45:3:3:0.0,eq=contrast=1.06:brightness=-0.008:saturation=1.03,noise=alls=2:allf=u" \
      -c:v libwebp -lossless 0 -q:v 88 -compression_level 4 -an \
      "${out_dir}/frame_%04d.webp" -loglevel error -stats
    actual_fps=24
  fi

  count="$(find "${out_dir}" -maxdepth 1 -name 'frame_*.webp' | wc -l | tr -d ' ')"
  if [[ "${count}" -eq 0 ]]; then
    echo "error: no frames extracted for ${name}" >&2
    exit 1
  fi

  cat > "${out_dir}/manifest.json" <<EOF
{
  "name": "${name}",
  "frames": ${count},
  "fps": ${actual_fps},
  "ext": "webp"
}
EOF
  echo "done: ${name} (${count} frames @ ${actual_fps}fps) -> ${out_dir}/manifest.json"
done

if [[ "${found_any}" -eq 0 ]]; then
  echo "No MP4 clips found in ${RAW_DIR}."
  exit 0
fi

# Sync poster keyframes from proportional bookmarks of master sequence.
if [[ -f "${OUT_ROOT}/master/manifest.json" ]]; then
  node -e '
    const fs = require("fs");
    const path = require("path");
    const outRoot = process.argv[1];
    const manifest = JSON.parse(fs.readFileSync(path.join(outRoot, "master", "manifest.json"), "utf8"));
    const total = manifest.frames;
    const kfDir = path.join(path.dirname(outRoot), "keyframes");
    fs.mkdirSync(kfDir, { recursive: true });
    const bookmarks = {
      "hero-1x.webp": 0.0,
      "exploded-1x.webp": 0.308,
      "hero-2x.webp": 0.692,
      "hero-rack.webp": 0.985,
    };
    for (const [name, ratio] of Object.entries(bookmarks)) {
      const idx1 = Math.max(1, Math.min(total, Math.round(ratio * (total - 1)) + 1));
      const src = path.join(outRoot, "master", `frame_${String(idx1).padStart(4, "0")}.webp`);
      const dst = path.join(kfDir, name);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, dst);
        console.log(`synced keyframe ${name} <- frame_${String(idx1).padStart(4, "0")}.webp`);
      }
    }
  ' "${OUT_ROOT}"
fi

# Update index.json so WorkstationStage only fetches sequences that exist.
node -e '
  const fs = require("fs");
  const path = require("path");
  const outRoot = process.argv[1];
  const entries = fs.readdirSync(outRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(outRoot, d.name, "manifest.json")))
    .map((d) => d.name)
    .sort();
  fs.writeFileSync(path.join(outRoot, "index.json"), JSON.stringify(entries, null, 2) + "\n");
' "${OUT_ROOT}"
echo "updated: ${OUT_ROOT}/index.json"
