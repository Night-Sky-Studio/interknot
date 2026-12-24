/**
 * The CPU side of a frame: animation, UGUI layout, and the vertices of every visible Image
 */ 

import { evaluateCurve } from "./curves"
import type { AnimationCurve, Color, Graphic, MaterialOverrides, NamecardData, SceneNode, Vec2, Vec4, ViewBox } from "./types"

/** One Image to draw */
export interface DrawCommand {
    /** Triangles, per vertex: x, y (card units), u, v, r, g, b, a (linear color) */
    vertices: Float32Array
    texture: number | null
    /** Material index, `null`: Unity's default UI material */
    material: number | null
    materialOverrides: MaterialOverrides | null
}

export const FLOATS_PER_VERTEX = 8

/** A node's values at one time of the animation */
interface NodePose {
    active: boolean
    anchoredPosition: Vec2
    sizeDelta: Vec2
    scale: Vec2
    rotation: Vec4
    /** CanvasGroup alpha */
    alpha: number
    /** Image color */
    color: Color
    /** Image texture (curves can swap the sprite) */
    texture: number | null
    gradientBottom: Color
    gradientTop: Color
    materialOverrides: MaterialOverrides | null
}

/** 2D affine transform `[a, b, c, d, tx, ty]`: `x' = a * x + c * y + tx`, `y' = b * x + d * y + ty` */
type Transform = [a: number, b: number, c: number, d: number, tx: number, ty: number]

interface Quad {
    left: number, bottom: number, right: number, top: number
    u0: number, v0: number, u1: number, v1: number
}

const IDENTITY: Transform = [1, 0, 0, 1, 0, 0]
const WHITE: Color = [1, 1, 1, 1]

export class Scene {
    private readonly card: NamecardData
    private readonly textureSizes: Vec2[]
    private readonly children: number[][]
    private readonly curvesByNode: AnimationCurve[][]

    /** @param textureSizes pixel size of each texture (for preserveAspect and 9-slicing) */
    constructor(card: NamecardData, textureSizes: Vec2[]) {
        this.card = card
        this.textureSizes = textureSizes
        this.children = card.nodes.map(() => [])
        card.nodes.forEach((node, index) => {
            if (node.parent >= 0) 
                this.children[node.parent].push(index)
        })
        this.curvesByNode = card.nodes.map(() => [])

        for (const curve of card.curves) 
            this.curvesByNode[curve.node].push(curve)
    }

    /** The draw commands of the frame at `time` (seconds), in drawing order */
    drawCommands(time: number): DrawCommand[] {
        const { width, height } = this.card
        const commands: DrawCommand[] = []

        this.visit(0, time, IDENTITY, [-width / 2, -height / 2, width, height], 1, commands)

        return commands
    }

    private visit(index: number, time: number, parentTransform: Transform, parentRect: ViewBox, parentAlpha: number, commands: DrawCommand[]) {
        const node = this.card.nodes[index]
        const pose = this.poseAt(index, time)
        if (!pose.active) return

        const { transform, rect } = layout(node, pose, parentTransform, parentRect)
        let alpha = parentAlpha
        if (node.canvasGroup) 
            alpha = (node.canvasGroup.ignoreParentGroups ? 1 : parentAlpha) * pose.alpha

        if (node.graphic) {
            const command = this.drawGraphic(node.graphic, pose, transform, rect, alpha)
            if (command)
                commands.push(command)
        }
        for (const child of this.children[index]) {
            this.visit(child, time, transform, rect, alpha, commands)
        }
    }

    private poseAt(index: number, time: number): NodePose {
        const node = this.card.nodes[index]
        const pose: NodePose = {
            active: node.active,
            anchoredPosition: copy(node.anchoredPosition),
            sizeDelta: copy(node.sizeDelta),
            scale: copy(node.scale),
            rotation: copy(node.rotation),
            alpha: node.canvasGroup?.alpha ?? 1,
            color: copy(node.graphic?.color ?? WHITE),
            texture: node.graphic?.texture ?? null,
            gradientBottom: copy(node.gradient?.bottom ?? WHITE),
            gradientTop: copy(node.gradient?.top ?? WHITE),
            materialOverrides: node.materialOverrides && copyOverrides(node.materialOverrides),
        }

        for (const curve of this.curvesByNode[index]) {
            applyCurve(pose, curve, evaluateCurve(curve.keys, time))
        }

        return pose
    }

