#version 300 es
// GLSL port of the game's UI shader "miHoYo/UI/OB1.0/Image" (ZZZ 3.3 and 3.4), translated from the
// disassembled D3D11 variants 
// 
// ! Only the features that animated namecards use are ported !
//
// - Uniforms that start with "_" are the material properties of the same name,
//   uniforms that start with "u" come from the player
// - Material keywords (_GLITCH_ON, etc.) are #defines, same as in Unity, the renderer adds them
// - The shader works in linear color space, sRGB textures are decoded when they are sampled
precision highp float;
precision highp int;

in vec2 vUV;
in vec4 vColor;
in vec2 vGlitch1UV, vGlitch2UV, vGlitchMaskUV;

out vec4 outColor;

uniform float uTime;               // seconds
uniform float uScreenPixelScale;   // render pixels per game screen pixel

uniform sampler2D _MainTex;
uniform vec4 _MainTex_ST, _MainTex_TexelSize, _MainTexUVSpeed;
uniform float _MainTexRotation, _MainTexFlip, _MainTexClampU, _MainTexClampV;
uniform float _MainTexColorChannelMapping, _MainTexAlphaChannelMapping;
uniform float _UV_ScaleByCenter;

uniform float _InvertAmount, _SaturationAmount, _ContrastAmount, _HueOffset;
uniform float _Tint;
uniform vec4 _TintColorA, _TintColorB;
uniform float _Premultiply, _BlendMode, _AlphaFade;

#ifdef _ANIMATIONSHEETS_ON
uniform float _AnimationSheets_Columns, _AnimationSheets_Rows, _AnimationSheets_Frame, _AnimationSheets_Speed;
uniform float _AnimationSheets_UseNormalizedTime, _AnimationSheets_NormalizedTime;
#endif

#ifdef _GLITCH_ON
uniform sampler2D _GlitchNoiseTex, _GlitchTex1, _GlitchTex2, _GlitchMaskTex;
uniform float _GlitchNoiseTexSpeed, _GlitchRand, _GlitchMaskOffset, _GlitchMaskIntensity;
uniform float _GlitchTex1Amount, _GlitchTex2Amount, _GlitchTex1Range, _GlitchTex2Range;
uniform float _GlitchIntensity, _MakeEveryThingGlitch;
#endif

#ifdef _USEDISTORTIONTEXTURE_ON
uniform sampler2D _DistortionTex;
uniform vec4 _DistortionTex_ST, _DistortionUVSpeed, _DistortionTexOffset;
uniform float _DistortionTexRotation, _DistortionTexFlip, _DistortionTexClampU, _DistortionTexClampV;
uniform float _DistortionChannel, _DistortionIntensity;
#endif

#ifdef _PATTERNTEX_ON
uniform sampler2D _PatternTex;
uniform vec4 _PatternTex_ST, _PatternTexUVSpeed, _PatternColor;
uniform float _PatternTexRotation, _PatternTexFlip, _PatternTexClampU, _PatternTexClampV;
uniform float _PatternTexColorChannelMapping, _PatternTexAlphaChannelMapping;
uniform float _PatternTexMultRGB, _PatternTexMultAlpha, _PatternDistortionIntensity;
#endif

#ifdef _PHASE_SHIFT_ON
uniform vec4 _PhaseShiftRAmount, _PhaseShiftGAmount, _PhaseShiftBAmount, _UV_Ratios;
uniform float _PhaseShiftTotalAmount, _PhaseShiftRotation;
#endif

#ifdef _MASKTEX_ON
uniform sampler2D _MaskTex;
uniform vec4 _MaskTex_ST, _MaskTexUVSpeed, _MaskTex_UVStretch;
uniform float _MaskTexRotation, _MaskTexFlip, _MaskTexClampU, _MaskTexClampV;
uniform float _MaskChannelMapping, _MaskTex_UVScale;
#endif

#ifdef _SHADER_FUNC_BLUR_ON
uniform float _ShaderFuncBlurSize, _BlurWithMipMap;
#endif

#ifdef _CHROMATIC_SPLIT_ON
uniform float _ChromaticSplitDistance, _ChromaticSplitAngle;
uniform vec4 _ChromaticSplitPositiveWeights, _ChromaticSplitNegativeWeights;
#endif

#ifdef _DISSOLVETEX_ON
uniform sampler2D _DissolveTex;
uniform vec4 _DissolveTex_ST, _DissolveUVSpeed, _DissolveChannelMask;
uniform float _DissolveTexRotation, _DissolveTexFlip, _DissolveTexClampU, _DissolveTexClampV;
uniform float _DissolveChannel, _DissolveProgress, _SoftRange;
#endif

