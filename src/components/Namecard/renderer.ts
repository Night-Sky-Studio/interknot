/** 
 * WebGL2 namecard renderer implementation
 * 
 * Draws the scene's draw commands with the game shader (`shaders/ui.frag`)
 *
 * The game renders in linear color space: sRGB textures are decoded when
 * they are sampled, blending happens in an sRGB framebuffer (stored in sRGB, blended in linear), and
 * the last pass (`shaders/present.frag`) copies the result to the canvas
 * 
 **/

import uiVertexSource from "./shaders/ui.vert?raw"
import uiFragmentSource from "./shaders/ui.frag?raw"
import presentVertexSource from "./shaders/present.vert?raw"
import presentFragmentSource from "./shaders/present.frag?raw"
import { DEFAULT_UI_MATERIAL, floatProperty, vectorProperty } from "./materials"
import { FLOATS_PER_VERTEX, type DrawCommand } from "./scene"
import type { MaterialData, NamecardData, TextureInfo, ViewBox } from "./types"

/** Material keywords that `shaders/ui.frag` implements, others are ignored */
const SUPPORTED_KEYWORDS = new Set([
    "_ANIMATIONSHEETS_ON", "_GLITCH_ON", "_PHASE_SHIFT_ON", "_USEDISTORTIONTEXTURE_ON", "_PATTERNTEX_ON",
    "_PATTERN_BLEND_ADD", "_MASKTEX_ON", "_SHADER_FUNC_BLUR_ON", "_CHROMATIC_SPLIT_ON", "_DISSOLVETEX_ON", "_SOFT_EDGE_ON",
])

/** Texture properties that read as white when the material has no texture, others are interpreted as black */
const WHITE_BY_DEFAULT = new Set(["_MainTex", "_MaskTex", "_DissolveTex"])

const ATTRIBUTES = { aPosition: 0, aUV: 1, aColor: 2 }

export interface FrameParameters {
    /** The part of the card that fills the canvas */
    view: ViewBox
    /** Animation time in seconds */
    time: number
    /** Render pixels per game screen pixel */
    screenPixelScale: number
}

type MaterialProperty = { name: string, location: WebGLUniformLocation }

/** A compiled variant of the UI shader (one per keyword set) and its uniforms */
interface UiProgram {
    program: WebGLProgram
    /** Material properties that the variant reads */
    floats: MaterialProperty[]
    vectors: MaterialProperty[]
    textures: { name: string, unit: number }[]
    viewCenter: WebGLUniformLocation | null
    viewHalfSize: WebGLUniformLocation | null
    time: WebGLUniformLocation | null
    screenPixelScale: WebGLUniformLocation | null
    mainTexelSize: WebGLUniformLocation | null
}

interface Texture {
    handle: WebGLTexture
    width: number
    height: number
}

interface SceneData {
    framebuffer: WebGLFramebuffer
    texture: WebGLTexture
    width: number
    height: number
}

export class Renderer {
    private readonly gl: WebGL2RenderingContext
    private readonly card: NamecardData
    private readonly textures: Texture[]
    private readonly white: WebGLTexture
    private readonly black: WebGLTexture
    private readonly programs = new Map<string, UiProgram>()
    private readonly presentProgram: WebGLProgram
    private readonly vertexBuffer: WebGLBuffer
    private readonly vertexArray: WebGLVertexArrayObject
    private readonly emptyVertexArray: WebGLVertexArrayObject
    private readonly blendFactors: number[]
    private scene: SceneData | null = null

    /** 
     * Compiles the shader variants of the card and uploads the textures 
     * @throws when WebGL errors 
     */
    constructor(gl: WebGL2RenderingContext, card: NamecardData, images: HTMLImageElement[]) {
        this.gl = gl
        this.card = card
        this.textures = images.map((image, index) => uploadTexture(gl, image, card.textures[index]))
        this.white = solidTexture(gl, [255, 255, 255, 255])
        this.black = solidTexture(gl, [0, 0, 0, 255])

        for (const material of [DEFAULT_UI_MATERIAL, ...card.materials]) 
            this.programFor(material)

        this.presentProgram = compileProgram(gl, presentVertexSource, presentFragmentSource)

        this.vertexBuffer = gl.createBuffer()
        this.vertexArray = gl.createVertexArray()
        gl.bindVertexArray(this.vertexArray)
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer)

