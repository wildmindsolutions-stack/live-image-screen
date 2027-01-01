import type { Character, Mood } from './characters.ts';

export type Mode = 'fast' | 'detailed';
export const STEPS: Record<Mode, number> = { fast: 4, detailed: 40 };

/** Keeps the face. Worked better in tests than simply asking for "the same face". */
const FACE_RULES =
  'Waist-up portrait, same camera distance and head size as Picture 1. Change only the clothes, headwear and background. Add nothing to the face and take nothing away from it, so everything they wear on the face stays. ' +
  'Keep the head, face width, cheeks, jaw, eyes, nose, mouth, facial hair, hair, skin tone and age identical to Picture 1. ' +
  'The face is fully visible. Fully clothed.';
const PHOTO =
  'Photorealistic, unedited photo in natural light. The same light falls on the face, the clothes and the background, with the direction and colour it has in this place, soft real shadows and true skin colour. No studio flash, no glow around the person, no HDR look.';

/** What the face does for each mood. Small changes look real, big ones look like acting. */
export const MOODS: Record<Mood, string> = {
  proud: 'calm and dignified, mouth closed, with only a hint of a smile',
  brave: 'quietly brave and sure: a steady look, smooth forehead, mouth closed, with the faintest hint of a smile',
  focused: 'serious and attentive: eyes very slightly narrowed, mouth closed and relaxed, no smile and no frown',
  sly: 'a small, daring smirk: one corner of the mouth raised, one eyebrow slightly raised, mouth closed',
  confident: 'relaxed and confident, with a slight closed-mouth half smile',
  warm: 'a warm, genuine smile that reaches the eyes',
  joyful: 'a big, happy, natural laugh with the upper teeth showing',
  wonder: 'gentle wonder: bright eyes, eyebrows slightly raised, a small amazed smile with the lips just parted',
};
const buildMoodPrompt = (mood: Mood) =>
  `Change only the facial expression of the person in Picture 1 to ${MOODS[mood]}. It is subtle, natural and real. This is the same person at the same age: keep the face shape, eyes, nose, lips, hair, skin and everything on the face exactly as they are, add no marks, ` +
  'and keep the head position, head size, camera, light, clothes and background identical to Picture 1. Photorealistic photo.';
const ART = /paint|sketch|draw|cartoon|anime|comic|manga|pixel|watercolou?r|illustrat|clay|statue|\b3d\b|pixar|ghibli|poster/i;

export const buildPrompt = (c: Character) => `Dress the person in Picture 1 as ${c.look}, ${c.scene}. ${FACE_RULES} Their expression is ${MOODS[c.mood]}. ${c.style ?? PHOTO} No text, flags or logos.`;

/** Painted and drawn styles need a drawn face. All others get the guest's real face from the photo. */
export const wantsRealFace = (of: Character | string) => (typeof of === 'string' ? !ART.test(of) : !of.style);

/** For an idea the guest typed. `who` is what the photo shows, such as "man with a short beard", because some ideas make the model swap men and women. */
export const buildIdeaPrompt = (idea: string, who = 'person', mood: Mood = 'confident') =>
  `Dress the ${who} in Picture 1 as: ${idea}. The result still shows the same ${who}. Give them a fitting, modest, family-friendly costume and a detailed matching background. ${FACE_RULES} Their expression is ${MOODS[mood]}. ${ART.test(idea) ? 'Use the art style the idea asks for.' : PHOTO} No text, flags or logos.`;

