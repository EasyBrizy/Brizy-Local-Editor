import { ConfigProvider } from "@brizy/ui/lib/ConfigProvider";
import { Modal as UIModal } from "@brizy/ui/lib/Modal";
import React from "react";
import { ModalProps } from "./types";

// `lib/*` like @brizy/media-gallery, so the app bundles one copy of @brizy/ui.
// Keep the @brizy/ui range in package.json equal to media-gallery's, or the app gets a second copy of antd.
export function Modal({ isOpen, children, handleClose, rootContainer }: ModalProps) {
  return (
    <ConfigProvider>
      <UIModal
        getContainer={rootContainer}
        className="brz-ed-media-upload-modal"
        open={!!isOpen}
        onClose={() => handleClose?.()}
      >
        {children}
      </UIModal>
    </ConfigProvider>
  );
}
