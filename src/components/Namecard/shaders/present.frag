#version 300 es
// Copies the linear, premultiplied scene to the canvas and encodes it to sRGB.
precision highp float;

in vec2 vUV;
out vec4 outColor;

uniform sampler2D uScene;

vec3 linearToSrgb(vec3 c) {
    return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
}

void main() {
    vec4 c = texture(uScene, vUV);
    vec3 straight = c.a > 0.0 ? clamp(c.rgb / c.a, 0.0, 1.0) : vec3(0.0);
    outColor = vec4(linearToSrgb(straight) * c.a, c.a);
}
