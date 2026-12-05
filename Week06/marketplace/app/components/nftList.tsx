"use client";
import { ccc } from "@ckb-ccc/connector-react";
import { useEffect, useState } from "react";
import type { Nft } from "@/app/services/nftService";
import { BuyDOB } from "./buyDOB";
import { SellDOB } from "./sellDOB";
import { useAddress } from "./useAddress";

export function NftList({
  mode,
  refreshKey,
  onChanged,
}: {
  mode: "market" | "mine";
  refreshKey: number;
  onChanged: () => void;
}) {
  const address = useAddress();
  const query =
    mode === "market" ? "status=listed" : `owner=${encodeURIComponent(address)}`;
  const requestKey = `${query}#${refreshKey}`;
  const [result, setResult] = useState<{ key: string; nfts: Nft[] }>({
    key: "",
    nfts: [],
  });

  useEffect(() => {
    if (mode === "mine" && !address) return;
    let cancelled = false;
    fetch(`/api/nfts?${query}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setResult({ key: requestKey, nfts: Array.isArray(data) ? data : [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mode, address, query, requestKey]);

  const nfts = result.nfts;

  if (mode === "mine" && !address) {
    return (
      <p className="text-sm text-slate-500">
        Connect your wallet to view and manage your DOBs.
      </p>
    );
  }
  if (result.key !== requestKey && nfts.length === 0) {
    return <p className="text-sm text-slate-500">Loading on-chain DOBs...</p>;
  }
  if (nfts.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        {mode === "market"
          ? "No active DEX orders yet. List a DOB to create the first order."
          : "You do not have any indexed DOBs yet."}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {nfts.map((nft) => (
        <div
          key={nft.id}
          className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs transition hover:border-emerald-300"
        >
          <div className="relative overflow-hidden rounded-lg bg-slate-100">
            <img
              src={`/api/nfts/${nft.id}/file`}
              alt={nft.name}
              className="h-44 w-full object-contain"
            />
            <span
              className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                nft.status === "listed"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-800/80 text-white"
              }`}
            >
              {nft.status === "listed" ? "DEX Locked" : "Owned"}
            </span>
          </div>

          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-slate-900">{nft.name}</p>
            {nft.price && (
              <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                {ccc.fixedPointToString(BigInt(nft.price))} CKB
              </span>
            )}
          </div>

          <p
            className="truncate font-mono text-[11px] text-slate-500"
            title={nft.sporeId}
          >
            Spore: {nft.sporeId}
          </p>
          <p
            className="truncate font-mono text-[11px] text-slate-500"
            title={nft.owner}
          >
            Owner: {nft.owner}
          </p>

          {mode === "market" ? (
            <BuyDOB nft={nft} onDone={onChanged} />
          ) : (
            <SellDOB nft={nft} onDone={onChanged} />
          )}
        </div>
      ))}
    </div>
  );
}
