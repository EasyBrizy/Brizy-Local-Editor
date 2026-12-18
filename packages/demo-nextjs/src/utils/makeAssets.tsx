import { AssetContent, AssetType } from "@brizy/merge-page-assets";
import { DomUtils, parseDocument } from "htmlparser2";

export const makeStyle = (data: AssetContent) => {
  const { type } = data;
  switch (type) {
    case AssetType.Inline: {
      const { content, attr } = data;
      const { class: _class, ..._attr } = attr ?? {};
      const className = _class ? `${_class}` : undefined;

      return <style {..._attr} className={className} dangerouslySetInnerHTML={{ __html: content }} />;
    }
    case AssetType.File: {
      const { url, attr } = data;

      const attrString = Object.entries(attr ?? {})
        .map(([key, value]) => `${key}="${value}"`)
        .join(" ");

      return (
        <style
          dangerouslySetInnerHTML={{
            __html: `</style>
          <link ${attrString} href="${url}" />
          <style>`,
          }}
        ></style>
      );
    }
    case AssetType.Code: {
      const { content } = data;
      const doc = parseDocument(content);

      const styleElements = DomUtils.findAll((elem) => elem.name === "style", doc.children);
      const linkElements = DomUtils.findAll((elem) => elem.name === "link", doc.children);

      const styleComponents = styleElements.map((styleElem, index) => {
        const { attribs } = styleElem;
        const { class: _class, ..._attr } = attribs;
        const className = _class ? `${_class}` : undefined;

        return (
          <style key={`style-${index}`} {..._attr} className={className}>
            {DomUtils.textContent(styleElem)}
          </style>
        );
      });

      const linkComponents = linkElements.map((linkElem, index) => {
        const { attribs } = linkElem;
        const { class: _class, ..._attr } = attribs;
        const className = _class ? `${_class}` : undefined;

        return <link key={`link-${index}`} {..._attr} className={className} />;
      });

      return (
        <>
          {styleComponents}
          {linkComponents}
        </>
      );
    }
  }
};

// Data, not <script> JSX: Preview/Scripts inserts the scripts on the client after hydration
export interface ScriptData {
  attrs: Record<string, string>;
  src?: string;
  code?: string;
}

export const makeScript = (data: AssetContent): ScriptData[] => {
  switch (data.type) {
    case AssetType.Inline:
      return [{ attrs: data.attr ?? {}, code: data.content }];
    case AssetType.File:
      return [{ attrs: data.attr ?? {}, src: data.url }];
    case AssetType.Code: {
      const doc = parseDocument(data.content);

      return DomUtils.findAll((elem) => elem.name === "script", doc.children).map((elem) => {
        const { src, ...attrs } = elem.attribs;

        return "src" in elem.attribs ? { attrs, src } : { attrs, code: DomUtils.textContent(elem) };
      });
    }
  }
};
