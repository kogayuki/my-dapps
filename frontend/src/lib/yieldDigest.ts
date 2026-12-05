/**
 * INJ利回りボードの要約（Grok Botなどに渡す用）。
 * 数字はすべてここで計算し、受け取り側は「変えずに載せるだけ」にする。
 */
import { annualizeHourly, fetchFunding, fetchStaking, type FundingRow, type ValidatorRow } from "./injectiveApi.js";

/**
 * バリデーター名（moniker）や市場名は、誰でも自由に設定できる「信頼できない文字列」。
 * そのままBotやAIに渡すと、改行やURL・指示文を紛れ込ませられるので、
 * 英数字と基本的な記号だけに絞り、長さも制限する。
 */
const safeLabel = (raw: string, max = 32) => {
  const cleaned = raw
    .replace(/\s+/g, " ") // 改行・タブは空白1つに
    .replace(/https?:\/\/\S+|www\.\S+/gi, "") // URLを除去
    .replace(/[^A-Za-z0-9 ._\-/()]/g, "") // 許可する文字以外を除去（制御文字も消える）
    .replace(/ +/g, " ")
    .trim()
    .slice(0, max);
  return cleaned || "(名称なし)";
};

const r4 = (x: number) => Math.round(x * 10000) / 10000;
const pct = (x: number, d = 2) => `${(x * 100).toFixed(d)}%`;
const signedPct = (x: number, d = 1) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(d)}%`;

/** 上位1/3（ここまでの累積が1/3未満）に入らないか */
const outsideTopThird = (v: ValidatorRow) => v.cumulativeShare - v.share >= 1 / 3;

/** 7日の70%以上がプラス・24h出来高$1M以上（薄い市場の極端な値を避ける） */
const isSteadyFunding = (f: FundingRow) =>
  (f.positiveRatio7d ?? 0) >= 0.7 && f.volume24h >= 1_000_000;

export async function buildDigest() {
  const [staking, funding] = await Promise.all([fetchStaking(), fetchFunding(15)]);

  const candidates = staking.validators
    .filter(outsideTopThird)
    .sort((a, b) => b.netApr - a.netApr || a.share - b.share);
  const bestApr = candidates[0]?.netApr ?? staking.baseApr;
  const bestValidators = candidates.filter((v) => v.netApr === bestApr).slice(0, 3);

  const byMedian = [...funding].sort(
    (a, b) => (b.avg7dHourly ?? b.lastHourly) - (a.avg7dHourly ?? a.lastHourly),
  );
  const steady = byMedian.filter(isSteadyFunding);
  const best = steady[0];

  const generatedAt = new Date();
  const jst = generatedAt.toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const lines = [
    `【INJ利回り】（${jst}時点・Injectiveメインネット）`,
    `① ステーキング：推定 ${pct(bestApr)}（${bestValidators
      .map((v) => safeLabel(v.moniker))
      .join("・")} など、手数料${pct(bestValidators[0]?.commission ?? 0, 0)}・上位1/3以外。手数料前 ${pct(staking.baseApr)}）`,
    best && best.avg7dHourly != null
      ? `② ファンディング：${safeLabel(best.ticker)} 年率${signedPct(annualizeHourly(best.avg7dHourly))}（7日中央値、${pct(
          best.positiveRatio7d ?? 0,
          0,
        )}の時間でプラス、24h出来高 $${(best.volume24h / 1e6).toFixed(1)}M）` +
        (best.ticker.startsWith("INJ/")
          ? "\n   → INJを持ったまま同量をショートすると、受け取りはUSDC"
          : "\n   → 現物を持ったまま同量をショートすると、受け取りはUSDC")
      : "② ファンディング：条件（7日の70%以上がプラス・出来高$1M以上）を満たす市場なし",
    "③ 流動性提供・レンディング：準備中",
    "※学習用のデータで、投資の推奨ではありません",
  ];

  return {
    generatedAt: generatedAt.toISOString(),
    text: lines.join("\n"),
    staking: {
      baseApr: r4(staking.baseApr),
      bestNetApr: r4(bestApr),
      bestValidators: bestValidators.map((v) => ({
        moniker: safeLabel(v.moniker),
        operator: v.operator,
        commission: v.commission,
        netApr: r4(v.netApr),
        share: r4(v.share),
      })),
      inflation: staking.inflation,
      bondedRatio: r4(staking.bondedRatio),
      communityTax: staking.communityTax,
      validatorCount: staking.validators.length,
    },
    funding: {
      highlighted: best ? safeLabel(best.ticker) : null,
      rule: "7日の70%以上がプラス かつ 24h出来高$1M以上。年率=1時間あたり×8760、約3.65%の金利分を含む",
      markets: byMedian.map((f) => ({
        ticker: safeLabel(f.ticker),
        volume24hUsd: Math.round(f.volume24h),
        lastAnnualized: r4(annualizeHourly(f.lastHourly)),
        median7dAnnualized: f.avg7dHourly == null ? null : r4(annualizeHourly(f.avg7dHourly)),
        positiveRatio7d: f.positiveRatio7d == null ? null : r4(f.positiveRatio7d),
        meetsRule: isSteadyFunding(f),
      })),
    },
    disclaimer: "学習・情報整理のためのデータで、投資助言や取引の推奨ではありません。",
    source: "Injective LCD (sentry.lcd.injective.network) / Indexer (sentry.exchange.grpc-web.injective.network)",
  };
}
