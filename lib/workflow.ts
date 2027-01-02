import type { Character, Mood } from './characters.ts';
import type { Body } from './types.ts';

export type Mode = 'fast' | 'detailed';
export const STEPS: Record<Mode, number> = { fast: 4, detailed: 8 };

/**
 * The prompts follow the guide for FLUX.2 Klein: full sentences, the person first, then clothes, place, light and camera.
 * The model has no negative prompt, so they say what is wanted and never what is not. They do not name beards or moles,
 * because FLUX.2 draws whatever is named, also on people who have none.
 */
const SAME = 'Their face, hair, skin tone, age, body and everything worn on the face stay exactly as in image 1. The clothes and the whole background are new.';
const FRAME = 'A full-length photograph from the front at chest height, taken from a few metres away. The whole person is in the picture, from above the head down to the shoes, standing on the ground, with a little space above the head and floor below the feet. They look into the camera and the whole face is clearly visible. The head is small compared with the long body and legs, as in real life. It is one body with exactly two arms and two legs, and each hand has five fingers. Modest clothes with a high neckline, and plain fabric and signs.';
/** A full-body photo also shows how the guest is built. Without these words everyone gets the body of a model. */
const SAME_BODY = 'Their face, hair, skin tone, age and everything worn on the face stay exactly as in image 1. Their body also stays exactly as in image 1: the same weight, belly, waist, shoulder width, arms, legs, height and head size, and the new clothes are cut to fit this body. The clothes and the whole background are new.';
const ownBody = (frame: string) => frame.replace('The head is small compared with the long body and legs, as in real life. It is one', 'The proportions are those of image 1. It is one').replace('Real proportions:', 'The proportions of image 1:');
/** What the photo tells about the guest. `build` is a few words such as "slim build", only from a full-body photo. */
export type Guest = { who?: string; build?: string; body?: Body };
const guest = ({ who = 'person', build, body }: Guest) => `The same ${who} from image 1${body === 'full' ? `, with the same ${build ?? 'body'},` : ''}`;
/** For a typed idea where the person does not stand. Words about shoes on the floor would draw a second pair of legs there. */
const RIDING = 'A wide photograph from the front and a little from the side, taken from several metres away. The whole person and everything they ride or sit on fit in the picture, with space above the head and ground below. They turn the face to the camera and the whole face is clearly visible. Real proportions: one body with exactly two arms and two legs, and five fingers on each hand. Modest clothes with a high neckline, and plain fabric and signs.';
const NOT_STANDING = /\b(rid(es?|ing)|sit(s|ting)?|seated|driv(es?|ing)|fly(ing)?|flies|swim(s|ming)?|ly(ing)|kneel(s|ing)?|crouch(es|ing)?|jump(s|ing)?|climb(s|ing)?|astride)\b/i;
/** For a typed idea that asks for a closer picture. */
const CLOSER = 'A photograph from the front at eye level, showing the person as close as the idea asks for, looking into the camera, with the whole face clearly visible, modest clothes with a high neckline, and plain fabric and signs.';
const CLOSE_IDEA = /close.?up|head.?shot|half.?body|waist.?up|upper body|selfie|passport|only (the |my )?face/i;
const lit = (light: string) =>
  `${light} falls on the face and neck exactly as it falls on the clothes and the background: the same direction, colour and strength, with soft natural shadows beside the nose and under the chin.`;
const CAMERA = 'An unedited photograph taken on location with a full-frame camera and a 50mm lens at f/4: the person is sharp from head to shoes, with real skin texture, fine fabric and metal details, true colours and natural contrast, and the background is slightly out of focus.';

