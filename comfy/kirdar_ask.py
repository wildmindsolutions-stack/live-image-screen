"""Lets Qwen2.5-VL, which the picture model already loads to read prompts, also answer a short question.

Kirdar uses it to check typed ideas and finished pictures. scripts/start.mjs copies this file to ComfyUI/custom_nodes.
ComfyUI 0.50 leaves out two settings that this model needs for writing text, so they are added here.
"""
import comfy.text_encoders.llama as llama

_Config = llama.Qwen25_7BVLI_Config
if not hasattr(_Config, "stop_tokens"):
    _init = _Config.__init__

    def _with_text(self, *args, **kwargs):
        _init(self, *args, **kwargs)
        self.lm_head = True
        self.stop_tokens = [151643, 151645]

    _Config.__init__ = _with_text


class KirdarAsk:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {"clip": ("CLIP",), "system": ("STRING", {"multiline": True}), "question": ("STRING", {"multiline": True})},
            "optional": {"image": ("IMAGE",), "length": ("INT", {"default": 8, "min": 1, "max": 200})},
        }

    RETURN_TYPES = ()
    FUNCTION = "ask"
    OUTPUT_NODE = True
    CATEGORY = "kirdar"

    def ask(self, clip, system, question, image=None, length=8):
        # Typed text must not be able to end its turn and speak for the model.
        clean = lambda s: s.replace("<|", "< |")
        picture = "" if image is None else "<|vision_start|><|image_pad|><|vision_end|>"
        text = f"<|im_start|>system\n{clean(system)}<|im_end|>\n<|im_start|>user\n{picture}{clean(question)}<|im_end|>\n<|im_start|>assistant\n"
        tokens = clip.tokenize(text, images=[] if image is None else [image[:1, :, :, :3]])
        ids = clip.generate(tokens, do_sample=False, max_length=length)
        return {"ui": {"text": [clip.decode(ids)]}}


NODE_CLASS_MAPPINGS = {"KirdarAsk": KirdarAsk}
