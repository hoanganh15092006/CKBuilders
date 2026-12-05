"use client";
import { ccc } from "@ckb-ccc/connector-react";
import { useState } from "react";
import { requestTx, signAndSend, syncUntil } from "@/app/lib/dexClient";
import type { Nft } from "@/app/services/nftService";
import { useAddress } from "./useAddress";

export function BuyDOB({ nft, onDone }: { nft: Nft; onDone: () => void }) {
  const signer = ccc.useSigner();
  const address = useAddress();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  if (!signer) {
    return <p className="text-xs text-slate-500">Connect wallet to buy atomically</p>;
  }
  if (address && address === nft.owner) {
    return (
      <span className="inline-block rounded-md bg-slate-100 px-2 py-1 text-center text-xs font-medium text-slate-600">
        Your DEX Listing
      </span>
    );
  }

  const buy = async () => {
    if (!address || !nft.price) return;
    setBusy(true);
    try {
      setStatus("Building atomic swap transaction...");
      const { rawTx } = await requestTx(nft.id, "buy", { buyer: address });

      setStatus("Sign atomic buy in your wallet...");
      await signAndSend(signer, rawTx);

      setStatus("Syncing on-chain transfer...");
      await syncUntil(nft.id, "owned");

      setStatus("");
      onDone();
    } catch (e) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const priceCkb = nft.price ? ccc.fixedPointToString(BigInt(nft.price)) : "0";

  return (
    <div className="flex flex-col gap-1.5">
      <button
        onClick={buy}
        disabled={busy}
        className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {busy ? "Swapping on-chain..." : `Atomic Buy • ${priceCkb} CKB`}
      </button>
      {status && <p className="text-xs text-slate-600">{status}</p>}
    </div>
  );
}
