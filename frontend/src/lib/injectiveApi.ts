/**
 * Injective メインネットの公開API（キー不要・CORS許可済み）
 * - LCD: ステーキング・発行量
 * - Indexer: Helix の無期限先物マーケット・ファンディング
 */
const LCD = "https://sentry.lcd.injective.network";
const INDEXER = "https://sentry.exchange.grpc-web.injective.network";

const INJ_DECIMALS = 1e18;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json() as Promise<T>;
}

/* ---------------- ステーキング ---------------- */

export interface ValidatorRow {
  operator: string;
  moniker: string;
  website: string;
  commission: number; // 0.05 = 5%
  tokens: number; // INJ
  share: number; // 全ステーク量に対する割合
  cumulativeShare: number; // 上位から累積した割合（自分を含む）
  netApr: number; // 手数料控除後の推定APR
}

export interface StakingData {
  baseApr: number; // バリデーター手数料を引く前の推定APR
  inflation: number;
  bondedInj: number;
  supplyInj: number;
  bondedRatio: number;
  communityTax: number;
  validators: ValidatorRow[];
}

export async function fetchStaking(): Promise<StakingData> {
  const [prov, infl, pool, supply, dist, vals] = await Promise.all([
    getJson<{ annual_provisions: string }>(`${LCD}/cosmos/mint/v1beta1/annual_provisions`),
    getJson<{ inflation: string }>(`${LCD}/cosmos/mint/v1beta1/inflation`),
    getJson<{ pool: { bonded_tokens: string } }>(`${LCD}/cosmos/staking/v1beta1/pool`),
    getJson<{ amount: { amount: string } }>(`${LCD}/cosmos/bank/v1beta1/supply/by_denom?denom=inj`),
    getJson<{ params: { community_tax: string } }>(`${LCD}/cosmos/distribution/v1beta1/params`),
    getJson<{
      validators: {
        operator_address: string;
        jailed: boolean;
        tokens: string;
        description: { moniker: string; website: string };
        commission: { commission_rates: { rate: string } };
      }[];
    }>(`${LCD}/cosmos/staking/v1beta1/validators?status=BOND_STATUS_BONDED&pagination.limit=300`),
  ]);

  const annualProvisions = Number(prov.annual_provisions) / INJ_DECIMALS;
  const bondedInj = Number(pool.pool.bonded_tokens) / INJ_DECIMALS;
  const supplyInj = Number(supply.amount.amount) / INJ_DECIMALS;
  const communityTax = Number(dist.params.community_tax);
  const baseApr = (annualProvisions * (1 - communityTax)) / bondedInj;

  const sorted = vals.validators
    .filter((v) => !v.jailed)
    .map((v) => ({
      operator: v.operator_address,
      moniker: v.description.moniker.trim(),
      website: v.description.website,
      commission: Number(v.commission.commission_rates.rate),
      tokens: Number(v.tokens) / INJ_DECIMALS,
    }))
    .sort((a, b) => b.tokens - a.tokens);

  let cum = 0;
  const validators: ValidatorRow[] = sorted.map((v) => {
    const share = v.tokens / bondedInj;
    cum += share;
    return { ...v, share, cumulativeShare: cum, netApr: baseApr * (1 - v.commission) };
  });

  return {
    baseApr,
    inflation: Number(infl.inflation),
    bondedInj,
    supplyInj,
    bondedRatio: bondedInj / supplyInj,
    communityTax,
    validators,
  };
}

/* ---------------- Helix ファンディング ---------------- */

export interface FundingRow {
  marketId: string;
  ticker: string;
  volume24h: number; // USDC
  price: number;
  lastHourly: number; // 直近1時間のファンディング率
  avg7dHourly: number | null; // 過去7日（168回）の中央値（スパイクに引っ張られないよう平均ではなく中央値）
  positiveRatio7d: number | null; // 過去7日でプラスだった割合
}

interface DerivMarket {
  marketId: string;
  ticker: string;
  isPerpetual: boolean;
  perpetualMarketFunding?: { lastFundingRate: string };
}

interface Summary {
  marketId: string;
  volume: number;
  price: number;
}

/** 24h出来高の上位 topN 市場について、ファンディングを集計する */
export async function fetchFunding(topN = 15): Promise<FundingRow[]> {
  const [mk, sums] = await Promise.all([
    getJson<{ markets: DerivMarket[] }>(
      `${INDEXER}/api/exchange/derivative/v1/markets?marketStatus=active`,
    ),
    getJson<Summary[]>(`${INDEXER}/api/chronos/v1/derivative/market_summary_all?resolution=24h`),
  ]);

  const byId = new Map(mk.markets.filter((m) => m.isPerpetual).map((m) => [m.marketId, m]));
  const top = sums
    .filter((s) => byId.has(s.marketId) && s.volume > 0)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, topN);

  return Promise.all(
    top.map(async (s) => {
      const m = byId.get(s.marketId)!;
      let avg: number | null = null;
      let pos: number | null = null;
      try {
        const h = await getJson<{ fundingRates: { rate: string }[] }>(
          `${INDEXER}/api/exchange/derivative/v1/fundingRates?marketId=${s.marketId}&limit=168`,
        );
        const rates = h.fundingRates.map((r) => Number(r.rate));
        if (rates.length) {
          const sorted = [...rates].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          avg = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
          pos = rates.filter((r) => r > 0).length / rates.length;
        }
      } catch {
        /* 履歴が取れない市場は直近値のみ表示 */
      }
      return {
        marketId: s.marketId,
        ticker: m.ticker,
        volume24h: s.volume,
        price: s.price,
        lastHourly: Number(m.perpetualMarketFunding?.lastFundingRate ?? 0),
        avg7dHourly: avg,
        positiveRatio7d: pos,
      };
    }),
  );
}

/** 1時間あたりのファンディング率 → 年率 */
export const annualizeHourly = (r: number) => r * 24 * 365;
