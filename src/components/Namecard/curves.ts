import type { CurveKey } from "./types"

/** The value of a Unity AnimationCurve at `time` */
export function evaluateCurve(keys: CurveKey[], time: number): number {
    const first = keys[0]
    const last = keys[keys.length - 1]
    if (time <= first[0]) return first[1]
    if (time >= last[0]) return last[1]

    let before = 0
    let after = keys.length - 1
    while (after - before > 1) {
        const middle = (before + after) >> 1
        if (keys[middle][0] <= time) before = middle
        else after = middle
    }
    return evaluateSegment(keys[before], keys[after], time)
}

function evaluateSegment(start: CurveKey, end: CurveKey, time: number): number {
    const [startTime, startValue, , outSlope] = start
    const [endTime, endValue, inSlope] = end
    const duration = endTime - startTime
    if (duration <= 0) return endValue
    if (outSlope === null || inSlope === null) return startValue

    const s = (time - startTime) / duration
    const outWeight = weightOf(start, "out")
    const inWeight = weightOf(end, "in")
    if (outWeight === undefined && inWeight === undefined) {
        return hermite(s, startValue, outSlope * duration, endValue, inSlope * duration)
    }
    // Weighted keys: a cubic Bezier in (time, value) with handles at the start and end
    const startHandle = clamp01(outWeight ?? 1 / 3)
    const endHandle = clamp01(inWeight ?? 1 / 3)
    const u = solveBezierTime(s, startHandle, 1 - endHandle)
    return bezier(
        u, 
        startValue, 
        startValue + outSlope * startHandle * duration, 
        endValue - inSlope * endHandle * duration, 
        endValue
    )
}

function weightOf(key: CurveKey, side: "in" | "out"): number | undefined {
    if (key.length !== 7) return undefined
    const [, , , , inWeight, outWeight, weightedMode] = key
    if (side === "in") return weightedMode & 1 ? inWeight : undefined
    return weightedMode & 2 ? outWeight : undefined
}

function hermite(s: number, startValue: number, startTangent: number, endValue: number, endTangent: number): number {
    const s2 = s * s
    const s3 = s2 * s
    return (2 * s3 - 3 * s2 + 1) * startValue + (s3 - 2 * s2 + s) * startTangent
        + (-2 * s3 + 3 * s2) * endValue + (s3 - s2) * endTangent
}

function bezier(u: number, p0: number, p1: number, p2: number, p3: number): number {
    const v = 1 - u
    return v * v * v * p0 + 3 * u * v * v * p1 + 3 * u * u * v * p2 + u * u * u * p3
}

/** Finds `u` in (0, 1) where the Bezier time coordinate (0, h1, h2, 1) equals `s` (bisection, the time is monotonic) */
function solveBezierTime(s: number, h1: number, h2: number): number {
    let low = 0
    let high = 1
    for (let i = 0; i < 40; i++) {
        const u = (low + high) / 2
        if (bezier(u, 0, h1, h2, 1) < s) low = u
        else high = u
    }
    return (low + high) / 2
}

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1)
