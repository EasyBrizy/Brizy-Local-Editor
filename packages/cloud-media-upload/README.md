# 📦 Brizy Cloud Image Uploader

This npm package is designed to enable seamless image uploads from within the editor's image toolbar. It integrates cloud storage support, allowing users to upload images directly through the editor interface. This functionality is particularly useful for developers building custom (third-party) elements, such as image-based components, by simplifying the process of handling and referencing uploaded media.

Use this package to streamline image handling and enhance the development of dynamic, user-driven components in your editor environment.

🌟 Features

- Zero Configuration Setup: Initialize in seconds with only a clientID.
- Flexible Mounting: Optionally attach the modal to any HTMLElement or default to document.body.
- Batch Operations: Upload multiple images at once, select or multi-select for deletion, and rename.
- Intuitive UX: Clean, modal-driven interface matches Brizy’s look and feel.
- Seamless Integration: Returns a handler for api.media in the Brizy editor configuration.
- Dual Module Support: Ships in both ESM and CommonJS formats.
- Development: Enables development mode, which provides additional logs for debugging purposes.

## 🚀 Installation

```bash
npm install @brizy/cloud-media-upload
# or
yarn add @brizy/cloud-media-upload
```

Requires React 19 (`react` and `react-dom` `^19.0.0` are peer dependencies).

### Breaking changes in 2.0.0

- `react` and `react-dom` peers are `^19.0.0` (were `^18`).
- `@brizy/ui` is a dependency now (`^0.11.5`, antd 6), no longer a peer. Remove your own `@brizy/ui` if you installed it only for this package.
- `@brizy/ui` brings a `typescript >=5.6.0` peer, and `@brizy/ui` / `@brizy/media-gallery` declare `engines.node >=26` (npm warns on older Node).
- The gallery (`@brizy/media-gallery` 1.2) always shows the Stock Photos and AI Generated tabs.

### Known limitations

- Stock Photos and AI Generated tabs are stubs: they return nothing, and "Add API key" does nothing.

## ⚙️ Quick Start

```ts
// ESM import
import { MediaUpload } from "@brizy/cloud-media-upload";
import "@brizy/cloud-media-upload/dist/style.css";

// CommonJS require
// const { MediaUpload } = require("@brizy/cloud-media-upload");

// Initialize uploader
const node = document.querySelector<HTMLElement>(".myContainer");

const uploader = new MediaUpload({
  clientId: "YOUR_CLIENT_ID", // required
  node, // optional
  isDev: false, // optional
});

// Inject into Brizy editor config
config = {
  // ...otherKeys
  api: {
    // ...otherKeys
    media: uploader.mediaConfig,
  },
};
```

🧩 API Reference

| Option     | Type               | Required | Default                                                                   | Description                                                                                                                                                                                                      |
| ---------- | ------------------ | -------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node`     | `HTMLDivElement`   | No       | Automatically created in document.body as <div class="media-upload-root"> | DOM node where the media uploader interface will be mounted. If not provided, the uploader will automatically create a <div class="media-upload-root"> inside document.body and use it as the default container. |
| `clientId` | `string \| number` | Yes      | –                                                                         | Unique client identifier used to authenticate.                                                                                                                                                                   |
| `isDev`    | `boolean`          | No       | `false`                                                                   | Enables development mode with additional logs .                                                                                                                                                                  |

```ts
new MediaUpload({
  clientId: 40302010,
});
```

## Properties

`resizeUrl: string`
Returns the image resize service URL. Chooses between production and development URLs based on isDev.

`resizePatterns: Array`
Returns the set of image resize patterns depending on the environment.

`addMedia: { handler: Function }`
Returns an object containing the media insertion handler function.

`mediaConfig: { addMedia, mediaResizeUrl, imagePatterns }`
Returns the complete media configuration object for Brizy editor.

## 🖼️ Modal UI Workflow

1. Open Modal: Triggered by the editor’s image toolbar button.
2. Add Files: Click “Add Files” to select one or more images.
3. Manage Images:
   - Select: Single-click to choose images.
   - Bulk Delete: Multi-select and click “Delete”.
   - Rename: Click on an image name to edit.
4. Insert: Select image and click “Insert File” to inject into the editor.

## 🔧 Development Mode

Toggle sandbox environment for testing:

```ts
const uploader = new MediaUpload({
  clientId: "DEV_ID",
  isDev: true,
});
```

## 🛠️ Build & Distribution

Distributed as both ESM and CJS:
ESM: dist/esm/index.js
CJS: dist/cjs/index.js

No additional bundler configuration needed.

## 🙋‍♂️ Support

If you find a bug or want to suggest a feature, feel free
to [open an issue](https://github.com/EasyBrizy/Brizy-Local-Editor) (or other repo?).