// ---------------------------------------------------------------- helpers

// The UV transform that the game applies to every texture slot.
vec2 transformUV(vec2 uv, vec4 st, float rotation, float flip, float clampU, float clampV) {
    // Rotation blends between the UV and the UV turned by 90 degrees.
    uv = mix(uv, vec2(uv.y, 1.0 - uv.x), rotation);
    // Flip: 0 none, 1 horizontal, 2 vertical, 3 both. The game scales (st.xy) around this pivot.
    vec2 pivot = vec2(0.0, rotation);
    if (flip >= 0.5 && (flip < 1.5 || flip >= 2.5)) { uv.x = 1.0 - uv.x; pivot.x = 1.0; }
    if (flip >= 1.5) { uv.y = 1.0 - uv.y; pivot.y = 1.0 - rotation; }
    uv = (uv - pivot) * st.xy + st.zw + pivot;
    if (clampU > 0.5) uv.x = clamp(uv.x, 0.0, 0.998);
    if (clampV > 0.5) uv.y = clamp(uv.y, 0.0, 0.998);
    return uv;
}

// Channel mapping properties: 0..3 select R, G, B or A. A color mapping of 4 keeps RGB.
float channel(vec4 c, float index) {
    int i = int(min(index, 3.0));
    return i == 0 ? c.r : i == 1 ? c.g : i == 2 ? c.b : c.a;
}

vec4 mapChannels(vec4 c, float colorMapping, float alphaMapping) {
    vec4 mapped = c;
    if (colorMapping <= 3.0) mapped.rgb = vec3(channel(c, colorMapping));
    mapped.a = channel(c, alphaMapping);
    return mapped;
}

vec3 linearToSrgbSaturated(vec3 c) {
    return clamp(1.055 * pow(abs(c), vec3(1.0 / 2.4)) - 0.055, 0.0, 1.0);
}

// The game's polynomial approximation of the sRGB to linear conversion.
vec3 srgbToLinearApprox(vec3 c) {
    return c * (c * (c * 0.305306017 + 0.682171106) + 0.0125228781);
}

// ---------------------------------------------------------------- _MainTex with blur

#ifdef _SHADER_FUNC_BLUR_ON
// 3x3 tent filter (1 2 1) at 3x the blur size, read from a mip level of at least log2(3 x size).
// A texture without mips has only level 0, so the result is a sparse tent there (as in the game).
vec4 blurWithMipmaps(vec2 uv, vec2 dx, vec2 dy) {
    float size = max(_ShaderFuncBlurSize, 0.0) * 3.0;
    vec2 dxTexels = dx * _MainTex_TexelSize.zw, dyTexels = dy * _MainTex_TexelSize.zw;
    float footprint = max(max(dot(dxTexels, dxTexels), dot(dyTexels, dyTexels)), 1e-8);
    float lod = max(log2(max(size, 1.0)), 0.5 * log2(footprint));
    vec2 texelStep = size * _MainTex_TexelSize.xy;
    vec4 sum = vec4(0.0);
    for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++)
            sum += float((2 - abs(x)) * (2 - abs(y))) * textureLod(_MainTex, uv + vec2(x, y) * texelStep, lod);
    return sum / 16.0;
}

// The game's 7x7 kernel. The compiled code has the 2D weights, these are the 1D factors.
const float BLUR_WEIGHTS[7] = float[7](0.00143691, 0.199425, 0.199425, 0.199425, 0.199425, 0.199425, 0.00143691);

vec4 blur7x7(vec2 uv) {
    vec2 texelStep = _MainTex_TexelSize.xy * _ShaderFuncBlurSize;
    vec4 sum = vec4(0.0);
    for (int y = 0; y < 7; y++)
        for (int x = 0; x < 7; x++)
            sum += BLUR_WEIGHTS[x] * BLUR_WEIGHTS[y] * texture(_MainTex, uv + vec2(x - 3, y - 3) * texelStep);
    return sum;
}
#endif

// dx, dy: screen-space derivatives of the UV (the chromatic split needs them at shifted UVs).
vec4 sampleMainTex(vec2 uv, vec2 dx, vec2 dy) {
#ifdef _SHADER_FUNC_BLUR_ON
    vec4 c = _BlurWithMipMap > 0.5 ? blurWithMipmaps(uv, dx, dy) : blur7x7(uv);
#else
    vec4 c = texture(_MainTex, uv);
#endif
    return mapChannels(c, _MainTexColorChannelMapping, _MainTexAlphaChannelMapping);
}

// ---------------------------------------------------------------- effects

