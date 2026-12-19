import { useEffect, useState, type RefObject } from "react";

export type ModelViewerElement = HTMLElement & {
  loaded?: boolean;
  cameraOrbit?: string;
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<
        React.HTMLAttributes<ModelViewerElement> & {
          src?: string;
          alt?: string;
          "disable-zoom"?: string;
          "disable-pan"?: string;
          "interaction-prompt"?: string;
          "camera-orbit"?: string;
          "camera-target"?: string;
          "field-of-view"?: string;
          "min-field-of-view"?: string;
          "max-field-of-view"?: string;
          "environment-image"?: string;
          exposure?: string;
          "shadow-intensity"?: string;
          "interpolation-decay"?: string;
          loading?: string;
          reveal?: string;
        },
        ModelViewerElement
      >;
    }
  }
}

export const BASE_ORBIT = "0deg 86deg 1.28m";

export function SantaScene({
  mvRef,
}: {
  mvRef: RefObject<ModelViewerElement | null>;
}) {
  const [hasModel, setHasModel] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const isJsdom =
      typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
    const el = mvRef.current;
    if (!el) return;
    const scene = el.parentElement;
    const stage = scene?.closest(".stage");
    const loadViewer = () => {
      stage?.removeEventListener("pointermove", loadViewer);
      scene?.removeEventListener("pointerdown", loadViewer);
      if (isJsdom || typeof customElements === "undefined") return;
      import("@google/model-viewer").catch(() => {
        if (active) setFailed(true);
      });
    };
    stage?.addEventListener("pointermove", loadViewer);
    scene?.addEventListener("pointerdown", loadViewer);
    if (el.loaded) setHasModel(true);
    const ok = () => {
      if (active) {
        setFailed(false);
        setHasModel(true);
      }
    };
    const bad = () => {
      if (active) {
        setHasModel(false);
        setFailed(true);
      }
    };
    el.addEventListener("load", ok);
    el.addEventListener("error", bad);
    return () => {
      active = false;
      stage?.removeEventListener("pointermove", loadViewer);
      scene?.removeEventListener("pointerdown", loadViewer);
      el.removeEventListener("load", ok);
      el.removeEventListener("error", bad);
    };
  }, [mvRef]);

  return (
    <div className={"santa" + (hasModel ? " has-model" : "")}>
      {!hasModel && (
        <img src="/santa-preview.webp" alt="" fetchPriority="high" className="santa-preview" />
      )}
      {!failed && (
        <model-viewer
          ref={mvRef}
          src="/santa.glb"
          alt="3D Santa"
          disable-zoom=""
          disable-pan=""
          interaction-prompt="none"
          camera-orbit={BASE_ORBIT}
          camera-target="-0.04m 0.68m 0"
          field-of-view="26deg"
          min-field-of-view="26deg"
          max-field-of-view="26deg"
          environment-image="neutral"
          exposure="1.15"
          shadow-intensity="0"
          interpolation-decay="80"
          loading="eager"
          reveal="auto"
        />
      )}
    </div>
  );
}
