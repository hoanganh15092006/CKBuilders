"use client";
import { ccc } from "@ckb-ccc/connector-react";
import { useState } from "react";
import { useAddress } from "./useAddress";

const MAX_SIZE = 1024 * 1024;

export function CreateDOB({ onCreated }: { onCreated?: () => void }) {
  const signer = ccc.useSigner();
  const address = useAddress();
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  if (!signer) {
    return (
      <p className="text-sm text-slate-500">
        Connect your CKB wallet to mint a new Spore DOB on-chain.
      </p>
    );
  }

  const create = async () => {
    if (!file || !name.trim() || !address) return;
    if (file.size > MAX_SIZE) {
      setStatus("File must be at most 1000KB");
      return;
    }
    setBusy(true);
    try {
      setStatus("Building Spore mint transaction...");
      const content = new Uint8Array(await file.arrayBuffer());
      const { tx, id } = await ccc.spore.createSpore({
        signer,
        data: { contentType: file.type || "application/octet-stream", content },
      });
      await tx.completeFeeBy(signer);
      const txHash = await signer.sendTransaction(tx);

      setStatus("Waiting for CKB Testnet confirmation...");
      await signer.client.waitTransaction(txHash);

      setStatus("Verifying on-chain & indexing DOB...");
      const body = new FormData();
      body.append("file", file);
      body.append("name", name.trim());
      body.append("owner", address);
      body.append("sporeId", id);
      body.append("mintTx", txHash);
      const res = await fetch("/api/nfts", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save DOB");

      setStatus(`Minted successfully! Spore ID: ${id.slice(0, 14)}...`);
      setName("");
      setFile(null);
      onCreated?.();
    } catch (e) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex max-w-lg flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-slate-600">DOB Name</label>
        <input
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          placeholder="e.g. HoangAnh Genesis #06"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-slate-600">
          On-Chain Image (keep under 30 KB for low capacity cost)
        </label>
        <input
          type="file"
          accept="image/*"
          className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>
      <button
        onClick={create}
        disabled={busy || !file || !name.trim()}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
      >
        {busy ? "Minting on CKB..." : "Mint Spore DOB"}
      </button>
      {status && <p className="text-xs font-medium text-slate-700">{status}</p>}
    </div>
  );
}
