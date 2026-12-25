#!/usr/bin/env bash
# Готовит папку hi/ — модули студии с мелкой сеткой для рендера. Запускать из landing/render.
set -e
cd "$(dirname "$0")"
rm -rf hi node_modules; mkdir -p hi node_modules/three ../geo ../raw
cp ../../studio/{spine,calm,calm-data,calm-lite,calc}.js ../site/rig.js hi/
sed -i 's/const fine = false/const fine = true/; s/^export {plate,/export {outline, plate,/' hi/spine.js
cp ../../studio/vendor/three.{module,core}.min.js node_modules/three/
echo '{"name":"three","type":"module","main":"three.module.min.js"}' > node_modules/three/package.json
echo '{"type":"module"}' > package.json
