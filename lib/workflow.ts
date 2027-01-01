import type { Character } from './characters.ts';

export type Mode = 'fast' | 'detailed';
export const STEPS: Record<Mode, number> = { fast: 4, detailed: 40 };

/** Keeps the face. Worked better in tests than simply asking for "the same face". */
const FACE_RULES =
  'Waist-up portrait, same camera distance and head size as Picture 1. Change only the clothes, headwear and background. Add nothing to the face. ' +
  'Keep the head, face width, cheeks, jaw, eyes, nose, mouth, facial hair, hair, moles, skin tone, skin brightness, age and expression identical to Picture 1. ' +
  'The face is fully visible and softly, evenly lit as in Picture 1. Fully clothed.';
const PHOTO = 'Photorealistic photo with natural lighting.';
const ART = /paint|sketch|draw|cartoon|anime|comic|manga|pixel|watercolou?r|illustrat|clay|statue|\b3d\b|pixar|ghibli|poster/i;

export const buildPrompt = (c: Character) => `Dress the person in Picture 1 as ${c.look}, ${c.scene}. ${FACE_RULES} ${c.style ?? PHOTO} No text, flags or logos.`;

/** Painted and drawn styles need a drawn face. All others get the guest's real face from the photo. */
export const wantsRealFace = (of: Character | string) => (typeof of === 'string' ? !ART.test(of) : !of.style);

/** For an idea the guest typed. `who` is what the photo shows, such as "man with a short beard", because some ideas make the model swap men and women. */
export const buildIdeaPrompt = (idea: string, who = 'person') =>
  `Dress the ${who} in Picture 1 as: ${idea}. The result still shows the same ${who}. Give them a fitting, modest, family-friendly costume and a detailed matching background. ${FACE_RULES} ${ART.test(idea) ? 'Use the art style the idea asks for.' : PHOTO} No text, flags or logos.`;

const CLIP = { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', type: 'qwen_image', device: 'default' } };

/** Asks the language model that the picture model already uses a YES or NO question. See comfy/kirdar_ask.py. */
export const buildQuestion = ({ system, question, image }: { system: string; question: string; image?: string }) => ({
  clip: CLIP,
  ...(image && { load: { class_type: 'LoadImage', inputs: { image } } }),
  ask: { class_type: 'KirdarAsk', inputs: { clip: ['clip', 0], system, question, ...(image && { image: ['load', 0] }) } },
});

/** The Qwen-Image-Edit-2511 job in ComfyUI's API format. `image` is the uploaded file name. */
export function buildWorkflow({ prompt, image, mode, seed, realFace }: { prompt: string; image?: string; mode: Mode; seed: number; realFace?: boolean }) {
  const fast = mode === 'fast';
  const ref = image ? { image1: ['scale', 0] } : {};
  const encode = (text: string) => ({ class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['clip', 0], vae: ['vae', 0], prompt: text, ...ref } });
  return {
    unet: { class_type: 'UNETLoader', inputs: { unet_name: 'qwen_image_edit_2511_int8_convrot.safetensors', weight_dtype: 'default' } },
    clip: CLIP,
    vae: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
    ...(fast && { lora: { class_type: 'LoraLoaderModelOnly', inputs: { model: ['unet', 0], lora_name: 'Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors', strength_model: 1 } } }),
    shift: { class_type: 'ModelSamplingAuraFlow', inputs: { model: [fast ? 'lora' : 'unet', 0], shift: 3.1 } },
    norm: { class_type: 'CFGNorm', inputs: { model: ['shift', 0], strength: 1 } },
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
      place: { class_type: 'KirdarFace', inputs: { face_model: ['faces', 0], photo: ['load', 0], picture: ['decode', 0], enlarge: 1.5, light: 0.9 } },
    }),
    // PreviewImage writes to ComfyUI's temp folder only, so nothing piles up in its output folder.
    save: { class_type: 'PreviewImage', inputs: { images: [image && realFace ? 'place' : 'decode', 0] } },
  };
}
