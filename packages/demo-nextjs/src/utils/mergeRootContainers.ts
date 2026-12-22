import { DomUtils, parseDocument } from "htmlparser2";

const ROOT_CONTAINER = "brz-root__container";

// An item's html is one root container with the sections inside; returns its opening tag and its content,
// cut from the original string so Brizy's markup is not serialized again
const splitRootContainer = (html: string) => {
  const { children } = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const root = children.find(DomUtils.isTag);
  const first = root?.children[0];
  const last = root?.children[root.children.length - 1];

  if (
    !root ||
    !first ||
    !last ||
    !(root.attribs.class ?? "").split(/\s+/).includes(ROOT_CONTAINER) ||
    !children.every((node) => node === root || (DomUtils.isText(node) && !node.data.trim()))
  ) {
    return undefined;
  }

  return {
    open: html.slice(root.startIndex!, first.startIndex!),
    content: html.slice(first.startIndex!, last.endIndex! + 1),
  };
};

// mmenu takes a single .brz-root__container as the page; with more it wraps every child of <body> into
// div#mm-0, and doing that while React hydrates the document breaks hydration (BRZ-2712). So the sections of
// header, page and footer go into one container, as in a Brizy page with global blocks; the rest (popups)
// follows it.
export const mergeRootContainers = (parts: string[]): string => {
  let open: string | undefined;
  let content = "";
  let rest = "";

  for (const part of parts) {
    const root = splitRootContainer(part);

    if (root) {
      open ??= root.open;
      content += root.content;
    } else {
      rest += part;
    }
  }

  return open === undefined ? rest : `${open}${content}</div>${rest}`;
};
