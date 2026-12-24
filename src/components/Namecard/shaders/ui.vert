#version 300 es
// Vertex shader for the UI quads. Positions are in card units (origin at the card center, y up).

in vec2 aPosition;
in vec2 aUV;
in vec4 aColor;     // linear: Image color x CanvasGroup alpha x UIRamp gradient

uniform vec2 uViewCenter;
uniform vec2 uViewHalfSize;

uniform vec4 _MainColor;
uniform vec4 _GlitchTex1_ST, _GlitchTex2_ST, _GlitchMaskTex_ST;

out vec2 vUV;
out vec4 vColor;
out vec2 vGlitch1UV, vGlitch2UV, vGlitchMaskUV;

void main() {
    vUV = aUV;
    vColor = aColor * _MainColor;
    // UGUI meshes have no second UV set, and _EffectTexUVSet is 0 in every material: effects use uv0.
    vGlitch1UV = aUV * _GlitchTex1_ST.xy + _GlitchTex1_ST.zw;
    vGlitch2UV = aUV * _GlitchTex2_ST.xy + _GlitchTex2_ST.zw;
    vGlitchMaskUV = aUV * _GlitchMaskTex_ST.xy + _GlitchMaskTex_ST.zw;
    gl_Position = vec4((aPosition - uViewCenter) / uViewHalfSize, 0.0, 1.0);
}
