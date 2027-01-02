# Kirdar

Take a photo, tap a character or type any idea, and get a picture of yourself as that character. Everything runs on this PC.

- **Start:** double-click `Start.bat`, then use http://localhost:3200. Keep the window open. Close it to stop.
- **Needs:** ComfyUI and these models in `D:\ComfyUI`. FLUX.2 Klein 4B (Apache 2.0) draws the picture: `flux-2-klein-4b`, `qwen_3_4b` and `flux2-vae` from `Comfy-Org/flux2-klein-4B` on Hugging Face. Two small add-ons for it go in `loras`: `f2k_4B_consist_20260314` from `lrzjason/Consistance_Edit_Lora` (Apache 2.0) for a real-photo look, and `bfs_head_v1_flux-klein_4b` from `Alissonerdx/BFS-Best-Face-Swap` (MIT) for the face. Qwen3.5 9B (Apache 2.0, small 4-bit version) checks typed ideas and pictures and turns each idea into a detailed description: `qwen3.5_9b_w4a8_gptq` from `Comfy-Org/Qwen3.5`. The engine keeps 3 GB of graphics memory free (`--vram-headroom`). Without that, switching between the models can get stuck.
- **Add a character:** copy a block in `lib/characters.ts`, change the text, run `npm run previews <id>` while ComfyUI is on, then start the app again.
- **Same face:** the whole picture is generated. `comfy/kirdar_face.py` first places the guest's face from the photo on the drawn one as a guide, then FLUX.2 generates the whole head again on a large cut-out, in the light of the scene. If the new head no longer fits the person, or the picture shows several people, the placed face stays. Hands that look like a face to the finder are left out by their `presence` score. Painted and cartoon styles keep the drawn face. It needs `detection/mediapipe_face_fp32.safetensors` (from `Comfy-Org/mediapipe` on Hugging Face) in the models folder.
- **Photo and shape:** the whole camera picture is sent, uncut; the oval on screen only helps to stand right. One guest always gets a tall 2:3 full-body picture (`KirdarSize`), unless a typed idea asks for a close-up, a group keeps the shape of its photo. If the picture shows one person, it is the one with the largest face in the photo.
- **Prompts:** in `lib/workflow.ts`, written after the guide for FLUX.2 Klein: full sentences, the person first, and only what is wanted, as the model has no negative prompt. Each character has its own `light` in `lib/characters.ts`, which makes the face belong in the scene, a `pose` with the thing they hold, and a `face` if something covers part of it, such as the pirate's eye patch.
- **Older way:** put `FACE_STEP=placed` in `.env.local` and start the app again. The real face then stays in the picture, and Qwen-Image-Edit-2511 changes its expression.
- **Face, half or full body:** `components/bodyCheck.ts` looks on the guest's own device how much of them the photo shows, with Google's pose model (loaded from Google when the page needs it; the photo is not sent there). If it is not the whole person, the page asks Yes or No for a full-body photo. A full-body photo keeps the guest's own build. For a face-only photo `KirdarFrame` sets the head to a natural size, as the picture model copies the size of the head from the photo.
- **Expression:** each character has a `mood` in `lib/characters.ts`, and the AI picks one for typed ideas. The moods are described in `MOODS` in `lib/workflow.ts`. Photos with several people keep their own expressions.
- **Face rules:** the prompt that keeps the face the same is in `lib/workflow.ts`. Do not name things such as "glasses" there, because the model then adds them.
- **Queue:** one picture at a time, in `lib/store.ts`. It is saved with the pictures, so after a crash or a restart it goes on by itself. A failed picture is tried once more, unless the AI refused it, and is given up after 4 minutes.
- **Crashes:** `scripts/start.mjs` checks the AI engine, the app and the internet connection, and starts them again when they stop, do not answer or are stuck. The Kirdar window says what happened and when.
- **Weak connections:** `components/useCreations.ts` shows a picture in the history at once, sends it up to three times over a weak connection, and keeps the photo for "Try again" if that fails. The page picks the id, so the same picture is never made twice. The website runs in Mumbai (`vercel.json`), close to this PC.
- **Kiosk flow:** first the photo, then one tap on a character starts the picture. The input box is for the guest's own idea, in any language. Tapping a character before the photo opens the camera and starts after it. Large standing and wide screens have their own sizes at the end of `app/globals.css`.
- **Typed ideas:** Qwen3.5 turns the words into a full description and keeps everything the guest asked for: clothes, colours, pose, action, place, art style and expression. It fills in only what is missing. The AI also checks each idea and its picture, and refuses anything that does not suit a family booth. The rules are in `lib/check.ts`.
- **Live AR:** the scenes are in `components/arScenes.ts` and their pictures in `public/ar/`, made with `node scripts/make-ar.ts <name>`. The camera effect runs in the visitor's browser, which downloads the cut-out model from Google and jsDelivr.
- **Sending:** WhatsApp and email open the visitor's own app with a link to the picture. Anyone with the link can see it until the picture is deleted.
- **Photos:** a visitor's own browser may keep a picture for up to an hour so that it loads fast. Otherwise they are kept only in `data/creations/` on this PC, until someone deletes them with the bin button. There is no other copy, so back this folder up if the pictures matter. New pictures stop when less than 5 GB is free on the disk.

## Use it from any device

```
phone or laptop -> website on Vercel -> Cloudflare tunnel -> this PC (app + ComfyUI)
```

The website runs on Vercel. The pictures are still made on this PC, so it must be on with `Start.bat` open.

| Where | Setting | What it is |
| --- | --- | --- |
| PC, `.env.local` | `BOOTH_KEY` | Long random key. The PC refuses internet requests without it. |
| PC, `.env.local` | `TUNNEL_NAME` | Name of a permanent Cloudflare tunnel. Without it, `Start.bat` opens a temporary tunnel and updates `BOOTH_URL` on Vercel at every start, which takes about a minute. |
| Vercel | `BOOTH_KEY` | The same key. |
| Vercel | `BOOTH_URL` | The tunnel address, for example `https://booth.example.com`. |
| Vercel | `ACCESS_CODE` | Code that visitors type first. Leave it out to let everyone in. |

Each visitor sees only their own pictures and can have 3 on the way at once. Never put `.env.local` on GitHub, and never set `BOOTH_URL` on the PC.

**Start with Windows:** run `powershell -ExecutionPolicy Bypass -File scripts\autostart.ps1`. Add `-Remove` to undo it.
