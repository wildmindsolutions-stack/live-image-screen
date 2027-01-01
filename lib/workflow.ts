import type { Character, Mood } from './characters.ts';

export type Mode = 'fast' | 'detailed';
export const STEPS: Record<Mode, number> = { fast: 4, detailed: 8 };

/** Short and without naming beards or moles: FLUX.2 tends to draw whatever is named, also on people who have none. */
const FACE_RULES =
  'Waist-up portrait, facing the camera, at the same distance as image 1. Keep the face, hair, skin tone, age and everything worn on the face exactly as in image 1. The whole face can be seen. Modest clothes with a high neckline.';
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

/** A real face gets its expression in a later step, so it is drawn relaxed. The drawn forehead stays in the picture, and an acted expression would leave its wrinkles there. */
const drawnMood = (mood: Mood, realFace: boolean) => (realFace && mood !== 'joyful' ? 'relaxed and calm, with a smooth forehead and the mouth closed' : MOODS[mood]);

/** `who` is what the photo shows, such as "man with a short beard". Without it the model sometimes swaps men and women. */
export const buildPrompt = (c: Character, who = 'person') =>
  `The same ${who} from image 1, now dressed as ${c.look}, ${c.scene}. ${FACE_RULES} Their expression is ${drawnMood(c.mood, wantsRealFace(c))}. ${c.style ?? PHOTO} No text, flags or logos.`;

/** Painted and drawn styles need a drawn face. All others get the guest's real face from the photo. */
export const wantsRealFace = (of: Character | string) => (typeof of === 'string' ? !ART.test(of) : !of.style);

/** For an idea the guest typed. `scene` is the same idea as a full English description. */
export const buildIdeaPrompt = (idea: string, scene: string, who = 'person', mood: Mood = 'confident') =>
  `The same ${who} from image 1, now dressed as: ${scene}. Replace the whole background of image 1 with a new, detailed place full of the things this idea needs, and replace the clothes with a fitting, family-friendly costume. The picture still shows the same ${who}. ${FACE_RULES} Their expression is ${drawnMood(mood, wantsRealFace(idea))}. ${ART.test(idea) ? 'Use the art style the idea asks for.' : PHOTO} No text, flags or logos.`;

