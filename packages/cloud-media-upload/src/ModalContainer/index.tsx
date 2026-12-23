import React from "react";
import { MediaUploadContainer } from "../MediaUploadContainer";
import { Modal } from "../Modal";
import { MediaContainerProps } from "./types";

export function ModalContainer({
  isOpen,
  mediaUploadInstance,
  rootContainer,
}: MediaContainerProps & { rootContainer: HTMLElement }) {
  return isOpen && mediaUploadInstance ? (
    <Modal isOpen handleClose={() => mediaUploadInstance.config.onClose()} rootContainer={rootContainer}>
      <MediaUploadContainer mediaUploadInstance={mediaUploadInstance} />
    </Modal>
  ) : null;
}