/** What the face does for each mood. Small changes look real, big ones look like acting. */
export const MOODS: Record<Mood, string> = {
  proud: 'calm and dignified, mouth closed, with only a hint of a smile',
  brave: 'quietly brave and sure: a steady look, smooth forehead, mouth closed, with the faintest hint of a smile',
  focused: 'serious and attentive: eyes very slightly narrowed, mouth closed and relaxed, no smile and no frown',
  sly: 'a small, daring smirk: one corner of the mouth raised, one eyebrow slightly raised, mouth closed',
  confident: 'relaxed and confident, with a slight closed-mouth half smile',
  warm: 'a warm, genuine smile that reaches the eyes',
  joyful: 'a big, happy, natural smile with the upper teeth showing and both eyes open and bright',
  playful: 'playful and amused: a cheeky, slightly lopsided grin with one eyebrow a little raised, and both eyes looking straight into the camera',
  wonder: 'happy wonder: a soft, delighted smile, bright open eyes looking into the camera and a smooth forehead',
};
const buildMoodPrompt = (mood: Mood) =>
  `Change only the facial expression of the person in Picture 1 to ${MOODS[mood]}. It is subtle, natural and real. This is the same person at the same age: keep the face shape, eyes, nose, lips, hair, skin and everything on the face exactly as they are, add no marks, ` +
  'and keep the head position, head size, camera, light, clothes and background identical to Picture 1. Photorealistic photo.';
/** The words this add-on was trained with. Do not name spots, pores or earrings here: FLUX.2 would draw them. */
const buildHeadPrompt = (mood: Mood, face?: string) =>
  'head_swap: start with Picture 1 as the base image, keeping its lighting, environment, and background. remove the head from Picture 1 completely and replace it with the head from Picture 2, ' +
  'strictly preserving the face shape, jaw, eyebrows, eyes, nose, lips, hair and skin of Picture 2. copy only the head rotation from Picture 1. Keep the hat, crown, helmet or head covering of Picture 1, ' +
  `the body, clothing, pose, framing, and background intact. ${face ? `The person wears ${face}. ` : ''}The expression is ${MOODS[mood]}. Lit by the light of Picture 1, natural photo.`;
/** Words of the add-on that makes the picture look like a real photo. Its strength is 0.35, because 0.6 made costumes plainer. */
const REALISTIC = ' transform the image to realistic photograph. add realistic details to the corrupted image. restore high frequence details from the corrupted image.';
const ART = /paint|sketch|draw|cartoon|anime|comic|manga|pixel|watercolou?r|illustrat|clay|statue|\b3d\b|pixar|ghibli|poster/i;

/** A real face gets its expression in a later step, so it is drawn relaxed. The drawn forehead stays in the picture, and an acted expression would leave its wrinkles there. */
const drawnMood = (mood: Mood, realFace: boolean) => (realFace && mood !== 'joyful' && mood !== 'playful' ? 'relaxed and calm, with a smooth forehead and the mouth closed' : MOODS[mood]);

/** `who` is what the photo shows, such as "man with a short beard". Without it the model sometimes swaps men and women. */
export const buildPrompt = (c: Character, g: Guest = {}) =>
  `${guest(g)} is now ${c.look}, ${c.scene}. They are ${c.pose}.${c.face ? ` On the face they wear ${c.face}.` : ''} Their expression is ${drawnMood(c.mood, wantsRealFace(c))}. ${g.body === 'full' ? `${SAME_BODY} ${ownBody(FRAME)}` : `${SAME} ${FRAME}`} ${lit(c.light)} ${c.style ?? CAMERA}`;

/** Painted and drawn styles need a drawn face. All others get the guest's real face from the photo. */
export const wantsRealFace = (of: Character | string) => (typeof of === 'string' ? !ART.test(of) : !of.style);

/** What a description puts on the face, such as "dark sunglasses". The head is generated again later and must keep it. */
export const faceWear = (scene: string) => scene.match(/wearing ([^.]{3,90}?) on (?:the|their) face/i)?.[1];

/** For an idea the guest typed. `scene` is the same idea as a full English description, which ends with the light. */
export const buildIdeaPrompt = (idea: string, scene: string, g: Guest = {}, mood: Mood = 'confident') =>
  `${guest(g)} is now ${scene}. The place is detailed and full of the things this idea needs, and the costume is family-friendly. Their expression is ${drawnMood(mood, wantsRealFace(idea))}. ${g.body === 'full' ? SAME_BODY : SAME} ${(g.body === 'full' ? ownBody : String)(CLOSE_IDEA.test(idea) ? CLOSER : NOT_STANDING.test(scene.match(/They are [^.]*/)?.[0] ?? idea) ? RIDING : FRAME)} ${lit('The light of this place')} ${ART.test(idea) ? `Made in the art style this idea asks for: ${idea}.` : CAMERA}`;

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