#ifdef _GLITCH_ON
// Horizontal UV offset. A noise texture, read at a position that jumps 12 times per second and
// is reseeded every 1/4 s, selects rows of the two stripe textures.
float glitchOffset() {
    vec2 noiseUV = vec2(floor(uTime * _GlitchNoiseTexSpeed * 12.0) / 12.0, 0.5);
    float seedTime = floor(uTime * 4.0) * 0.25;
    noiseUV += fract(sin(seedTime * (12.9898 + 78.233)) * 43758.5469) * _GlitchRand;
    vec4 noise = texture(_GlitchNoiseTex, noiseUV);
    vec4 stripe1 = texture(_GlitchTex1, vGlitch1UV + vec2(0.0, noise.x));
    vec4 stripe2 = texture(_GlitchTex2, vGlitch2UV + vec2(0.0, noise.z));
    float mask = sign(texture(_GlitchMaskTex, vGlitchMaskUV).x + _GlitchMaskOffset) * _GlitchMaskIntensity;
    float range1 = 1.0 - _GlitchTex1Range;
    float range2 = max(range1 - _GlitchTex2Range, 0.0);
    float offset1 = noise.y * stripe1.x * _GlitchTex1Amount;
    float offset2 = noise.x > range2 ? noise.x * (stripe2.x - 0.5) * _GlitchTex2Amount : 0.0;
    return (noise.x > range1 ? offset1 : offset2) * _GlitchIntensity * mask;
}
#endif

#ifdef _USEDISTORTIONTEXTURE_ON
vec2 distortionVector(vec2 uv) {
    uv = transformUV(uv, _DistortionTex_ST, _DistortionTexRotation, _DistortionTexFlip, _DistortionTexClampU, _DistortionTexClampV);
    vec4 d = texture(_DistortionTex, uv + fract(uTime * _DistortionUVSpeed.xy));
    // Channel 0..3: the same channel on both axes. Else: x from R x A, y from G.
    vec2 v = _DistortionChannel <= 3.0 ? vec2(channel(d, _DistortionChannel)) : vec2(d.x * d.w, d.y) * 2.0 - 1.0;
    v += _DistortionTexOffset.xy;
    if (_DistortionChannel < 3.5) v = (v - 0.498039216) * 2.0;
    return v;
}
#endif

#ifdef _ANIMATIONSHEETS_ON
// Maps the UV into one frame of a flipbook. Frame 0 is the top-left cell.
vec2 sheetFrameUV(vec2 uv) {
    float columns = _AnimationSheets_Columns, rows = _AnimationSheets_Rows;
    float frame = _AnimationSheets_UseNormalizedTime > 0.5
        ? columns * rows * clamp(_AnimationSheets_NormalizedTime, 0.0, 0.99)
        : _AnimationSheets_Frame;
    frame += fract(uTime) * _AnimationSheets_Speed * 20.0;
    uint index = uint(max(frame, 0.0));
    float column = float(index % uint(columns));
    float row = floor(float(index % uint(columns * rows)) / columns);
    return vec2((column + uv.x) / columns, (rows - 1.0 - row + uv.y) / rows);
}
#endif

#ifdef _PHASE_SHIFT_ON
// Reads R, G and B at three offsets (rotated by _PhaseShiftRotation).
vec4 phaseShiftSample(vec2 uv) {
    float s = sin(_PhaseShiftRotation), c = cos(_PhaseShiftRotation);
    mat2 rotation = mat2(c, s, -s, c);
    vec2 scale = _UV_Ratios.xy * _PhaseShiftTotalAmount;
    vec4 r = texture(_MainTex, uv + rotation * _PhaseShiftRAmount.xy * scale);
    vec4 g = texture(_MainTex, uv + rotation * _PhaseShiftGAmount.xy * scale);
    vec4 b = texture(_MainTex, uv + rotation * _PhaseShiftBAmount.xy * scale);
    vec4 color = vec4(r.a * r.r, g.a * g.g, b.a * b.b, clamp(r.a + g.a + b.a, 0.0, 1.0));
    return mapChannels(color, _MainTexColorChannelMapping, _MainTexAlphaChannelMapping);
}
#endif

