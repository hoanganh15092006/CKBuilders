import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  DeploymentInfo,
  encodeUdtAmount,
  EXPLORER_TX_URL,
  getSigner,
  TokenCellInfo,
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
  const ownerAddr = await signer.getRecommendedAddressObj();
  const ownerLockHash = ownerAddr.script.hash();

  const amountWhole = BigInt(process.env.MINT_AMOUNT_HAT?.trim() || "1000");
  const udtData = encodeUdtAmount(amountWhole);

  console.log("=== Mint HoangAnh SSRI Token (HAT) on CKB Testnet ===");
  console.log("Owner          :", ownerAddr.toString());
  console.log("Owner LockHash :", ownerLockHash);
  console.log("Mint Amount    :", `${amountWhole.toString()} HAT (decimals=8)`);
  console.log("UDT Data Hex   :", ccc.hexFrom(udtData));

  const tx = ccc.Transaction.from({
    cellDeps: [
      {
        outPoint: deployment.outPoint,
        depType: "code",
      },
    ],
    outputs: [
      {
        capacity: ccc.fixedPointFrom(160),
        lock: ownerAddr.script,
        type: {
          codeHash: deployment.codeHash,
          hashType: deployment.hashType,
          args: ownerLockHash,
        },
      },
    ],
    outputsData: [udtData],
  });

  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);

  const txHash = await signer.sendTransaction(tx);
  console.log("Mint Tx Hash   :", txHash);
  console.log("Explorer       :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);

  const info: TokenCellInfo = {
    txHash,
    outPoint: { txHash, index: 0 },
    ownerLockHash,
    amountWholeHat: amountWhole.toString(),
    capacityCkb: "160",
  };
  const outPath = path.resolve(process.cwd(), "token-cell.json");
  fs.writeFileSync(outPath, JSON.stringify(info, null, 2));
  console.log("Mint confirmed on CKB Testnet! Saved to:", outPath);
  process.exit(0);
}

main().catch((err) => {
  console.error("Mint failed:", err);
  process.exit(1);
});
