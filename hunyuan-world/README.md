# 🌍 Hunyuan World

An explorable, first-person **3D world that runs entirely in your browser**, with
levels designed live by a **Tencent Hunyuan** model through [OpenRouter](https://openrouter.ai).

You type a description — *"a cyberpunk neon city with floating platforms"* — and
the Hunyuan language model returns a world layout that the app builds in real time
with [Three.js](https://threejs.org). Then you walk around it in first person.

> This is a standalone web app. It lives in this repo for convenience but is
> completely independent of the Seastar C++ framework around it.

## Run it

The app calls the OpenRouter API from the browser, so it must be served over
`http://` (not opened as a `file://` path). From this folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a modern browser (Chrome, Edge, Firefox, Safari).

No build step, no `npm install` — Three.js is loaded from a CDN via an import map.

## Use it

1. Click **Click to enter**, then move with:
   - **WASD** / arrows — move
   - **Mouse** — look around
   - **Space** — jump · **Shift** — run
   - **Esc** — release the mouse · **G** — open the world generator
2. Press **G** to open the generator panel.
3. Open **⚙️ OpenRouter settings** and paste your API key from
   <https://openrouter.ai/keys>. The key is stored **only in your browser**
   (`localStorage`) and is sent only to OpenRouter.
4. Type a description (or click a preset), pick a model, and hit
   **✨ Generate with Hunyuan**.

A ready-made demo world loads on start, so you can explore immediately even
without a key.

## Models

Selectable in the settings panel (see [openrouter.ai/tencent](https://openrouter.ai/tencent)):

| Model | Notes |
|-------|-------|
| `tencent/hy3:free` | Hunyuan 3 (295B MoE), free tier — **default** |
| `tencent/hy3` | Hunyuan 3, paid |
| `tencent/hunyuan-a13b-instruct:free` | Smaller Hunyuan, free |
| `tencent/hunyuan-a13b-instruct` | Smaller Hunyuan, paid |

## How it works

```
your prompt ─▶ hunyuan.js ─▶ OpenRouter (Tencent Hunyuan) ─▶ JSON "world spec"
                                                                    │
                                              world.js builds Three.js geometry
                                                                    │
                                     app.js renders it + first-person movement
```

- **`world.js`** — a small vocabulary of low-poly objects (`tree`, `house`,
  `tower`, `building`, `lamp`, `crystal`, `hill`, `water`, `rock`, `campfire`, …)
  and the `buildWorld()` function that turns a JSON spec into a scene.
- **`hunyuan.js`** — prompts the Hunyuan model to emit that JSON, and parses it
  robustly (tolerates extra prose around the JSON).
- **`app.js`** — the engine: renderer, lighting, pointer-lock first-person
  controls with gravity/jump, and all the UI wiring.

## A note on "Hunyuan 3D"

Tencent's **Hunyuan3D** *mesh-generation* models (which turn a prompt/image into a
downloadable 3D mesh) are **not** available on OpenRouter. OpenRouter serves the
Hunyuan **language** models. This app therefore uses the Hunyuan LLM as a
*world designer* — it decides what objects go where — and renders the result with
Three.js primitives. That keeps everything real-time and in-browser. If you later
want true generated meshes, that would require Tencent Cloud's Hunyuan3D API (or a
Hugging Face / fal.ai endpoint) and a different, non-real-time pipeline.