    private drawGraphic(graphic: Graphic, pose: NodePose, transform: Transform, rect: ViewBox, groupAlpha: number): DrawCommand | null {
        const alpha = pose.color[3] * groupAlpha
        if (alpha <= 0.001) return null

        const textureSize = pose.texture === null ? null : this.textureSizes[pose.texture]
        const area = graphic.preserveAspect && textureSize ? fitInside(rect, textureSize) : rect
        const quads = graphic.sliced && textureSize
            ? slicedQuads(area, graphic.sliced.border, graphic.sliced.pixelsPerUnitMultiplier, textureSize)
            : [simpleQuad(area, graphic.uvRect)]

        // Unity converts UI vertex colors to linear (the project uses linear color space)
        const color: Color = [srgbToLinear(pose.color[0]), srgbToLinear(pose.color[1]), srgbToLinear(pose.color[2]), alpha]
        const bottom = multiplyColors(color, linearColor(pose.gradientBottom))
        const top = multiplyColors(color, linearColor(pose.gradientTop))
        const colorAt = (y: number) => mixColors(bottom, top, area[3] ? clamp01((y - area[1]) / area[3]) : 0)

        return {
            vertices: quadVertices(quads, transform, colorAt),
            texture: pose.texture,
            material: graphic.material,
            materialOverrides: pose.materialOverrides,
        }
    }
}

function applyCurve(pose: NodePose, curve: AnimationCurve, value: number) {
    switch (curve.property) {
        case "active": 
            pose.active = value > 0.5
            break
        case "alpha": 
            pose.alpha = value
            break
        case "sprite": 
            pose.texture = value
            break
        case "materialFloat": 
            pose.materialOverrides!.floats[curve.name] = value
            break
        case "materialColor": 
            pose.materialOverrides!.colors[curve.name][curve.component] = value
            break
        case "materialVector": 
            pose.materialOverrides!.vectors[curve.name][curve.component] = value
            break
        default: 
            pose[curve.property][curve.component] = value
            break
    }
}

/**
 * UGUI RectTransform layout 
 * 
 * The anchors select a part of the parent rectangle, sizeDelta adds to
 * its size, and anchoredPosition moves the pivot
 * 
 * @returns the node's transform (with origin at its pivot and its rectangle in that space)
 */
function layout(node: SceneNode, pose: NodePose, parentTransform: Transform, parentRect: ViewBox) {
    const [parentX, parentY, parentWidth, parentHeight] = parentRect
    const anchorLeft = parentX + parentWidth * node.anchorMin[0]
    const anchorRight = parentX + parentWidth * node.anchorMax[0]
    const anchorBottom = parentY + parentHeight * node.anchorMin[1]
    const anchorTop = parentY + parentHeight * node.anchorMax[1]

    const width = anchorRight - anchorLeft + pose.sizeDelta[0]
    const height = anchorTop - anchorBottom + pose.sizeDelta[1]
    const pivotX = anchorLeft + (anchorRight - anchorLeft) * node.pivot[0] + pose.anchoredPosition[0]
    const pivotY = anchorBottom + (anchorTop - anchorBottom) * node.pivot[1] + pose.anchoredPosition[1]

    const angle = zAngle(pose.rotation)
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const [scaleX, scaleY] = pose.scale
    const local: Transform = [cos * scaleX, sin * scaleX, -sin * scaleY, cos * scaleY, pivotX, pivotY]

    const rect: ViewBox = [-node.pivot[0] * width, -node.pivot[1] * height, width, height]
    return { transform: multiply(parentTransform, local), rect }
}

/** The rotation angle around z (radians) of a quaternion */
function zAngle([x, y, z, w]: Vec4): number {
    const length = Math.hypot(x, y, z, w) || 1
    return 2 * Math.atan2(z / length, w / length)
}

/** 
 * The largest rectangle with the texture's aspect ratio, centered in `rect` 
 * 
 * @see Image.preserveAspect 
 */