#ifdef _CHROMATIC_SPLIT_ON
// Mixes `center` with two more samples, offset along a screen direction. The distance is in game
// screen pixels. The screen-space offset becomes a UV offset through the UV derivatives.
vec4 chromaticSplit(vec4 center, vec2 uv, vec2 dx, vec2 dy) {
    float pixels = max(_ChromaticSplitDistance, 0.0) * uScreenPixelScale;
    if (pixels <= 0.0) return center;
    float angle = radians(_ChromaticSplitAngle);
    vec2 offset = (cos(angle) * dx + sin(angle) * dy) * pixels;
    vec4 negative = sampleMainTex(uv - offset, dx, dy);
    vec4 positive = sampleMainTex(uv + offset, dx, dy);
    vec3 positiveWeights = clamp(_ChromaticSplitPositiveWeights.rgb, 0.0, 1.0);
    vec3 negativeWeights = clamp(_ChromaticSplitNegativeWeights.rgb, 0.0, 1.0);

    float alphaN = max(negative.a, 0.0), alphaP = max(positive.a, 0.0);
    float alphaMin = min(alphaP, alphaN), alphaMax = max(alphaP, alphaN), alphaSum = alphaP + alphaN;
    vec3 average = (alphaP * positive.rgb + alphaN * negative.rgb) / (alphaSum > 0.0 ? alphaSum : 1.0);
    vec3 rgb = mix(average, center.rgb, min(max(center.a, 0.0) / (alphaMin > 0.0 ? alphaMin : 1.0), 1.0));
    vec3 low = min(positive.rgb, negative.rgb), high = max(positive.rgb, negative.rgb);
    high = mix(vec3(1.0), high, vec3(greaterThan(high, vec3(0.0))));
    rgb = rgb * clamp(low / high, 0.0, 1.0) + positiveWeights * (negative.rgb - low) + negativeWeights * (positive.rgb - low);
    rgb = rgb * alphaMin + negative.rgb * positiveWeights * (alphaN - alphaMin) + positive.rgb * negativeWeights * (alphaP - alphaMin);
    return vec4(rgb / (alphaMax > 0.0 ? alphaMax : 1.0), alphaMax);
}
#endif

#ifdef _PATTERNTEX_ON
vec4 applyPattern(vec4 color, vec2 uv, vec2 distortion) {
    uv = transformUV(uv, _PatternTex_ST, _PatternTexRotation, _PatternTexFlip, _PatternTexClampU, _PatternTexClampV);
    uv += fract(uTime * _PatternTexUVSpeed.xy) + distortion * _PatternDistortionIntensity;
    vec4 pattern = mapChannels(texture(_PatternTex, uv), _PatternTexColorChannelMapping, _PatternTexAlphaChannelMapping);
    if (_PatternTexMultAlpha > 0.5) color.a *= pattern.a;
    if (_PatternTexMultRGB <= 0.5) return color;
    vec3 patternRgb = pattern.rgb * _PatternColor.rgb;
#ifdef _PATTERN_BLEND_ADD
    // The game adds the pattern in sRGB space.
    vec3 patternSrgb = mix(1.055 * pow(abs(patternRgb), vec3(1.0 / 2.4)) - 0.055, patternRgb * 12.92,
                           vec3(lessThanEqual(patternRgb, vec3(0.0031308))));
    color.rgb = srgbToLinearApprox(patternSrgb * _PatternColor.a + linearToSrgbSaturated(color.rgb));
#else
    color.rgb *= patternRgb;
#endif
    return color;
}
#endif

#ifdef _MASKTEX_ON
float maskValue(vec2 uv) {
    vec2 centered = transformUV(uv, _MaskTex_ST, _MaskTexRotation, _MaskTexFlip, 0.0, 0.0) - 0.5;
    centered *= _MaskTex_UVScale;
    // _MaskTex_UVStretch (port of the compiled code): xy = a band around the center in which the
    // mask is not read from its own position, zw = shear.
    vec2 stretch = _MaskTex_UVStretch.xy;
    vec2 sheared = centered.yx * _MaskTex_UVStretch.zw + centered + 0.5;
    vec2 towardCenter = vec2(centered.x < 0.0 ? 0.99999 : -1.0, centered.y < 0.0 ? 0.99999 : -1.0);
    vec2 maskUV = stretch * towardCenter + sheared;
    maskUV = vec2(greaterThan(abs(centered), stretch)) * (maskUV - 0.5) + 0.5;
    if (_MaskTexClampU > 0.5) maskUV.x = clamp(maskUV.x, 0.0, 0.998);
    if (_MaskTexClampV > 0.5) maskUV.y = clamp(maskUV.y, 0.0, 0.998);
    maskUV += fract(uTime * _MaskTexUVSpeed.xy);
    return channel(texture(_MaskTex, maskUV), _MaskChannelMapping);
}
#endif

#ifdef _DISSOLVETEX_ON
// Without _SOFT_EDGE_ON the game uses a hard edge. A very small soft range gives the same result.
#ifdef _SOFT_EDGE_ON
#define DISSOLVE_SOFT_RANGE max(_SoftRange, 1e-4)
#else
#define DISSOLVE_SOFT_RANGE 1e-4
#endif

