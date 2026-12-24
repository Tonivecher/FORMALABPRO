import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { cn } from "../lib/utils";

interface AtollLiquidMediaProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  caption?: string;
  className?: string;
  imgClassName?: string;
}

const VERTEX_SHADER = `
  attribute vec2 position;
  attribute vec2 aTexCoord;
  varying vec2 vTexCoord;
  void main() {
    vTexCoord = aTexCoord;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

/**
 * Exact Atoll Digital liquid sinusoidal wave + subtle chromatic aberration shader
 * (`ATOLL_DOSSIER.md` §5 `distortion.js`), waking RAF exclusively during hover.
 */
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 vTexCoord;
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform float uStrength;
  uniform vec2 uMouse;

  void main() {
    vec2 uv = vTexCoord;
    if (uStrength > 0.004) {
      vec2 mouseDirection = uv - uMouse;
      float dist = length(mouseDirection);
      float angle = atan(mouseDirection.y, mouseDirection.x);
      vec2 safeDir = dist > 0.0001 ? (mouseDirection / dist) : vec2(1.0, 0.0);

      float wave = sin(dist * 15.0 - angle + uTime * 1.6) * 0.016;
      float effect = uStrength * smoothstep(0.46, 0.08, dist);

      vec2 distortedPos = clamp(uv + safeDir * wave * effect, 0.002, 0.998);
      float rgbAmount = 0.014 * effect;

      float r = texture2D(uTexture, clamp(distortedPos + safeDir * rgbAmount, 0.002, 0.998)).r;
      float g = texture2D(uTexture, distortedPos).g;
      float b = texture2D(uTexture, clamp(distortedPos - safeDir * rgbAmount, 0.002, 0.998)).b;

      gl_FragColor = vec4(r, g, b, 1.0);
    } else {
      gl_FragColor = texture2D(uTexture, uv);
    }
  }
`;

export function AtollLiquidMedia({
  src,
  alt,
  width,
  height,
  caption,
  className,
  imgClassName,
}: AtollLiquidMediaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const shouldReduceMotion = useReducedMotion();
  const isFinePointer = useMediaQuery(
    "(min-width: 1024px) and (hover: hover) and (pointer: fine)",
  );
  const enableShader = isFinePointer && !shouldReduceMotion;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const imgEl = imgRef.current;
    if (!enableShader || !container || !canvas || !imgEl) {
      return;
    }

    const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) {
      return;
    }

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.useProgram(program);

    const posLoc = gl.getAttribLocation(program, "position");
    const texLoc = gl.getAttribLocation(program, "aTexCoord");
    const uTexture = gl.getUniformLocation(program, "uTexture");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uStrength = gl.getUniformLocation(program, "uStrength");
    const uMouse = gl.getUniformLocation(program, "uMouse");

    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, 1, 1, 1, -1, -1, 1, -1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    let textureReady = false;
    let disposed = false;

    const uploadCoverTexture = (source: HTMLImageElement) => {
      if (disposed || gl.isContextLost() || !texture || source.naturalWidth <= 0) {
        return;
      }
      const rect = container.getBoundingClientRect();
      const targetW = Math.max(256, Math.min(1024, Math.round(rect.width || 640)));
      const targetH = Math.max(256, Math.min(1024, Math.round(rect.height || 480)));

      const off = document.createElement("canvas");
      off.width = targetW;
      off.height = targetH;
      const ctx = off.getContext("2d");
      if (!ctx) return;

      const imgRatio = source.naturalWidth / source.naturalHeight;
      const boxRatio = targetW / targetH;
      let drawW = targetW;
      let drawH = targetH;
      let offsetX = 0;
      let offsetY = 0;

      if (imgRatio > boxRatio) {
        drawW = targetH * imgRatio;
        offsetX = (targetW - drawW) * 0.5;
      } else {
        drawH = targetW / imgRatio;
        offsetY = (targetH - drawH) * 0.5;
      }

      ctx.drawImage(source, offsetX, offsetY, drawW, drawH);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(uTexture, 0);
      textureReady = true;
    };

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    syncSize();
    if (imgEl.complete && imgEl.naturalWidth > 0) {
      uploadCoverTexture(imgEl);
    } else {
      imgEl.addEventListener("load", () => uploadCoverTexture(imgEl), {
        once: true,
      });
    }

    let rafId = 0;
    let strength = 0;
    let targetStrength = 0;
    let mouseX = 0.5;
    let mouseY = 0.5;
    let elapsed = 0;
    let lastTime = performance.now();
    let lastMove = 0;

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed || gl.isContextLost() || !textureReady) {
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 1 / 30);
      lastTime = now;
      elapsed += dt;

      if (targetStrength > 0 && now - lastMove > 140) {
        targetStrength = 0.22;
      }

      strength += (targetStrength - strength) * Math.min(1, dt * 5.2);
      if (strength < 0.003 && targetStrength === 0) {
        strength = 0;
        canvas.style.opacity = "0";
        return;
      }

      canvas.style.opacity = "1";
      gl.uniform1f(uTime, elapsed);
      gl.uniform1f(uStrength, strength);
      gl.uniform2f(uMouse, mouseX, mouseY);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const wake = () => {
      if (!rafId && !disposed && textureReady) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!textureReady && imgEl.complete && imgEl.naturalWidth > 0) {
        uploadCoverTexture(imgEl);
      }
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      mouseX = (event.clientX - rect.left) / rect.width;
      mouseY = 1.0 - (event.clientY - rect.top) / rect.height;
      targetStrength = 1.0;
      lastMove = performance.now();
      wake();
    };

    const handlePointerLeave = () => {
      targetStrength = 0;
      wake();
    };

    const ro = new ResizeObserver(() => {
      syncSize();
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        uploadCoverTexture(imgEl);
      }
    });
    ro.observe(container);

    container.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    container.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerleave", handlePointerLeave);
      if (texture) gl.deleteTexture(texture);
      if (vertexBuffer) gl.deleteBuffer(vertexBuffer);
      if (texBuffer) gl.deleteBuffer(texBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [enableShader, src]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "media-surface group relative overflow-hidden rounded-md border border-white/10",
        className,
      )}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        className={cn(
          "editorial-photo h-full w-full object-cover group-hover:scale-[1.03]",
          imgClassName,
        )}
      />
      {enableShader ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full opacity-0 transition-opacity duration-300"
        />
      ) : null}
      {caption ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-[linear-gradient(180deg,transparent_0%,rgba(7,7,6,0.88)_100%)] p-4 pt-10">
          <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--color-brass-bright)]">
            {caption}
          </span>
        </div>
      ) : null}
    </div>
  );
}