const CLIP = { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', type: 'qwen_image', device: 'default' } };

/** Asks the language model that the picture model already uses a YES or NO question. See comfy/kirdar_ask.py. */
export const buildQuestion = ({ system, question, image }: { system: string; question: string; image?: string }) => ({
  clip: CLIP,
  ...(image && { load: { class_type: 'LoadImage', inputs: { image } } }),
  ask: { class_type: 'KirdarAsk', inputs: { clip: ['clip', 0], system, question, ...(image && { image: ['load', 0] }) } },
});

/** The Qwen-Image-Edit-2511 job in ComfyUI's API format. `image` is the uploaded file name. */
export function buildWorkflow({ prompt, image, mode, seed, realFace, mood }: { prompt: string; image?: string; mode: Mode; seed: number; realFace?: boolean; mood?: Mood }) {
  const fast = mode === 'fast';
  const encode = (text: string, picture = image && 'scale') => ({ class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['clip', 0], vae: ['vae', 0], prompt: text, ...(picture && { image1: [picture, 0] }) } });
  const quick = fast || mood; // The expression always takes the 4-step way, it is a small change.
  const model = (from: string, name = '') => ({
    [`${name}shift`]: { class_type: 'ModelSamplingAuraFlow', inputs: { model: [from, 0], shift: 3.1 } },
    [`${name}norm`]: { class_type: 'CFGNorm', inputs: { model: [`${name}shift`, 0], strength: 1 } },
  });
  return {
    unet: { class_type: 'UNETLoader', inputs: { unet_name: 'qwen_image_edit_2511_int8_convrot.safetensors', weight_dtype: 'default' } },
    clip: CLIP,
    vae: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
    ...(quick && { lora: { class_type: 'LoraLoaderModelOnly', inputs: { model: ['unet', 0], lora_name: 'Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors', strength_model: 1 } } }),
    ...model(fast ? 'lora' : 'unet'),
    ...(image
      ? {
          load: { class_type: 'LoadImage', inputs: { image } },
          scale: { class_type: 'FluxKontextImageScale', inputs: { image: ['load', 0] } },
          latent: { class_type: 'VAEEncode', inputs: { pixels: ['scale', 0], vae: ['vae', 0] } },
        }
      : { latent: { class_type: 'EmptySD3LatentImage', inputs: { width: 896, height: 1152, batch_size: 1 } } }),
    pos: encode(prompt),
    neg: encode(''),
    sample: {
      class_type: 'KSampler',
      inputs: { model: ['norm', 0], positive: ['pos', 0], negative: ['neg', 0], latent_image: ['latent', 0], seed, steps: STEPS[mode], cfg: fast ? 1 : 4, sampler_name: 'euler', scheduler: 'simple', denoise: 1 },
    },
    decode: { class_type: 'VAEDecode', inputs: { samples: ['sample', 0], vae: ['vae', 0] } },
    // Puts the face from the photo onto the drawn one and makes the picture 1.5 times larger. See comfy/kirdar_face.py.
    ...(image && realFace && {
      faces: { class_type: 'LoadMediaPipeFaceLandmarker', inputs: { model_name: 'mediapipe_face_fp32.safetensors' } },
      place: { class_type: 'KirdarFace', inputs: { face_model: ['faces', 0], photo: ['load', 0], picture: ['decode', 0], enlarge: 1.5, light: 0.9, ...(mood && { close: ['moodDecode', 0] }) } },
    }),
    // Gives a close-up of the real face the expression that suits the scene.
    ...(image && realFace && mood && {
      close: { class_type: 'KirdarClose', inputs: { face_model: ['faces', 0], photo: ['load', 0], size: 768 } },
      ...(!fast && model('lora', 'mood')),
      moodLatent: { class_type: 'VAEEncode', inputs: { pixels: ['close', 0], vae: ['vae', 0] } },
      moodPos: encode(buildMoodPrompt(mood), 'close'),
      moodNeg: encode('', 'close'),
      moodSample: {
        class_type: 'KSampler',
        inputs: { model: [fast ? 'norm' : 'moodnorm', 0], positive: ['moodPos', 0], negative: ['moodNeg', 0], latent_image: ['moodLatent', 0], seed, steps: STEPS.fast, cfg: 1, sampler_name: 'euler', scheduler: 'simple', denoise: 1 },
      },
      moodDecode: { class_type: 'VAEDecode', inputs: { samples: ['moodSample', 0], vae: ['vae', 0] } },
    }),
    // PreviewImage writes to ComfyUI's temp folder only, so nothing piles up in its output folder.
    save: { class_type: 'PreviewImage', inputs: { images: [image && realFace ? 'place' : 'decode', 0] } },
  };
}
