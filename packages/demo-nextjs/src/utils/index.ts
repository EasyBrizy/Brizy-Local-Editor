import { getProjectSettings } from "@/app/admin/(cms)/system/core/requests";
import { SearchParams } from "@/app/types";
import { Reference } from "@/components/Editor/contexts/types";
import { replacePlaceholders } from "@/placeholders";
import { ScriptData, makeScript, makeStyle } from "@/utils/makeAssets";
import { projectId } from "@/utils/mock";
import { AssetAggregator, AssetGroup, AssetType, BaseAsset } from "@brizy/merge-page-assets";
import { Obj } from "@brizy/readers";
import {
  PageJsonOutput,
  ProjectJsonOutput,
  ScriptsFree,
  ScriptsPro,
  StylesFree,
  StylesPro,
} from "@builder/core/build/es/types/common";
import { Fragment, ReactElement, createElement } from "react";

type AssetStyle = StylesFree | StylesPro;
type AssetScript = ScriptsFree | ScriptsPro;

const getAssetContent = (asset: BaseAsset) => ({
  content: asset.getContent() ?? "",
  type: asset.getType(),
  attr: asset.getAttrs() as Record<string, string>,
  url: asset.getUrl() ?? "",
});

const getAssetList = (assets: Array<AssetStyle | AssetScript>, extraAssets?: BaseAsset[]) => {
  const groups: AssetGroup[] = [];
  let hasExtraAssets = false;

  assets.forEach((group) => {
    try {
      const data = Obj.read(group);

      if (!data) {
        return;
      }

      const assetGroup = AssetGroup.instanceFromJsonData(data);

      // Add extra assets to the first asset group
      if (extraAssets && !hasExtraAssets) {
        hasExtraAssets = true;
        const pageStyles = assetGroup.getPageStyles();
        assetGroup.setPageStyles([...pageStyles, ...extraAssets]);
      }
      groups.push(assetGroup);
    } catch (e) {
      console.error("Error while creating asset group", e);
    }
  });

  return new AssetAggregator(groups).getAssetList();
};

export const getAssets = (assets: AssetStyle[], extraAssets?: BaseAsset[]) =>
  // Keys must be set here: the array is serialized as an RSC prop, so wrapping it on the client is too late
  getAssetList(assets, extraAssets).map((asset, index) =>
    createElement(Fragment, { key: index }, makeStyle(getAssetContent(asset))),
  );

export const getScripts = (assets: AssetScript[]): ScriptData[] =>
  getAssetList(assets).flatMap((asset) => makeScript(getAssetContent(asset)));

export async function assemblePages(data: {
  items: Array<PageJsonOutput>;
  project: ProjectJsonOutput;
  reference?: Reference;
  searchParams?: SearchParams;
}): Promise<{
  html: string;
  styles: Array<ReactElement>;
  scripts: ScriptData[];
}> {
  const { items, project, reference, searchParams } = data;
  const projectStyles = project?.styles ?? [];
  const { code } = (await getProjectSettings(projectId)) || {};
  const { customCss, codeInjectionHeader, codeInjectionFooter } = code || {};

  let html = codeInjectionHeader ?? "";
  const styles: AssetStyle[] = [];
  const scripts: AssetScript[] = [];

  for (const item of items) {
    html += item.html ? await replacePlaceholders({ value: item.html, reference, searchParams }) : "";

    const { freeStyles, proStyles, freeScripts, proScripts } = item.assets;

    styles.push(freeStyles);
    scripts.push(freeScripts);

    if (proStyles) {
      styles.push(proStyles);
    }

    if (proScripts) {
      scripts.push(proScripts);
    }
  }

  if (codeInjectionFooter) {
    html += codeInjectionFooter;
  }

  const extraAssets = projectStyles.map((asset) => new BaseAsset(asset));

  if (customCss) {
    const customCssAsset = new BaseAsset({
      name: "custom-css",
      score: Infinity,
      content: {
        type: AssetType.Inline,
        content: customCss,
      },
      pro: false,
    });

    extraAssets.push(customCssAsset);
  }

  return {
    html,
    styles: getAssets(styles, extraAssets),
    scripts: getScripts(scripts),
  };
}
