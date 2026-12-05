/**
 * GET /api/inj-yield
 *   JSON（数字＋日本語の要約 text）を返す。
 * GET /api/inj-yield?format=text
 *   要約テキストだけを返す（Grok Botなどがそのまま載せる用）。
 */
import { buildDigest } from "../src/lib/yieldDigest.js";

export async function GET(request: Request) {
  const format = new URL(request.url).searchParams.get("format");
  const headers = {
    // 5分はCDNでキャッシュし、Injective APIへの負荷と応答時間を抑える
    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    const digest = await buildDigest();
    if (format === "text") {
      return new Response(digest.text, {
        headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return Response.json(digest, { headers });
  } catch (e) {
    return Response.json(
      { error: "取得失敗", detail: String(e) },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
