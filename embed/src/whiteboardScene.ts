import { convertSkeletons, type ExcalidrawElement, type SkeletonElement } from '@haklex/rich-ext-whiteboard/editor';

export function normalizeSceneInput(scene: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!scene) return { type: 'excalidraw', version: 2, elements: [] };
  const rawList = Array.isArray(scene.elements) ? scene.elements as Array<Record<string, unknown>> : [];
  if (rawList.length === 0) return scene;

  const fullElements: ExcalidrawElement[] = [];
  const skeletonCandidates: SkeletonElement[] = [];

  for (const item of rawList) {
    const hasCoreMetrics =
      typeof item.seed === 'number' &&
      typeof item.strokeWidth === 'number' &&
      typeof item.roughness === 'number' &&
      typeof item.opacity === 'number' &&
      !(item.type !== 'text' && typeof item.text === 'string' && !Array.isArray(item.boundElements));

    if (hasCoreMetrics) {
      fullElements.push(item as unknown as ExcalidrawElement);
    } else {
      const skel: Record<string, unknown> = { ...item };
      if (skel.type !== 'text' && typeof skel.text === 'string' && !skel.label) {
        skel.label = { text: skel.text };
        delete skel.text;
      }
      skeletonCandidates.push(skel as unknown as SkeletonElement);
    }
  }

  if (skeletonCandidates.length === 0) {
    return scene;
  }

  const { created, touched } = convertSkeletons(skeletonCandidates, fullElements);
  const updated = new Map(touched.map((element) => [element.id, element]));
  return {
    ...scene,
    elements: [...fullElements.map((element) => updated.get(element.id) ?? element), ...created],
  };
}
