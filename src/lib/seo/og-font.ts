/**
 * Noto Serif KR (bold) subset to exactly `text`, as TTF for ImageResponse.
 * Returns null on any failure so the image still renders with the default font.
 */
export async function loadOgFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@700&text=${encodeURIComponent(text)}`;
    const cssRes = await fetch(cssUrl);
    if (!cssRes.ok) return null;
    const fontUrl = (await cssRes.text()).match(
      /src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/,
    )?.[1];
    if (!fontUrl) return null;
    const fontRes = await fetch(fontUrl);
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}