const CLIP = { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', type: 'qwen_image', device: 'default' } };
/** Typed text must not be able to end its turn and speak for the model. */
const plain = (text: string) => text.replaceAll('<|', '< |');

/** Asks Qwen3.5 a question with a short answer. `ask` holds the answer. */
export const buildQuestion = ({ system, question, image, length = 8 }: { system: string; question: string; image?: string; length?: number }) => ({
  clip: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen3.5_9b_w4a8_gptq.safetensors', type: 'stable_diffusion', device: 'default' } },
  ...(image && { load: { class_type: 'LoadImage', inputs: { image } } }),
  write: {
    class_type: 'TextGenerateV2',
    inputs: { clip: ['clip', 0], system_prompt: system, prompt: plain(question), max_length: length, sampling_mode: 'off', thinking: false, ...(image && { 'images.image1': ['load', 0] }) },
  },
  ask: { class_type: 'PreviewAny', inputs: { source: ['write', 0] } },
});

/** Megapixels of the drawn picture. The face step makes it 1.5 times larger on each side. */
const SIZE: Record<Mode, number> = { fast: 1, detailed: 1.7 };

/**
 * The job in ComfyUI's API format. `image` is the uploaded file name.
 * FLUX.2 Klein draws the character and the place. Qwen-Image-Edit only changes the expression on a close-up, because
 * in tests FLUX.2 changed the person there (it removed beards and added them to women).
 */
export function buildWorkflow({ prompt, image, mode, seed, realFace, mood }: { prompt: string; image?: string; mode: Mode; seed: number; realFace?: boolean; mood?: Mood }) {
  const reference = (conditioning: string) => ({ class_type: 'ReferenceLatent', inputs: { conditioning: [conditioning, 0], latent: ['latent', 0] } });
  const askMood = (text: string) => ({ class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['moodClip', 0], vae: ['moodVae', 0], prompt: text, image1: ['close', 0] } });
  const width = image ? ['size', 0] : 896;
  const height = image ? ['size', 1] : 1152;
  return {
    unet: { class_type: 'UNETLoader', inputs: { unet_name: 'flux-2-klein-4b.safetensors', weight_dtype: 'default' } },
    clip: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_4b.safetensors', type: 'flux2', device: 'default' } },
    vae: { class_type: 'VAELoader', inputs: { vae_name: 'flux2-vae.safetensors' } },
    pos: { class_type: 'CLIPTextEncode', inputs: { clip: ['clip', 0], text: prompt } },
    neg: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['pos', 0] } },
    ...(image && {
      load: { class_type: 'LoadImage', inputs: { image } },
      scale: { class_type: 'ImageScaleToTotalPixels', inputs: { image: ['load', 0], upscale_method: 'lanczos', megapixels: SIZE[mode], resolution_steps: 16 } },
      size: { class_type: 'GetImageSize', inputs: { image: ['scale', 0] } },
      latent: { class_type: 'VAEEncode', inputs: { pixels: ['scale', 0], vae: ['vae', 0] } },
      posPhoto: reference('pos'),
      negPhoto: reference('neg'),
    }),
    guide: { class_type: 'CFGGuider', inputs: { model: ['unet', 0], positive: [image ? 'posPhoto' : 'pos', 0], negative: [image ? 'negPhoto' : 'neg', 0], cfg: 1 } },
    noise: { class_type: 'RandomNoise', inputs: { noise_seed: seed } },
    sampler: { class_type: 'KSamplerSelect', inputs: { sampler_name: 'euler' } },
    sigmas: { class_type: 'Flux2Scheduler', inputs: { steps: STEPS[mode], width, height } },
    empty: { class_type: 'EmptyFlux2LatentImage', inputs: { width, height, batch_size: 1 } },
    sample: { class_type: 'SamplerCustomAdvanced', inputs: { noise: ['noise', 0], guider: ['guide', 0], sampler: ['sampler', 0], sigmas: ['sigmas', 0], latent_image: ['empty', 0] } },
    decode: { class_type: 'VAEDecode', inputs: { samples: ['sample', 0], vae: ['vae', 0] } },
    // Puts the face from the photo onto the drawn one and makes the picture 1.5 times larger. See comfy/kirdar_face.py.
    ...(image && realFace && {
      faces: { class_type: 'LoadMediaPipeFaceLandmarker', inputs: { model_name: 'mediapipe_face_fp32.safetensors' } },
      place: { class_type: 'KirdarFace', inputs: { face_model: ['faces', 0], photo: ['load', 0], picture: ['decode', 0], enlarge: 1.5, light: 0.9, ...(mood && { close: ['moodDecode', 0] }) } },
    }),
    // Gives a close-up of the real face the expression that suits the scene.
    ...(image && realFace && mood && {
      close: { class_type: 'KirdarClose', inputs: { face_model: ['faces', 0], photo: ['load', 0], size: 768 } },
      moodUnet: { class_type: 'UNETLoader', inputs: { unet_name: 'qwen_image_edit_2511_int8_convrot.safetensors', weight_dtype: 'default' } },
      moodLora: { class_type: 'LoraLoaderModelOnly', inputs: { model: ['moodUnet', 0], lora_name: 'Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors', strength_model: 1 } },
      moodShift: { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['moodLora', 0], shift: 3.1 } },
      moodNorm: { class_type: 'CFGNorm', inputs: { model: ['moodShift', 0], strength: 1 } },
      moodClip: CLIP,
      moodVae: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
      moodLatent: { class_type: 'VAEEncode', inputs: { pixels: ['close', 0], vae: ['moodVae', 0] } },
      moodPos: askMood(buildMoodPrompt(mood)),
      moodNeg: askMood(''),
      moodSample: {
        class_type: 'KSampler',
        inputs: { model: ['moodNorm', 0], positive: ['moodPos', 0], negative: ['moodNeg', 0], latent_image: ['moodLatent', 0], seed, steps: 4, cfg: 1, sampler_name: 'euler', scheduler: 'simple', denoise: 1 },
      },
      moodDecode: { class_type: 'VAEDecode', inputs: { samples: ['moodSample', 0], vae: ['moodVae', 0] } },
    }),
    // PreviewImage writes to ComfyUI's temp folder only, so nothing piles up in its output folder.
    save: { class_type: 'PreviewImage', inputs: { images: [image && realFace ? 'place' : 'decode', 0] } },
  };
}
