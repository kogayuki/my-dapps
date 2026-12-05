import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ConnectWallet } from "@/components/ConnectWallet";
import { annualizeHourly, fetchFunding, fetchStaking } from "@/lib/injectiveApi";

const pct = (x: number, digits = 2) => `${(x * 100).toFixed(digits)}%`;
const signedPct = (x: number, digits = 2) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(digits)}%`;
const compact = (x: number) =>
  new Intl.NumberFormat("ja-JP", { notation: "compact", maximumFractionDigits: 1 }).format(x);

function Nav() {
  return (
    <nav className="border-b border-inj-border bg-inj-midnight/80 backdrop-blur-sm sticky top-0 z-10">
      <div className="max-w-5xl mx-auto px-inj-lg h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <img src="/logo.jpg" alt="Logo" className="h-8 w-8 rounded-full object-cover" />
          <span className="font-marist font-bold text-inj-snow text-lg tracking-tight">
            Yuki's Injective Lab
          </span>
        </Link>
        <ConnectWallet />
      </div>
    </nav>
  );
}

function StrategyCard(props: {
  no: string;
  tag: string;
  title: string;
  value: string;
  valueNote: string;
  body: string;
  risk: string;
  href?: string;
}) {
  return (
    <div className="card flex flex-col">
      <div className="flex items-center justify-between mb-inj-md">
        <span className="tag-builder inline-flex">{props.tag}</span>
        <span className="font-mono text-label-sm text-inj-muted">{props.no}</span>
      </div>
      <h3 className="font-marist text-lg font-bold text-inj-snow mb-1">{props.title}</h3>
      <div className="font-mono text-3xl font-bold text-inj-lime mt-2">{props.value}</div>
      <div className="text-label-sm text-inj-muted mb-inj-md">{props.valueNote}</div>
      <p className="font-marist text-body-md text-inj-muted leading-relaxed flex-1">{props.body}</p>
      <p className="text-label-sm text-inj-amber mt-inj-md">リスク: {props.risk}</p>
      {props.href && (
        <a href={props.href} className="text-label-sm text-inj-snow underline mt-2">
          詳しく見る ↓
        </a>
      )}
    </div>
  );
}

export function Yield() {
  const staking = useQuery({ queryKey: ["staking"], queryFn: fetchStaking, staleTime: 5 * 60_000 });
  const funding = useQuery({ queryKey: ["funding"], queryFn: () => fetchFunding(15), staleTime: 5 * 60_000 });
  const [hideTop, setHideTop] = useState(true);

  const validators = useMemo(() => {
    const list = staking.data?.validators ?? [];
    // 上位1/3（その手前までの累積が33.4%未満）は集中しているので、分散の観点で除外できるようにする
    const filtered = hideTop ? list.filter((v) => v.cumulativeShare - v.share >= 1 / 3) : list;
    return [...filtered].sort((a, b) => b.netApr - a.netApr || a.share - b.share);
  }, [staking.data, hideTop]);

  const fundingSorted = useMemo(
    () =>
      [...(funding.data ?? [])].sort(
        (a, b) => (b.avg7dHourly ?? b.lastHourly) - (a.avg7dHourly ?? a.lastHourly),
      ),
    [funding.data],
  );

  const bestVal = validators[0];
  // カードには「7日の70%以上がプラス」かつ「24h出来高$1M以上」の市場だけを出す（薄い市場の極端な値を避ける）
  const bestFunding = fundingSorted.find(
    (f) => (f.positiveRatio7d ?? 0) >= 0.7 && f.volume24h >= 1_000_000,
  );
  const updatedAt = Math.max(staking.dataUpdatedAt, funding.dataUpdatedAt);

  return (
    <div className="min-h-screen bg-inj-dark">
      <Nav />

      {/* Hero */}
      <section className="border-b border-inj-border bg-gradient-to-br from-inj-midnight via-inj-dark to-inj-dark">
        <div className="max-w-5xl mx-auto px-inj-lg py-16">
          <span className="tag-builder mb-inj-lg inline-flex">📊 メインネットの実データ</span>
          <h1 className="font-marist text-4xl md:text-5xl font-bold text-inj-snow leading-tight mb-inj-md">
            INJ利回りボード
          </h1>
          <p className="font-marist text-body-md text-inj-muted max-w-2xl">
            Injectiveでの「増やし方」を3つの型に分けて、公開APIの数字で比べます。
            数字はすべてチェーンとHelixのデータから計算しています。
          </p>
          <p className="text-label-sm text-inj-muted mt-inj-md">
            {updatedAt ? `更新: ${new Date(updatedAt).toLocaleString("ja-JP")}` : "読み込み中…"}
          </p>
        </div>
      </section>

      {/* 3案 */}
      <section className="max-w-5xl mx-auto px-inj-lg py-12">
        <h2 className="font-marist text-2xl font-bold text-inj-snow mb-inj-lg">今日の3つの型</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-inj-md">
          <StrategyCard
            no="① 守り"
            tag="Staking"
            title="ステーキング"
            value={staking.data ? pct(bestVal?.netApr ?? staking.data.baseApr) : "…"}
            valueNote={
              staking.data
                ? `推定APR（手数料前 ${pct(staking.data.baseApr)}）`
                : "推定APR"
            }
            body="INJをバリデーターに預けて、新規発行分の報酬をINJで受け取ります。上位に集中していないバリデーターを選ぶと、ネットワークの分散にも貢献できます。"
            risk="解除に21日・バリデーターの不正でスラッシング"
            href="#staking"
          />
          <StrategyCard
            no="② 中間"
            tag="Funding"
            title="ファンディング受け取り"
            value={bestFunding?.avg7dHourly != null ? pct(annualizeHourly(bestFunding.avg7dHourly), 1) : "…"}
            valueNote={bestFunding ? `${bestFunding.ticker}・7日中央値の年率` : "7日中央値の年率"}
            body="現物を持ったまま同じ量の無期限先物をショートすると、価格変動をほぼ打ち消しつつ、ファンディングがプラスの間はショート側が受け取れます（受け取りはUSDC）。"
            risk="ファンディングの反転・急変時の清算・手数料"
            href="#funding"
          />
          <StrategyCard
            no="③ 攻め"
            tag="DeFi"
            title="流動性提供・レンディング"
            value="準備中"
            valueNote="v1で追加予定"
            body="Helixの流動性報酬、Neptune（レンディング）、Hydro（リキッドステーキング）など。各プロトコルのAPIをつないで比較できるようにします。"
            risk="スマートコントラクト・価格変動・流動性"
          />
        </div>
      </section>

      {/* ① ステーキング詳細 */}
      <section id="staking" className="max-w-5xl mx-auto px-inj-lg pb-12">
        <div className="flex flex-wrap items-end justify-between gap-inj-md mb-inj-md">
          <div>
            <h2 className="font-marist text-2xl font-bold text-inj-snow">① ステーキング</h2>
            {staking.data && (
              <p className="text-label-sm text-inj-muted mt-1">
                インフレ率 {pct(staking.data.inflation, 1)}・ステーク率{" "}
                {pct(staking.data.bondedRatio, 1)}（{compact(staking.data.bondedInj)} /{" "}
                {compact(staking.data.supplyInj)} INJ）・コミュニティ税 {pct(staking.data.communityTax, 0)}
              </p>
            )}
          </div>
          <label className="flex items-center gap-2 text-label-sm text-inj-muted cursor-pointer">
            <input type="checkbox" checked={hideTop} onChange={(e) => setHideTop(e.target.checked)} />
            上位1/3（集中している側）を除く
          </label>
        </div>

        {staking.isLoading && <p className="text-inj-muted">読み込み中…</p>}
        {staking.error && <p className="text-inj-red">取得に失敗しました: {String(staking.error)}</p>}
        {staking.data && (
          <div className="card p-0 overflow-x-auto max-h-[480px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-inj-navy text-inj-muted text-left">
                <tr>
                  <th className="px-4 py-2">バリデーター</th>
                  <th className="px-4 py-2 text-right">手数料</th>
                  <th className="px-4 py-2 text-right">推定APR</th>
                  <th className="px-4 py-2 text-right">ステーク量</th>
                  <th className="px-4 py-2 text-right">シェア</th>
                </tr>
              </thead>
              <tbody>
                {validators.map((v) => (
                  <tr key={v.operator} className="border-t border-inj-border">
                    <td className="px-4 py-2 text-inj-snow">
                      {v.moniker}
                      {v.cumulativeShare - v.share < 1 / 3 && (
                        <span className="ml-2 text-label-sm text-inj-amber">上位1/3</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right font-mono">{pct(v.commission, 1)}</td>
                    <td className="px-4 py-2 text-right font-mono text-inj-lime">{pct(v.netApr)}</td>
                    <td className="px-4 py-2 text-right font-mono">{compact(v.tokens)}</td>
                    <td className="px-4 py-2 text-right font-mono">{pct(v.share)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-label-sm text-inj-muted mt-2">
          推定APR = 年間発行量 ×（1 − コミュニティ税）÷ ステーク量 ×（1 − 手数料）。
          手数料0%は一時的なことがあり、稼働率（ブロック署名の欠け）はv0では見ていません。
        </p>
      </section>

      {/* ② ファンディング詳細 */}
      <section id="funding" className="max-w-5xl mx-auto px-inj-lg pb-12">
        <h2 className="font-marist text-2xl font-bold text-inj-snow">② Helix ファンディング</h2>
        <p className="text-label-sm text-inj-muted mt-1 mb-inj-md">
          24時間出来高の上位15市場。プラス＝ロングがショートに支払う（ショート側が受け取る）。
          7日中央値の高い順。
        </p>

        {funding.isLoading && <p className="text-inj-muted">読み込み中…（過去7日分を取得しています）</p>}
        {funding.error && <p className="text-inj-red">取得に失敗しました: {String(funding.error)}</p>}
        {funding.data && (
          <div className="card p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-inj-navy text-inj-muted text-left">
                <tr>
                  <th className="px-4 py-2">市場</th>
                  <th className="px-4 py-2 text-right">24h出来高</th>
                  <th className="px-4 py-2 text-right">直近（年率）</th>
                  <th className="px-4 py-2 text-right">7日中央値（年率）</th>
                  <th className="px-4 py-2 text-right">7日のプラス率</th>
                </tr>
              </thead>
              <tbody>
                {fundingSorted.map((f) => {
                  const last = annualizeHourly(f.lastHourly);
                  const avg = f.avg7dHourly != null ? annualizeHourly(f.avg7dHourly) : null;
                  return (
                    <tr key={f.marketId} className="border-t border-inj-border">
                      <td className="px-4 py-2 text-inj-snow">{f.ticker}</td>
                      <td className="px-4 py-2 text-right font-mono">${compact(f.volume24h)}</td>
                      <td className={`px-4 py-2 text-right font-mono ${last >= 0 ? "text-inj-green" : "text-inj-red"}`}>
                        {signedPct(last, 1)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono ${
                          avg == null ? "text-inj-muted" : avg >= 0 ? "text-inj-lime" : "text-inj-red"
                        }`}
                      >
                        {avg == null ? "—" : signedPct(avg, 1)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        {f.positiveRatio7d == null ? "—" : pct(f.positiveRatio7d, 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-label-sm text-inj-muted mt-2">
          年率 = 1時間あたりの率 × 24 × 365（複利なし）。ファンディングには常に約3.65%（年率）の金利分が含まれます。上の②のカードは「7日のうち70%以上がプラス」かつ「24h出来高$1M以上」の市場から選んでいます。出来高の小さい市場は値が極端になりやすく、実際に建てると価格が滑ります。
          取引手数料・スプレッド・借入コストは含みません。
        </p>
      </section>

      {/* 注意書き */}
      <section className="max-w-5xl mx-auto px-inj-lg pb-24">
        <div className="card-outline text-label-sm text-inj-muted leading-relaxed">
          このページは学習・情報整理のためのもので、投資助言や特定の取引の推奨ではありません。
          表示している利回りは過去と現在のデータからの推定で、将来の収益を保証するものではありません。
          実際に取引する場合はご自身で確認・判断してください。
        </div>
      </section>
    </div>
  );
}
