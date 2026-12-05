"use client";
import { ccc } from "@ckb-ccc/connector-react";
import { useEffect, useState } from "react";

export function ConnectButton() {
  const { open, disconnect, wallet, signerInfo } = ccc.useCcc();
  const signer = ccc.useSigner();
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("0");

  useEffect(() => {
    if (!signer) return;
    let cancelled = false;
    (async () => {
      const [addr, bal] = await Promise.all([
        signer.getRecommendedAddress(),
        signer.getBalance(),
      ]);
      if (cancelled) return;
      setAddress(addr);
      setBalance(ccc.fixedPointToString(bal));
    })();
    return () => {
      cancelled = true;
    };
  }, [signer]);

  return signerInfo ? (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-xs">
      <span
        className="max-w-[180px] truncate font-mono text-xs text-slate-600"
        title={address}
      >
        {address}
      </span>
      <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
        {balance} CKB
      </span>
      <button
        onClick={disconnect}
        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
      >
        Disconnect {wallet?.name}
      </button>
    </div>
  ) : (
    <button
      onClick={open}
      className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
    >
      Connect Wallet
    </button>
  );
}
