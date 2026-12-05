"use client";
import { useState } from "react";
import { ConnectButton } from "./connectButton";
import { CreateDOB } from "./createDOB";
import { NftList } from "./nftList";

export function Marketplace() {
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              HoangAnh DOB DEX
            </h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              On-Chain DEX Lock
            </span>
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              Zero Escrow Key
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Trustless Spore DOB Exchange on CKB Testnet — Single-Transaction Atomic Swaps via @nervina-labs/ckb-dex
          </p>
        </div>
        <ConnectButton />
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-slate-900">1. Mint Spore DOB</h2>
        <CreateDOB onCreated={refresh} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-slate-900">2. My DOBs</h2>
        <NftList mode="mine" refreshKey={refreshKey} onChanged={refresh} />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            3. Live On-Chain DEX Orderbook
          </h2>
          <button
            onClick={refresh}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Refresh Orders
          </button>
        </div>
        <NftList mode="market" refreshKey={refreshKey} onChanged={refresh} />
      </section>
    </main>
  );
}
