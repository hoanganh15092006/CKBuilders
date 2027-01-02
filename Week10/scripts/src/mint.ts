import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  buildXudtCapArgs,
  DeploymentInfo,
  encodeUdtAmount,
  EXPLORER_TX_URL,
  getOwnerSigner,
  getUserSigner,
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
  const { client, signer: ownerSigner } = getOwnerSigner();
  const { signer: userSigner } = getUserSigner();

  const ownerAddr = await ownerSigner.getRecommendedAddressObj();
  const userAddr = await userSigner.getRecommendedAddressObj();
  const ownerLockHash = ownerAddr.script.hash();

  const mintWhole = BigInt(process.env.MINT_AMOUNT_HAX?.trim() || "1000");
  const capWhole = BigInt(process.env.TRANSFER_CAP_HAX?.trim() || "500");
  const xudtArgs = buildXudtCapArgs(ownerLockHash, 1, capWhole);

  console.log("=== Owner Mint HAX (xUDT with 500 HAX Transfer Cap) to User ===");
  console.log("Owner          :", ownerAddr.toString());
  console.log("Recipient User :", userAddr.toString());
  console.log("Mint Amount    :", `${mintWhole} HAX (bypasses cap via Owner Mode)`);
  console.log("Transfer Cap   :", `${capWhole} HAX per output (flags=1)`);
  console.log("xUDT Args (52B):", xudtArgs);

  const tx = ccc.Transaction.from({
    cellDeps: [
      {
        outPoint: deployment.outPoint,
        depType: "code",
      },
    ],
    outputs: [
      {
        capacity: ccc.fixedPointFrom(180),
        lock: userAddr.script,
        type: {
          codeHash: deployment.codeHash,
          hashType: deployment.hashType,
          args: xudtArgs,
        },
      },
      {
        capacity: ccc.fixedPointFrom(600),
        lock: userAddr.script,
      },
    ],
    outputsData: [encodeUdtAmount(mintWhole), "0x"],
  });

  await tx.completeInputsByCapacity(ownerSigner);
  await tx.completeFeeBy(ownerSigner);

  const txHash = await ownerSigner.sendTransaction(tx);
  console.log("Mint Tx Hash   :", txHash);
  console.log("Explorer       :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);

  const info: TokenCellInfo = {
    txHash,
    outPoint: { txHash, index: 0 },
    xudtArgs,
    amountWholeHax: mintWhole.toString(),
    capWholeHax: capWhole.toString(),
    holderAddress: userAddr.toString(),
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
