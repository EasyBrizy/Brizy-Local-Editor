import React from "react";
import { Root, createRoot } from "react-dom/client";
import { ModalContainer } from "../ModalContainer";
import { MediaContainerProps } from "../ModalContainer/types";
import { MEDIA_UPLOAD_ROOT_CLASSNAME } from "../constants";

// Module-level: hosts may construct MediaUpload on every render, and a container may get createRoot only once.
const mounts = new Map<HTMLElement | undefined, { container: HTMLElement; root: Root }>();

export class ModalController {
  private readonly node?: HTMLElement;

  constructor(node?: HTMLElement) {
    this.node = node;
  }

  // The root is created on the first open, so constructing MediaUpload touches no DOM (render body, SSR).
  update(props: MediaContainerProps): void {
    let mount = mounts.get(this.node);

    if (!mount) {
      const container = this.node ?? document.body.appendChild(document.createElement("div"));
      if (!this.node) {
        container.className = MEDIA_UPLOAD_ROOT_CLASSNAME;
      }
      mount = { container, root: createRoot(container) };
      mounts.set(this.node, mount);
    }

    mount.root.render(<ModalContainer {...props} rootContainer={mount.container} />);
  }
}
