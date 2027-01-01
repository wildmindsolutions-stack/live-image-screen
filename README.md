# Kirdar

Take a photo, pick a character, and get a picture of yourself as that character. Everything runs on this PC.

- **Start:** double-click `Start.bat`, then use http://localhost:3200. Keep the window open. Close it to stop.
- **Needs:** ComfyUI and the Qwen-Image-Edit-2511 files in `D:\ComfyUI`.
- **Add a character:** copy a block in `lib/characters.ts`, change the text, run `npm run previews <id>` while ComfyUI is on, then start the app again.
- **Face rules:** the prompt that keeps the face the same is in `lib/workflow.ts`. Do not name things such as "glasses" there, because the model then adds them.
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
