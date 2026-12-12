import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  DeploymentInfo,
  EXPLORER_TX_URL,
  getSecret,
  getSigner,
  LockedCellInfo,
} from "./config.js";

async function main() {
  const deployPath = path.resolve(process.cwd(), "deployment.json");
  if (!fs.existsSync(deployPath)) {
    throw new Error("deployment.json not found. Run 'npm run deploy' first.");
  }

  const deployment = JSON.parse(
    fs.readFileSync(deployPath, "utf8")
  ) as DeploymentInfo;
  const { client, signer } = getSigner();
  const secret = getSecret();
  const lockAmountCkb = process.env.LOCK_AMOUNT_CKB?.trim() || "100";

  const expectedHash = ccc.hashCkb(ccc.bytesFrom(secret, "utf8"));
  const hashLockScript = ccc.Script.from({
    codeHash: deployment.codeHash,
    hashType: deployment.hashType,
    args: expectedHash,
  });

  console.log("=== Lock CKB into hoanganh-hashlock on CKB Testnet ===");
  console.log("Amount        :", lockAmountCkb, "CKB");
  console.log("Secret        :", secret);
  console.log("Expected Hash :", expectedHash);
  console.log("Lock CodeHash :", deployment.codeHash);

  const tx = ccc.Transaction.from({
    outputs: [
      {
        capacity: ccc.fixedPointFrom(lockAmountCkb),
        lock: hashLockScript,
      },
    ],
    outputsData: ["0x"],
  });

  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);

  const txHash = await signer.sendTransaction(tx);
  console.log("Lock Tx Hash  :", txHash);
  console.log("Explorer      :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);

  const locked: LockedCellInfo = {
    lockTxHash: txHash,
    outPoint: { txHash, index: 0 },
    capacityCkb: lockAmountCkb,
    expectedHash,
    codeHash: deployment.codeHash,
    hashType: deployment.hashType,
  };

  const outPath = path.resolve(process.cwd(), "locked-cell.json");
  fs.writeFileSync(outPath, JSON.stringify(locked, null, 2));
  console.log("Locked cell confirmed! Saved to:", outPath);
  process.exit(0);
}

main().catch((err) => {
  console.error("Lock failed:", err);
  process.exit(1);
});