function fitInside([x, y, width, height]: ViewBox, [textureWidth, textureHeight]: Vec2): ViewBox {
    const scale = Math.min(width / textureWidth, height / textureHeight)
    const fittedWidth = textureWidth * scale
    const fittedHeight = textureHeight * scale
    return [x + (width - fittedWidth) / 2, y + (height - fittedHeight) / 2, fittedWidth, fittedHeight]
}

function simpleQuad([x, y, width, height]: ViewBox, [u, v, uvWidth, uvHeight]: ViewBox): Quad {
    return { left: x, bottom: y, right: x + width, top: y + height, u0: u, v0: v, u1: u + uvWidth, v1: v + uvHeight }
}

/** 9-slice: the corners keep their size, the edges and the center stretch */
function slicedQuads([x, y, width, height]: ViewBox, border: Vec4, pixelsPerUnitMultiplier: number, [textureWidth, textureHeight]: Vec2): Quad[] {
    const [left, bottom, right, top] = border.map((pixels) => pixels / pixelsPerUnitMultiplier)
    
    const xs = [x, x + left, x + width - right, x + width]
    const ys = [y, y + bottom, y + height - top, y + height]
    const us = [0, border[0] / textureWidth, 1 - border[2] / textureWidth, 1]
    const vs = [0, border[1] / textureHeight, 1 - border[3] / textureHeight, 1]

    const quads: Quad[] = []
    for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 3; column++) {
            quads.push({
                left: xs[column], right: xs[column + 1], bottom: ys[row], top: ys[row + 1],
                u0: us[column], u1: us[column + 1], v0: vs[row], v1: vs[row + 1],
            })
        }
    }

    return quads
}

/** 
 * Two triangles per quad
 * 
 * `colorAt` gives the vertex color for a `y` position in the quad's space
 */
function quadVertices(quads: Quad[], transform: Transform, colorAt: (y: number) => Color): Float32Array {
    const vertices = new Float32Array(quads.length * 6 * FLOATS_PER_VERTEX)
    let offset = 0

    const vertex = (x: number, y: number, u: number, v: number, color: Color) => {
        vertices.set([...transformPoint(transform, x, y), u, v, ...color], offset)
        offset += FLOATS_PER_VERTEX
    }

    for (const { left, bottom, right, top, u0, v0, u1, v1 } of quads) {
        const bottomColor = colorAt(bottom)
        const topColor = colorAt(top)
        vertex(left, bottom, u0, v0, bottomColor)
        vertex(right, bottom, u1, v0, bottomColor)
        vertex(right, top, u1, v1, topColor)
        vertex(left, bottom, u0, v0, bottomColor)
        vertex(right, top, u1, v1, topColor)
        vertex(left, top, u0, v1, topColor)
    }

    return vertices
}

function multiply(m: Transform, n: Transform): Transform {
    return [
        m[0] * n[0] + m[2] * n[1],
        m[1] * n[0] + m[3] * n[1],
        m[0] * n[2] + m[2] * n[3],
        m[1] * n[2] + m[3] * n[3],
        m[0] * n[4] + m[2] * n[5] + m[4],
        m[1] * n[4] + m[3] * n[5] + m[5],
    ]
}

function transformPoint(m: Transform, x: number, y: number): Vec2 {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
}

export function srgbToLinear(c: number): number {
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

const linearColor = ([r, g, b, a]: Color): Color => [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b), a]

const multiplyColors = (a: Color, b: Color): Color => [
    a[0] * b[0], 
    a[1] * b[1], 
    a[2] * b[2], 
    a[3] * b[3]
]

const mixColors = (a: Color, b: Color, t: number): Color => [
    a[0] + (b[0] - a[0]) * t, 
    a[1] + (b[1] - a[1]) * t, 
    a[2] + (b[2] - a[2]) * t, 
    a[3] + (b[3] - a[3]) * t,
]
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1)

const copy = <T extends number[]>(values: T): T => values.slice() as T

function copyOverrides({ floats, colors, vectors }: MaterialOverrides): MaterialOverrides {
    const copyAll = <T extends number[]>(record: Record<string, T>) =>
        Object.fromEntries(Object.entries(record).map(([name, value]) => [name, copy(value)]))
    
    return { floats: { ...floats }, colors: copyAll(colors), vectors: copyAll(vectors) }
}
