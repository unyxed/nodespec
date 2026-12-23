#!/usr/bin/env bash
set -euo pipefail

# Extract crisp native-framerate studio-enhanced WebP frames from raw MP4 clips
# in public/media/raw/{master,teardown,dual,rack}.mp4.
#
# Deliberately avoids frame-blending (tblend) so stopped/paused scroll frames
# never show double-exposure ghosting. Enhancement chain:
#   hqdn3d denoise -> 2048x1152 Lanczos upscale -> CAS sharpening (0.65) ->
#   subtle unsharp micro-contrast -> obsidian tone match -> anti-banding grain.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RAW_DIR="${ROOT_DIR}/public/media/raw"
OUT_ROOT="${ROOT_DIR}/public/media/sequences"
FPS="${FPS:-24}"
MAX_WIDTH="${MAX_WIDTH:-2048}"
MAX_HEIGHT="${MAX_HEIGHT:-1152}"
QUALITY="${QUALITY:-88}"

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

  echo "extracting crisp unblended ${name} (${src}) @ ${FPS}fps, ${MAX_WIDTH}x${MAX_HEIGHT}..."
  ffmpeg -y -i "${src}" \
    -vf "fps=${FPS},hqdn3d=1.0:0.8:2.5:2.0,scale=${MAX_WIDTH}:${MAX_HEIGHT}:flags=lanczos+accurate_rnd+full_chroma_int:force_original_aspect_ratio=decrease,cas=0.65,unsharp=3:3:0.45:3:3:0.0,eq=contrast=1.06:brightness=-0.008:saturation=1.03,noise=alls=2:allf=u" \
    -c:v libwebp \
    -lossless 0 \
    -q:v "${QUALITY}" \
    -compression_level 4 \
    -an \
    "${out_dir}/frame_%04d.webp" \
    -loglevel error -stats

  count="$(find "${out_dir}" -maxdepth 1 -name 'frame_*.webp' | wc -l | tr -d ' ')"
  if [[ "${count}" -eq 0 ]]; then
    echo "error: no frames extracted for ${name}" >&2
    exit 1
  fi

  cat > "${out_dir}/manifest.json" <<EOF
{
  "name": "${name}",
  "frames": ${count},
  "fps": ${FPS},
  "ext": "webp"
}
EOF
  echo "done: ${name} (${count} frames @ ${FPS}fps) -> ${out_dir}/manifest.json"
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
