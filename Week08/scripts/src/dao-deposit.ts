import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import { EXPLORER_TX_URL, getSigner } from "./config.js";

async function main() {
  const { client, signer } = getSigner();
  const depositorAddr = await signer.getRecommendedAddressObj();
  const amountCkb = process.env.DAO_DEPOSIT_CKB?.trim() || "102";

  const daoTypeScript = await ccc.Script.fromKnownScript(
    client,
    ccc.KnownScript.NervosDao,
    "0x"
  );

  console.log("=== Nervos DAO Deposit on CKB Testnet ===");
  console.log("Depositor     :", depositorAddr.toString());
  console.log("Deposit Amount:", amountCkb, "CKB");
  console.log("DAO CodeHash  :", daoTypeScript.codeHash);

  const tx = ccc.Transaction.from({
    outputs: [
      {
        capacity: ccc.fixedPointFrom(amountCkb),
        lock: depositorAddr.script,
        type: daoTypeScript,
      },
    ],
    outputsData: ["0x0000000000000000"],
  });

  await tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.NervosDao);
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);

  const txHash = await signer.sendTransaction(tx);
  console.log("DAO Deposit Tx:", txHash);
  console.log("Explorer      :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);

  const outPath = path.resolve(process.cwd(), "dao-deposit.json");
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        network: "testnet",
        depositor: depositorAddr.toString(),
        amountCkb,
        daoDepositTxHash: txHash,
        outPoint: { txHash, index: 0 },
        daoTypeScript: {
          codeHash: daoTypeScript.codeHash,
          hashType: daoTypeScript.hashType,
          args: daoTypeScript.args,
        },
      },
      null,
      2
    )
  );
  console.log("Nervos DAO deposit confirmed! Saved to:", outPath);
  process.exit(0);
}

main().catch((err) => {
  console.error("Nervos DAO deposit failed:", err);
  process.exit(1);
});
