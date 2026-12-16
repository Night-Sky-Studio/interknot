import type { MaterialData, MaterialOverrides, Vec4 } from "./types"

/** `UnityEngine.Rendering.BlendMode` values used below */
const BlendMode = { SrcAlpha: 5, OneMinusSrcAlpha: 10 }

/** 
 * Unity's default UI material
 * 
 * For Images without a material: `texture * vertex color`, alpha blending
 **/
export const DEFAULT_UI_MATERIAL: MaterialData = {
    name: "UI/Default",
    keywords: [],
    floats: { _SrcFactor: BlendMode.SrcAlpha, _DstFactor: BlendMode.OneMinusSrcAlpha },
    colors: {},
    vectors: {},
    textures: {},
}

// Values of properties that a material does not have (only the default UI material, in practice)
// Properties that are not listed are 0 (floats), (1, 1, 0, 0) for "_ST" vectors, and (0, 0, 0, 0) for other vectors
const FLOAT_DEFAULTS: Record<string, number> = {
    _UV_ScaleByCenter: 1,
    _MainTexColorChannelMapping: 4,
    _MainTexAlphaChannelMapping: 3,
    _AnimationSheets_Columns: 1,
    _AnimationSheets_Rows: 1,
    _GlitchRand: 0.5,
    _GlitchMaskOffset: -0.5,
    _GlitchMaskIntensity: 1,
    _GlitchTex1Range: 0.3,
    _GlitchTex2Range: 0.3,
    _PatternTexColorChannelMapping: 4,
    _PatternTexAlphaChannelMapping: 3,
    _PatternTexMultRGB: 1,
    _PatternTexMultAlpha: 1,
    _MaskChannelMapping: 3,
    _MaskTex_UVScale: 1,
    _ShaderFuncBlurSize: 5,
    _ChromaticSplitAngle: 45,
    _SaturationAmount: 1,
    _ContrastAmount: 1,
    _AlphaFade: 1,
    _SrcFactor: 1,
    _DstFactor: BlendMode.OneMinusSrcAlpha,
}

const VECTOR_DEFAULTS: Record<string, Vec4> = {
    _MainColor: [1, 1, 1, 1],
    _PatternColor: [1, 1, 1, 1],
    _TintColorA: [0, 0, 0, 1],
    _TintColorB: [1, 1, 1, 1],
    _ChromaticSplitPositiveWeights: [1, 0, 1, 1],
    _ChromaticSplitNegativeWeights: [1, 1, 0, 1],
    _DissolveChannelMask: [1, 1, 1, 1],
    _UV_Ratios: [1, 1, 0, 0],
}

export function floatProperty(name: string, material: MaterialData, overrides: MaterialOverrides | null): number {
    return overrides?.floats[name] ?? material.floats[name] ?? FLOAT_DEFAULTS[name] ?? 0
}

/** A color or vector property (the shader declares both as vec4) */
export function vectorProperty(name: string, material: MaterialData, overrides: MaterialOverrides | null): Vec4 {
    return overrides?.colors[name] ?? overrides?.vectors[name]
        ?? material.colors[name] ?? material.vectors[name]
        ?? VECTOR_DEFAULTS[name] ?? (name.endsWith("_ST") ? [1, 1, 0, 0] : [0, 0, 0, 0])
}
