# Лендинг Talonix

`site` — готовая страница, собирать её не нужно. Посмотреть:

```bash
cd landing/site
python3 -m http.server 8000
```

* `index.html` — тексты, цены и стили. Цены лежат в скрипте внизу, в `Z`.
* `live.js` — живая рука: мандарины, взмах, скорость.
* `rig.js` — позы и хват. `spine.js`, `calm.js` и `calm-lite.js` взяты из студии.

## Пересобрать картинки

Нужны Node 22, Python с пакетом `bpy` (Blender), `opencv-python` и `playwright`, и панорама комнаты в формате EXR для отражений. Самой панорамы в репозитории нет.

```bash
cd landing/render
./prep.sh                       # модули с мелкой сеткой
node scenes.mjs                 # позы руки -> ../geo
python3 grab.py                 # «на спине» и «робот» из студии -> ../geo
ROOM_EXR=комната.exr python3 shots.py hero ../raw/hero.tmp.png 1920 1080 90
python3 pics.py                 # ../raw -> ../site
```

Кадры: `hero`, `tall`, `orange`, `sort`, `macro`, `blow`, `kit`, `ready`, `back`, `walk`. `node calc.mjs` считает вес и время печати для разных размеров, `node draw.mjs` рисует чертёж позвонка прямо в страницу.

## Что проверить до запуска

* Цены прикидочные, сметы нет.
* Почта `hello@saltic.dev` — пересылка Cloudflare Email Routing на ящик автора.
* Возможности описаны так, как задуманы: живой руки ещё нет. Об этом сказано внизу страницы.
