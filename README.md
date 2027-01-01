# Kirdar

Take a photo, pick a character or type any idea, and get a picture of yourself as that character. Everything runs on this PC.

- **Start:** double-click `Start.bat`, then use http://localhost:3200. Keep the window open. Close it to stop.
- **Needs:** ComfyUI and these models in `D:\ComfyUI`. FLUX.2 Klein 4B (Apache 2.0) draws the picture: `flux-2-klein-4b`, `qwen_3_4b` and `flux2-vae` from `Comfy-Org/flux2-klein-4B` on Hugging Face. Qwen-Image-Edit-2511 changes the expression, because FLUX.2 changed the person there. Qwen3.5 9B (Apache 2.0, small 4-bit version) checks typed ideas and pictures and turns each idea into a detailed description: `qwen3.5_9b_w4a8_gptq` from `Comfy-Org/Qwen3.5`. The engine keeps 3 GB of graphics memory free (`--vram-headroom`). Without that, switching between the models can get stuck.
- **Add a character:** copy a block in `lib/characters.ts`, change the text, run `npm run previews <id>` while ComfyUI is on, then start the app again.
- **Real face:** after the AI makes the picture, `comfy/kirdar_face.py` puts the guest's own face from the photo onto it, with the light of the new scene. Painted and cartoon styles keep the drawn face. It needs `detection/mediapipe_face_fp32.safetensors` (from `Comfy-Org/mediapipe` on Hugging Face) in the models folder.
- **Expression:** each character has a `mood` in `lib/characters.ts`, and the AI picks one for typed ideas. The expression is changed on a large close-up of the real face first, so the person stays the same. The moods are described in `MOODS` in `lib/workflow.ts`. Photos with several people keep their own expressions.
- **Face rules:** the prompt that keeps the face the same is in `lib/workflow.ts`. Do not name things such as "glasses" there, because the model then adds them.
- **Typed ideas:** the AI checks each typed idea and its picture, and refuses anything that does not suit a family booth. The rules are in `lib/check.ts`.
- **Live AR:** the scenes are in `components/arScenes.ts` and their pictures in `public/ar/`, made with `node scripts/make-ar.ts <name>`. The camera effect runs in the visitor's browser, which downloads the cut-out model from Google and jsDelivr.
- **Sending:** WhatsApp and email open the visitor's own app with a link to the picture. Anyone with the link can see it until the picture is deleted.
- **Photos:** kept in `data/` and deleted after 24 hours, or at once with the bin button. Expired photos are removed while the app is running or the next time it starts.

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
