"use client";
import { ccc } from "@ckb-ccc/connector-react";
import { useState } from "react";
import { requestTx, signAndSend, syncUntil } from "@/app/lib/dexClient";
import type { Nft } from "@/app/services/nftService";
import { useAddress } from "./useAddress";

export function SellDOB({ nft, onDone }: { nft: Nft; onDone: () => void }) {
  const signer = ccc.useSigner();
  const address = useAddress();
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const list = async () => {
    if (!signer || !address || !price.trim()) return;
    setBusy(true);
    try {
      setStatus("Building DEX order transaction...");
      const { rawTx } = await requestTx(nft.id, "list", {
        seller: address,
        priceCkb: price.trim(),
      });

      setStatus("Sign DEX listing in your wallet...");
      await signAndSend(signer, rawTx);

      setStatus("Syncing on-chain DEX state...");
      await syncUntil(nft.id, "listed");

      setPrice("");
      setStatus("");
      onDone();
    } catch (e) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!signer || !address) return;
    setBusy(true);
    try {
      setStatus("Building DEX cancel transaction...");
      const { rawTx } = await requestTx(nft.id, "cancel", {
        seller: address,
      });

      setStatus("Sign cancellation in your wallet...");
      await signAndSend(signer, rawTx);

      setStatus("Syncing on-chain ownership...");
      await syncUntil(nft.id, "owned");

      setStatus("");
      onDone();
    } catch (e) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  if (nft.status === "listed") {
    return (
      <div className="flex flex-col gap-1.5">
        <button
          onClick={cancel}
          disabled={busy || !signer}
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
        >
          {busy ? "Cancelling..." : "Cancel DEX Order"}
        </button>
        {status && <p className="text-xs text-slate-600">{status}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <input
          className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500"
          placeholder="Price (CKB)"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <button
          onClick={list}
          disabled={busy || !signer || !price.trim()}
          className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {busy ? "Listing..." : "List on DEX"}
        </button>
      </div>
      {status && <p className="text-xs text-slate-600">{status}</p>}
    </div>
  );
}
