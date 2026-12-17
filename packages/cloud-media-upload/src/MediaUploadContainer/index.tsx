import React, { useEffect, useRef } from "react";
import { MediaUploadContainerProps } from "./types";

export function MediaUploadContainer({ mediaUploadInstance }: MediaUploadContainerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }

    // A node per gallery: the deferred unmount of one gallery must not wipe the next one's DOM.
    const node = ref.current.appendChild(document.createElement("div"));
    mediaUploadInstance.render(node);

    // Microtask: after this commit (React warns on unmounting a root mid-commit), before the next frame; as antd's render util does.
    // shortcut: assumes one effect run per gallery (our root has no StrictMode/Activity); if that changes, create the MediaGallery inside this effect.
    return () =>
      queueMicrotask(() => {
        mediaUploadInstance.unmount();
        node.remove();
      });
  }, [mediaUploadInstance]);

  return <div ref={ref} />;
}
