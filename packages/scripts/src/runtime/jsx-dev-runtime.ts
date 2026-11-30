import { createJsxRuntime } from "./createJsxRuntime";

// `export =` adds no `__esModule`, as in React's own file: a default import keeps working.
export = createJsxRuntime(require("react"));