vec4 dissolveFactor(vec2 uv) {
    uv = transformUV(uv, _DissolveTex_ST, _DissolveTexRotation, _DissolveTexFlip, _DissolveTexClampU, _DissolveTexClampV);
    float noise = channel(texture(_DissolveTex, uv + fract(uTime * _DissolveUVSpeed.xy)), _DissolveChannel);
    float soft = DISSOLVE_SOFT_RANGE;
    float edge = (soft * 2.0 + 1.0) * _DissolveProgress - 2.0 * soft;
    float visible = smoothstep(0.0, 1.0, (noise - edge) / (2.0 * soft));
    return _DissolveChannelMask * (visible - 1.0) + 1.0;
}
#endif

// ---------------------------------------------------------------- grading

// Invert, saturation (around the RGB mean, not the luminance), contrast, then hue in HSV space.
vec3 grade(vec3 rgb) {
    rgb += _InvertAmount * (1.0 - 2.0 * rgb);
    float mean = (rgb.r + rgb.g + rgb.b) / 3.0;
    rgb = (rgb - mean) * _SaturationAmount + mean;
    rgb = clamp((rgb - 0.5) * _ContrastAmount + 0.5, 0.0, 1.0);

    vec4 k = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(rgb.bg, k.wz), vec4(rgb.gb, k.xy), step(rgb.b, rgb.g));
    vec4 q = mix(vec4(p.xyw, rgb.r), vec4(rgb.r, p.yzx), step(p.x, rgb.r));
    float chroma = q.x - min(q.w, q.y);
    float hue = abs(q.z + (q.w - q.y) / (6.0 * chroma + 1e-4)) + _HueOffset;
    float saturation = chroma / (q.x + 1e-4);
    vec3 hueRgb = clamp(abs(fract(hue + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
    return q.x * mix(vec3(1.0), hueRgb, saturation);
}

// Gradient map: the sRGB luminance picks a color between _TintColorA and _TintColorB.
vec3 tint(vec3 rgb) {
    float luminance = min(dot(linearToSrgbSaturated(rgb), vec3(0.212672904, 0.715152204, 0.0721750036)), 1.0);
    vec3 tinted = srgbToLinearApprox(mix(_TintColorA.rgb, _TintColorB.rgb, luminance));
    return mix(rgb, tinted, clamp(_Tint, 0.0, 1.0));
}

// ---------------------------------------------------------------- main

void main() {
    vec2 uv = (vUV - 0.5) * _UV_ScaleByCenter + 0.5;
    vec2 effectUV = uv;

#ifdef _GLITCH_ON
    float glitch = glitchOffset();
    uv.x += glitch;
    if (_MakeEveryThingGlitch > 0.5) effectUV.x += glitch;
#endif

    vec2 distortion = vec2(0.0);
#ifdef _USEDISTORTIONTEXTURE_ON
    distortion = distortionVector(effectUV);
#endif

    vec2 mainUV = transformUV(uv, _MainTex_ST, _MainTexRotation, _MainTexFlip, _MainTexClampU, _MainTexClampV);
#ifdef _ANIMATIONSHEETS_ON
    mainUV = sheetFrameUV(mainUV);
#endif
    mainUV += fract(uTime * _MainTexUVSpeed.xy);
#ifdef _USEDISTORTIONTEXTURE_ON
    mainUV += distortion * _DistortionIntensity;
#endif

#ifdef _PHASE_SHIFT_ON
    vec4 color = phaseShiftSample(mainUV);
#else
    vec2 dx = dFdx(mainUV), dy = dFdy(mainUV);
    vec4 color = sampleMainTex(mainUV, dx, dy);
  #ifdef _CHROMATIC_SPLIT_ON
    color = chromaticSplit(color, mainUV, dx, dy);
  #endif
#endif

#ifdef _PATTERNTEX_ON
    color = applyPattern(color, effectUV, distortion);
#endif
#ifdef _MASKTEX_ON
    color *= maskValue(effectUV);
#endif
#ifdef _DISSOLVETEX_ON
    color *= dissolveFactor(effectUV);
#endif

    vec4 result = vec4(tint(grade(color.rgb)), color.a) * vColor;
    float alpha = clamp(result.a * _AlphaFade, 0.0, 1.0);
    bool additive = _BlendMode > 0.5;
    if (_Premultiply > 0.5 || additive) result.rgb *= alpha;
    outColor = vec4(result.rgb, additive ? 0.0 : alpha);
}
