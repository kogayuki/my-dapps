import { Link } from "react-router-dom";
import { ConnectWallet } from "@/components/ConnectWallet";
import { useWallet } from "@/hooks/useWallet";

const features = [
  {
    tag: "Vault",
    title: "USDCを預ける・引き出す",
    desc: "Injective EVMテストネットでUSDCの入出金を試せます。コントラクトはデプロイ済み。",
  },
  {
    tag: "AI",
    title: "AIから操作する（MCP）",
    desc: "MCPサーバー経由でAIアシスタントとInjectiveをつなぎ、自然言語でオンチェーン操作を試します。",
  },
  {
    tag: "Frontend",
    title: "React + wagmi v2",
    desc: "Vite・React 18・TypeScript・Tailwind CSS。Injective EVMテストネット向けに設定済み。",
  },
  {
    tag: "Contracts",
    title: "自作コントラクトへ",
    desc: "Hardhatでデプロイ・テストまで。次はここに自分のSolidityコントラクトを載せていきます。",
  },
];

export function Home() {
  const { isConnected } = useWallet();

  return (
    <div className="min-h-screen bg-inj-dark">
      {/* Nav */}
      <nav className="border-b border-inj-border bg-inj-midnight/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-inj-lg h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/logo.jpg" alt="Logo" className="h-8 w-8 rounded-full object-cover" />
            <span className="font-marist font-bold text-inj-snow text-lg tracking-tight">
              Yuki's Injective Lab
            </span>
          </div>
          <ConnectWallet />
        </div>
      </nav>

      {/* Hero */}
      <section className="bg-gradient-to-br from-inj-midnight via-inj-dark to-inj-dark border-b border-inj-border">
        <div className="max-w-5xl mx-auto px-inj-lg py-24 md:py-32">
          <img src="/logo.jpg" alt="Yuki's Injective Lab ロゴ" className="h-20 w-20 rounded-2xl object-cover mb-inj-lg shadow-lg" />
          <span className="tag-builder mb-inj-lg inline-flex">
            ⚡ テストネットで稼働中
          </span>
          <h1 className="font-marist text-display font-bold text-inj-snow leading-[1.1] mb-inj-lg max-w-2xl">
            Injectiveで、<br />
            つくって試す。
          </h1>
          <p className="font-marist text-body-md text-inj-muted max-w-xl mb-inj-xl">
            Injectiveを「触って理解する」ための自分用の実験場です。
            ウォレットをつなぐと、USDC Vaultの入出金やAI連携をテストネットで試せます。
          </p>
          <div className="flex flex-wrap gap-inj-sm items-center">
            {!isConnected ? (
              <ConnectWallet />
            ) : (
              <Link to="/dashboard" className="btn-primary">
                ダッシュボードを開く →
              </Link>
            )}
            <Link
              to="/yield"
              className="px-inj-md py-inj-sm rounded-inj-md font-marist text-body-md font-medium
                         border border-inj-lime/40 text-inj-lime hover:bg-inj-lime/10 transition-colors"
            >
              INJ利回りボード
            </Link>
            <a
              href="https://github.com/kogayuki/my-dapps"
              target="_blank"
              rel="noopener noreferrer"
              className="px-inj-md py-inj-sm rounded-inj-md font-marist text-body-md font-medium
                         border border-inj-border text-inj-muted
                         hover:border-inj-ocean/60 hover:text-inj-snow transition-colors"
            >
              GitHubで見る
            </a>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-inj-lg py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-inj-md">
          {features.map((f) => (
            <div key={f.title} className="card hover:border-inj-ocean/40 transition-colors">
              <span className="tag-builder mb-inj-md inline-flex">
                {f.tag}
              </span>
              <h3 className="font-marist text-lg font-bold text-inj-snow mb-2">
                {f.title}
              </h3>
              <p className="font-marist text-body-md text-inj-muted leading-relaxed">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Start */}
      <section className="max-w-5xl mx-auto px-inj-lg pb-24">
        <h2 className="font-marist text-2xl font-bold text-inj-snow mb-inj-lg">
          手元で動かす
        </h2>
        <div className="bg-inj-midnight border border-inj-border rounded-inj-md p-inj-xl overflow-x-auto">
          <pre className="font-mono text-sm text-inj-snow space-y-1">
            <div><span className="text-inj-muted"># 1. リポジトリを取得</span></div>
            <div>git clone https://github.com/kogayuki/my-dapps &amp;&amp; <span className="text-inj-ocean">cd</span> my-dapps/frontend</div>
            <div className="mt-3"><span className="text-inj-muted"># 2. インストールして起動（コントラクトのデプロイは不要）</span></div>
            <div>npm install &amp;&amp; npm run dev</div>
            <div className="mt-3 text-inj-lime"># ✅ Vaultコントラクトはテストネットにデプロイ済み</div>
          </pre>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-inj-border">
        <div className="max-w-5xl mx-auto px-inj-lg h-14 flex items-center justify-between">
          <span className="font-whyte text-label-sm text-inj-muted">
            Yuki · テンプレート: MIT © Chuhan Jin
          </span>
          <div className="flex items-center gap-inj-lg">
            {[
              { label: "ドキュメント", href: "https://docs.injective.network/" },
              { label: "エクスプローラー", href: "https://testnet.blockscout.injective.network/" },
              { label: "MCP", href: "https://github.com/InjectiveLabs/mcp-server" },
            ].map((l) => (
              <a
                key={l.label}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-whyte text-label-sm text-inj-muted hover:text-inj-snow transition-colors"
              >
                {l.label}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