/** Megapixels of the drawn picture. A whole body needs more of them than a portrait, or hands and faces get rough. */
const SIZE: Record<Mode, number> = { fast: 1.5, detailed: 2.2 };
/** How much larger the face step makes each side, so that the new head keeps its details. */
const ENLARGE: Record<Mode, number> = { fast: 1.5, detailed: 1.3 };
/** Side of the generated head in pixels. */
const HEAD = 1024;

/** `FACE_STEP=placed` in .env.local goes back to the older way, where the real face itself stays in the picture. */
const PLACED = process.env.FACE_STEP === 'placed';

/**
 * The job in ComfyUI's API format. `image` is the uploaded file name.
 * FLUX.2 Klein draws the character and the place. The real face is then placed on it as a guide, and FLUX.2 generates
 * the whole head again from a close-up of the photo, so the face is the guest's and has the light of the scene.
 * The older way (`placed`) keeps the real face and lets Qwen-Image-Edit change its expression on a close-up.
 */
export function buildWorkflow({ prompt, image, mode, seed, realFace, mood, face, body = 'half', placed = PLACED }: { prompt: string; image?: string; mode: Mode; seed: number; realFace?: boolean; mood?: Mood; face?: string; body?: Body; placed?: boolean }) {
  const askMood = (text: string) => ({ class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['moodClip', 0], vae: ['moodVae', 0], prompt: text, image1: ['close', 0] } });
  const lora = (model: string, lora_name: string, strength_model: number) => ({ class_type: 'LoraLoaderModelOnly', inputs: { model: [model, 0], lora_name, strength_model } });
  const see = (conditioning: string, latent: string) => ({ class_type: 'ReferenceLatent', inputs: { conditioning: [conditioning, 0], latent: [latent, 0] } });
  const real = image && realFace;
  const newHead = real && mood && !placed;
  const oldWay = real && mood && placed;
  const width = image ? ['size', 0] : 896;
  const height = image ? ['size', 1] : 1152; // Only for the AI-made people of the previews.
  return {
    unet: { class_type: 'UNETLoader', inputs: { unet_name: 'flux-2-klein-4b.safetensors', weight_dtype: 'default' } },
    clip: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_4b.safetensors', type: 'flux2', device: 'default' } },
    vae: { class_type: 'VAELoader', inputs: { vae_name: 'flux2-vae.safetensors' } },
    pos: { class_type: 'CLIPTextEncode', inputs: { clip: ['clip', 0], text: newHead ? prompt + REALISTIC : prompt } },
    neg: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['pos', 0] } },
    ...(image && {
      load: { class_type: 'LoadImage', inputs: { image } },
      scale: { class_type: 'ImageScaleToTotalPixels', inputs: { image: ['frame', 0], upscale_method: 'lanczos', megapixels: SIZE[mode], resolution_steps: 16 } },
      faces: { class_type: 'LoadMediaPipeFaceLandmarker', inputs: { model_name: 'mediapipe_face_fp32.safetensors' } },
      // Makes the head in the photo as large as it should be in the picture. See comfy/kirdar_face.py.
      frame: { class_type: 'KirdarFrame', inputs: { face_model: ['faces', 0], photo: ['load', 0], body } },
      size: { class_type: 'KirdarSize', inputs: { face_model: ['faces', 0], photo: ['load', 0], megapixels: SIZE[mode] } },
      latent: { class_type: 'VAEEncode', inputs: { pixels: ['scale', 0], vae: ['vae', 0] } },
      posPhoto: see('pos', 'latent'),
      negPhoto: see('neg', 'latent'),
    }),
    guide: { class_type: 'CFGGuider', inputs: { model: [newHead ? 'photoLora' : 'unet', 0], positive: [image ? 'posPhoto' : 'pos', 0], negative: [image ? 'negPhoto' : 'neg', 0], cfg: 1 } },
    noise: { class_type: 'RandomNoise', inputs: { noise_seed: seed } },
    sampler: { class_type: 'KSamplerSelect', inputs: { sampler_name: 'euler' } },
    sigmas: { class_type: 'Flux2Scheduler', inputs: { steps: STEPS[mode], width, height } },
    empty: { class_type: 'EmptyFlux2LatentImage', inputs: { width, height, batch_size: 1 } },
    sample: { class_type: 'SamplerCustomAdvanced', inputs: { noise: ['noise', 0], guider: ['guide', 0], sampler: ['sampler', 0], sigmas: ['sigmas', 0], latent_image: ['empty', 0] } },
    decode: { class_type: 'VAEDecode', inputs: { samples: ['sample', 0], vae: ['vae', 0] } },
    // Puts the face from the photo onto the drawn one and makes the picture 1.5 times larger. See comfy/kirdar_face.py.
    ...(real && {
      place: { class_type: 'KirdarFace', inputs: { face_model: ['faces', 0], photo: ['load', 0], picture: ['decode', 0], enlarge: ENLARGE[mode], light: 0.9, ...(oldWay && { close: ['moodDecode', 0] }) } },
    }),
    // Generates the head again on a large cut-out. KirdarBlend skips this for a group.
    ...(newHead && {
      photoLora: lora('unet', 'f2k_4B_consist_20260314.safetensors', 0.35),
      headLora: lora('unet', 'bfs_head_v1_flux-klein_4b.safetensors', 1),
      close: { class_type: 'KirdarClose', inputs: { face_model: ['faces', 0], photo: ['load', 0], size: 1024 } },
      closeLatent: { class_type: 'VAEEncode', inputs: { pixels: ['close', 0], vae: ['vae', 0] } },
      head: { class_type: 'KirdarHead', inputs: { face_model: ['faces', 0], photo: ['load', 0], picture: ['place', 0], size: HEAD } },
      headLatent: { class_type: 'VAEEncode', inputs: { pixels: ['head', 0], vae: ['vae', 0] } },
      headPos: { class_type: 'CLIPTextEncode', inputs: { clip: ['clip', 0], text: buildHeadPrompt(mood, face) } },
      headNeg: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['headPos', 0] } },
      headPos1: see('headPos', 'headLatent'),
      headNeg1: see('headNeg', 'headLatent'),
      headPos2: see('headPos1', 'closeLatent'),
      headNeg2: see('headNeg1', 'closeLatent'),
      headGuide: { class_type: 'CFGGuider', inputs: { model: ['headLora', 0], positive: ['headPos2', 0], negative: ['headNeg2', 0], cfg: 1 } },
      // Always the same noise: some others put small marks on the chin and neck. The drawing itself still varies.
      headNoise: { class_type: 'RandomNoise', inputs: { noise_seed: 4 } },
      headSigmas: { class_type: 'Flux2Scheduler', inputs: { steps: 4, width: HEAD, height: HEAD } },
      headEmpty: { class_type: 'EmptyFlux2LatentImage', inputs: { width: HEAD, height: HEAD, batch_size: 1 } },
      headSample: { class_type: 'SamplerCustomAdvanced', inputs: { noise: ['headNoise', 0], guider: ['headGuide', 0], sampler: ['sampler', 0], sigmas: ['headSigmas', 0], latent_image: ['headEmpty', 0] } },
      headDecode: { class_type: 'VAEDecode', inputs: { samples: ['headSample', 0], vae: ['vae', 0] } },
      blend: { class_type: 'KirdarBlend', inputs: { face_model: ['faces', 0], picture: ['place', 0], spot: ['head', 1], head: ['headDecode', 0] } },
    }),
    // The older way: gives a close-up of the real face the expression that suits the scene.
    ...(oldWay && {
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
    save: { class_type: 'PreviewImage', inputs: { images: [newHead ? 'blend' : real ? 'place' : 'decode', 0] } },
  };
}
