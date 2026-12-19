import { useEffect, useRef } from "react";
import { Mesh, Program, Renderer, Triangle } from "ogl";
import { observeVisibility } from "@/lib/observe-visibility";

const hexToNormalizedRGB = (hex: string): [number, number, number] => {
  hex = hex.replace('#', '');
  return [
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255
  ];
};

const vertexShader = `
varying vec2 vUv;
attribute vec2 position;
attribute vec2 uv;

void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShader = `
precision highp float;
varying vec2 vUv;


uniform float uTime;
uniform vec3  uColor;
uniform float uSpeed;
uniform float uScale;
uniform float uRotation;
uniform float uNoiseIntensity;

const float e = 2.71828182845904523536;

float noise(vec2 texCoord) {
  float G = e;
  vec2  r = (G * sin(G * texCoord));
  return fract(r.x * r.y * (1.0 + texCoord.x));
}

vec2 rotateUvs(vec2 uv, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  mat2  rot = mat2(c, -s, s, c);
  return rot * uv;
}

void main() {
  float rnd        = noise(gl_FragCoord.xy);
  vec2  uv         = rotateUvs(vUv * uScale, uRotation);
  vec2  tex        = uv * uScale;
  float tOffset    = uSpeed * uTime;

  tex.y += 0.03 * sin(8.0 * tex.x - tOffset);

  float pattern = 0.6 +
                  0.4 * sin(5.0 * (tex.x + tex.y +
                                   cos(3.0 * tex.x + 5.0 * tex.y) +
                                   0.02 * tOffset) +
                           sin(20.0 * (tex.x + tex.y - 0.1 * tOffset)));

  vec4 col = vec4(uColor, 1.0) * vec4(pattern) - rnd / 15.0 * uNoiseIntensity;
  col.a = 1.0;
  gl_FragColor = col;
}
`;

interface SilkProps {
  speed?: number;
  scale?: number;
  color?: string;
  noiseIntensity?: number;
  rotation?: number;
}

const Silk = ({ speed = 5, scale = 1, color = '#7B7481', noiseIntensity = 1.5, rotation = 0 }: SilkProps) => {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: Renderer;
    try {
      renderer = new Renderer({ dpr: 1, antialias: false, depth: false });
    } catch {
      // The background colour remains visible on browsers without WebGL.
      return;
    }
    const gl = renderer.gl;
    const program = new Program(gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: speed },
        uScale: { value: scale },
        uColor: { value: hexToNormalizedRGB(color) },
        uNoiseIntensity: { value: noiseIntensity },
        uRotation: { value: rotation },
      },
    });
    const geometry = new Triangle(gl);
    const mesh = new Mesh(gl, { geometry, program });
    container.appendChild(gl.canvas);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    let visible = false;
    let frame = 0;
    let last = -Infinity;
    const draw = (now: number) => {
      // The fabric moves slowly. Keep GPU time available for the form.
      if (now - last >= 1000 / 30 - 1) {
        program.uniforms.uTime.value = (now - start) / 10000;
        renderer.render({ scene: mesh });
        last = now;
      }
      if (!motion.matches) frame = requestAnimationFrame(draw);
    };
    const refresh = () => {
      cancelAnimationFrame(frame);
      last = -Infinity;
      if (visible) frame = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      renderer.setSize(width, height);
      refresh();
    });
    resize.observe(container);
    motion.addEventListener("change", refresh);
    const stop = observeVisibility(container, inView => {
      visible = inView;
      refresh();
    });
    return () => {
      stop();
      motion.removeEventListener("change", refresh);
      resize.disconnect();
      cancelAnimationFrame(frame);
      gl.canvas.remove();
      geometry.remove();
      program.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [speed, scale, color, noiseIntensity, rotation]);

  return <div ref={host} aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ backgroundColor: color }} />;
};

export default Silk;