        const stride = FLOATS_PER_VERTEX * 4
        gl.enableVertexAttribArray(ATTRIBUTES.aPosition)
        gl.vertexAttribPointer(ATTRIBUTES.aPosition, 2, gl.FLOAT, false, stride, 0)
        gl.enableVertexAttribArray(ATTRIBUTES.aUV)
        gl.vertexAttribPointer(ATTRIBUTES.aUV, 2, gl.FLOAT, false, stride, 8)
        gl.enableVertexAttribArray(ATTRIBUTES.aColor)
        gl.vertexAttribPointer(ATTRIBUTES.aColor, 4, gl.FLOAT, false, stride, 16)
        this.emptyVertexArray = gl.createVertexArray()

        // UnityEngine.Rendering.BlendMode, by value
        this.blendFactors = [gl.ZERO, gl.ONE, gl.DST_COLOR, gl.SRC_COLOR, gl.ONE_MINUS_DST_COLOR, gl.SRC_ALPHA,
            gl.ONE_MINUS_SRC_COLOR, gl.DST_ALPHA, gl.ONE_MINUS_DST_ALPHA, gl.SRC_ALPHA_SATURATE, gl.ONE_MINUS_SRC_ALPHA]
    }

    /** Pixel size of each texture */
    get textureSizes(): [number, number][] {
        return this.textures.map((texture) => [texture.width, texture.height])
    }

    /** Draws a frame to the full canvas */
    render(commands: DrawCommand[], frame: FrameParameters) {
        const gl = this.gl
        const width = gl.drawingBufferWidth
        const height = gl.drawingBufferHeight
        const scene = this.sceneTarget(width, height)

        gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer)
        gl.viewport(0, 0, width, height)

        // Opaque black, as behind the card in game. During scene cross-fades the scene is partly
        // transparent, and a transparent canvas would show the static card image through it.
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.enable(gl.BLEND)
        gl.bindVertexArray(this.vertexArray)

        for (const command of commands) 
            this.draw(command, frame)

        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.disable(gl.BLEND)
        gl.useProgram(this.presentProgram)
        gl.bindVertexArray(this.emptyVertexArray)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, scene.texture)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    private draw(command: DrawCommand, frame: FrameParameters) {
        const gl = this.gl
        const material = command.material === null ? DEFAULT_UI_MATERIAL : this.card.materials[command.material]
        const overrides = command.materialOverrides
        const program = this.programFor(material)
        gl.useProgram(program.program)

        const [viewX, viewY, viewWidth, viewHeight] = frame.view
        gl.uniform2f(program.viewCenter, viewX + viewWidth / 2, viewY + viewHeight / 2)
        gl.uniform2f(program.viewHalfSize, viewWidth / 2, viewHeight / 2)
        gl.uniform1f(program.time, frame.time)
        gl.uniform1f(program.screenPixelScale, frame.screenPixelScale)

        for (const { name, location } of program.floats) 
            gl.uniform1f(location, floatProperty(name, material, overrides))

        for (const { name, location } of program.vectors) 
            gl.uniform4fv(location, vectorProperty(name, material, overrides))

        const mainTexture = command.texture === null ? null : this.textures[command.texture]
        gl.uniform4f(program.mainTexelSize, ...texelSize(mainTexture))

        for (const { name, unit } of program.textures) {
            const index = name === "_MainTex" ? command.texture : material.textures[name]
            const texture = index == null 
                ? (WHITE_BY_DEFAULT.has(name) 
                    ? this.white 
                    : this.black) 
                : this.textures[index].handle
            gl.activeTexture(gl.TEXTURE0 + unit)
            gl.bindTexture(gl.TEXTURE_2D, texture)
        }

        // Color: _SrcFactor / _DstFactor. Alpha: One / _DstFactor.
        const destination = this.blendFactors[floatProperty("_DstFactor", material, overrides)]
        gl.blendFuncSeparate(this.blendFactors[floatProperty("_SrcFactor", material, overrides)], destination, gl.ONE, destination)

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer)
        gl.bufferData(gl.ARRAY_BUFFER, command.vertices, gl.STREAM_DRAW)
        gl.drawArrays(gl.TRIANGLES, 0, command.vertices.length / FLOATS_PER_VERTEX)
    }

    private programFor(material: MaterialData): UiProgram {
        const keywords = material.keywords.filter((keyword) => SUPPORTED_KEYWORDS.has(keyword)).sort()
        const key = keywords.join(" ")

        let program = this.programs.get(key)
        if (!program) {
            program = this.compileUiProgram(keywords)
            this.programs.set(key, program)
        }

        return program
    }

    private compileUiProgram(keywords: string[]): UiProgram {
        const gl = this.gl
        const defines = keywords.map((keyword) => `#define ${keyword}`).join("\n")
        const withDefines = (source: string) => source.replace("#version 300 es", `#version 300 es\n${defines}`)
        const program = compileProgram(gl, withDefines(uiVertexSource), withDefines(uiFragmentSource), ATTRIBUTES)

        const result: UiProgram = {
            program, floats: [], vectors: [], textures: [],
            viewCenter: gl.getUniformLocation(program, "uViewCenter"),
            viewHalfSize: gl.getUniformLocation(program, "uViewHalfSize"),
            time: gl.getUniformLocation(program, "uTime"),
            screenPixelScale: gl.getUniformLocation(program, "uScreenPixelScale"),
            mainTexelSize: gl.getUniformLocation(program, "_MainTex_TexelSize"),
        }

        // Every active uniform whose name starts with "_" is a material property (except the texel size).
        gl.useProgram(program)
        const count: number = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)

        for (let i = 0; i < count; i++) {
            const { name, type } = gl.getActiveUniform(program, i)!

            if (!name.startsWith("_") || name === "_MainTex_TexelSize") 
                continue

            const location = gl.getUniformLocation(program, name)!

            if (type === gl.FLOAT) {
                result.floats.push({ name, location })
            } else if (type === gl.FLOAT_VEC4) {
                result.vectors.push({ name, location })
            } else if (type === gl.SAMPLER_2D) {
                const unit = result.textures.length

                gl.uniform1i(location, unit)
                result.textures.push({ name, unit })
            } else {
                throw new Error(`Uniform ${name}: material properties must be float, vec4 or sampler2D`)
            }
        }

        return result
    }

    /** The framebuffer that the scene is drawn into, resized to the canvas */
    private sceneTarget(width: number, height: number) {
        const gl = this.gl

        if (this.scene && this.scene.width === width && this.scene.height === height) 
            return this.scene

        if (this.scene) {
            gl.deleteFramebuffer(this.scene.framebuffer)
            gl.deleteTexture(this.scene.texture)
        }

        const texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, width, height)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)

        const framebuffer = gl.createFramebuffer()
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        this.scene = { framebuffer, texture, width, height }

        return this.scene
    }
}

function compileProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string, attributes: Record<string, number> = {}): WebGLProgram {
    // Without a context, compilation fails and the info log is null.
    if (gl.isContextLost()) throw new Error("The WebGL context is lost")
    
    const compile = (type: number, source: string) => {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) 
            throw new Error(`Shader compilation failed: ${gl.getShaderInfoLog(shader)}`)
        
        return shader
    }

    const program = gl.createProgram()
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource))

    for (const [name, location] of Object.entries(attributes)) 
        gl.bindAttribLocation(program, location, name)

    gl.linkProgram(program)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) 
        throw new Error(`Shader linking failed: ${gl.getProgramInfoLog(program)}`)

    return program
}

/** Uploads a texture with the sampler settings that the game uses for it. */
function uploadTexture(gl: WebGL2RenderingContext, image: HTMLImageElement, info: TextureInfo): Texture {
    const handle = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, handle)

    // The shader expects straight alpha, and Unity's UV origin is the bottom-left corner.
    // (These settings apply to HTMLImageElement, but not to ImageBitmap.)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)

    const format = info.colorSpace === "srgb" ? gl.SRGB8_ALPHA8 : gl.RGBA8
    gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, image)

    const wrap = { 
        repeat: gl.REPEAT, 
        clamp: gl.CLAMP_TO_EDGE, 
        mirror: gl.MIRRORED_REPEAT 
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap[info.wrapU])
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap[info.wrapV])

    const point = info.filter === "point"
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, point ? gl.NEAREST : gl.LINEAR)

    if (info.mipmaps) {
        gl.generateMipmap(gl.TEXTURE_2D)
        const minFilter = { 
            point: gl.NEAREST_MIPMAP_NEAREST, 
            bilinear: gl.LINEAR_MIPMAP_NEAREST, 
            trilinear: gl.LINEAR_MIPMAP_LINEAR 
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter[info.filter])
    } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, point ? gl.NEAREST : gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0)
    }

    return { handle, width: image.naturalWidth, height: image.naturalHeight }
}

function solidTexture(gl: WebGL2RenderingContext, rgba: number[]): WebGLTexture {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)

    return texture
}

/** Unity's _TexelSize: (1 / width, 1 / height, width, height) */
function texelSize(texture: Texture | null): [number, number, number, number] {
    const width = texture?.width ?? 1
    const height = texture?.height ?? 1
    return [1 / width, 1 / height, width, height]
}
