/**
 * Namecard bundle manifest
 * 
 * The scene is a Unity UGUI prefab: a tree of RectTransforms with Images, animated by one AnimationClip
 */ 

/** The newest card.json format that this player reads */
export const SUPPORTED_FORMAT = 1

export type Vec2 = [x: number, y: number]
export type Vec4 = [x: number, y: number, z: number, w: number]
export type Color = [r: number, g: number, b: number, a: number]

/** 
 * A rectangle in card units
 * 
 * The origin is at the card center, and y points up
 */
export type ViewBox = [x: number, y: number, width: number, height: number]

export interface NamecardData {
    format: number
    id: number
    /** UTC time of the last content change */
    revision: string
    /** Hash of the card data and the textures */
    contentHash: string
    /** Size of the root rectangle, in card units */
    width: number
    height: number
    /** Length of the animation, in seconds */
    duration: number
    loop: boolean
    /** The part of the card that the static card image shows */
    staticView: ViewBox
    /** File name (without extension) of the static card image */
    staticImage: string | null
    /**
     * Game screen pixels per card unit, at which the card was measured in game 
     * 
     * Effects with distances in screen pixels (like "chromatic split") scale with it
     */
    gamePixelsPerUnit: number | null
    textures: TextureInfo[]
    materials: MaterialData[]
    /** The scene tree */
    nodes: SceneNode[]
    curves: AnimationCurve[]
}

export interface TextureInfo {
    /** File in the bundle's `textures/` folder */
    file: string
    /** "linear" for data textures (noise, distortion), which must not be decoded from sRGB */
    colorSpace: "srgb" | "linear"
    wrapU: TextureWrap
    wrapV: TextureWrap
    filter: "point" | "bilinear" | "trilinear"
    /** The game texture has mipmaps, the blur reads only level 0 of a texture without mipmaps */
    mipmaps: boolean
}

export type TextureWrap = "repeat" | "clamp" | "mirror"

/**
 * A material of the game shader `miHoYo/UI/OB1.0/Image` 
 * 
 * Property names are the shader's own (`shaders/ui.frag` declares them as uniforms)
 */
export interface MaterialData {
    name: string
    /** Shader features, for example "_GLITCH_ON" */
    keywords: string[]
    floats: Record<string, number>
    /** Color properties, in linear space */
    colors: Record<string, Color>
    /** 
     * Vector properties
     * 
     * Includes the texture tiling and offsets as `<texture>_ST = [scaleX, scaleY, offsetX, offsetY]`
     */
    vectors: Record<string, Vec4>
    /** Texture index per texture property (except _MainTex, which comes from the Image) */
    textures: Record<string, number | null>
}

/** A GameObject with a `RectTransform` and same layout rules as UGUI */
export interface SceneNode {
    name: string
    /** Index of the parent node, `-1` is the root */
    parent: number
    active: boolean
    /** Anchors, as fractions of the parent rectangle */
    anchorMin: Vec2
    anchorMax: Vec2
    /** Pivot, as a fraction of the node's own rectangle */
    pivot: Vec2
    /** Pivot position relative to the anchors */
    anchoredPosition: Vec2
    /** Size relative to the anchor rectangle */
    sizeDelta: Vec2
    scale: Vec2
    /** Quaternion-based, UI nodes rotate only around z */
    rotation: Vec4
    canvasGroup: CanvasGroup | null
    graphic: Graphic | null
    /** `UIRamp` (a miHoYo component): a vertical vertex-color gradient over the node's rectangle */
    gradient: { bottom: Color, top: Color } | null
    /**
     * Material properties that this node's curves animate (`ShaderAniHelp`, a miHoYo component),
     * with their values before the animation, applied to this node's material only
     */
    materialOverrides: MaterialOverrides | null
}

export interface CanvasGroup {
    /** Multiplies the alpha of this node and its children */
    alpha: number
    ignoreParentGroups: boolean
}

/** An `Image` (sprite) or `RawImage` (texture) */
export interface Graphic {
    texture: number | null
    /** Material index, `null` is for Unity's default UI material. */
    material: number | null
    /** sRGB, straight alpha */
    color: Color
    preserveAspect: boolean
    /** The part of the texture to show: `[x, y, width, height]` as fractions (`RawImage`) */
    uvRect: ViewBox
    /** 9-slice scaling
     * @param order `[left, bottom, right, top]` in texture pixels
     */
    sliced: { border: Vec4, pixelsPerUnitMultiplier: number } | null
}

export interface MaterialOverrides {
    floats: Record<string, number>
    /** Not converted to linear: ShaderAniHelp sends its colors to the shader as they are */
    colors: Record<string, Color>
    vectors: Record<string, Vec4>
}

/**
 * A key of a Unity AnimationCurve
 * 
 * A `null` slope is a stepped key (Unity: an infinite slope), which
 * holds the value until the next key.
 * 
 * @param weightedMode `1` in, `2` out, `3` both (the weights then apply)
 */
export type CurveKey =
    | [time: number, value: number, inSlope: number | null, outSlope: number | null]
    | [time: number, value: number, inSlope: number | null, outSlope: number | null, inWeight: number, outWeight: number, weightedMode: number]

/** An animated property of one node */
export type AnimationCurve = { node: number, keys: CurveKey[] } & (
    /** 
     * * `active`: on above 0.5
     * * `alpha`: `CanvasGroup` alpha
     * * `sprite`: texture index of the Image. 
     */
    | { property: "active" | "alpha" | "sprite" }
    /** One component (0 = x or r, 1 = y or g, ...) of a vector property, color: the Image color */
    | { property: VectorProperty, component: number }
    | { property: "materialFloat", name: string }
    | { property: "materialColor" | "materialVector", name: string, component: number }
)

export type VectorProperty = "anchoredPosition" | "sizeDelta" | "scale" | "rotation" | "color" | "gradientBottom" | "gradientTop"
