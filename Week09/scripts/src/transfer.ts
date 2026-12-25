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
  const tokenPath = path.resolve(process.cwd(), "token-cell.json");
  if (!fs.existsSync(deployPath) || !fs.existsSync(tokenPath)) {
    throw new Error(
      "Missing deployment.json or token-cell.json. Run 'npm run deploy' and 'npm run mint' first."
    );
  }

  const deployment = JSON.parse(
    fs.readFileSync(deployPath, "utf8")
  ) as DeploymentInfo;
  const tokenCell = JSON.parse(
    fs.readFileSync(tokenPath, "utf8")
  ) as TokenCellInfo;

  const { client, signer } = getSigner();
  const senderAddr = await signer.getRecommendedAddressObj();

  const totalWhole = BigInt(tokenCell.amountWholeHat);
  const sendWhole = BigInt(process.env.TRANSFER_AMOUNT_HAT?.trim() || "400");
  const changeWhole = totalWhole - sendWhole;

  const tokenType = {
    codeHash: deployment.codeHash,
    hashType: deployment.hashType,
    args: tokenCell.ownerLockHash,
  };

  console.log("=== Transfer HoangAnh SSRI Token (HAT) on CKB Testnet ===");
  console.log("Input OutPoint :", `${tokenCell.outPoint.txHash}:${tokenCell.outPoint.index}`);
  console.log("Split Transfer :", `${totalWhole} HAT -> ${sendWhole} HAT + ${changeWhole} HAT`);

  const tx = ccc.Transaction.from({
    cellDeps: [
      {
        outPoint: deployment.outPoint,
        depType: "code",
      },
    ],
    inputs: [
      {
        previousOutput: tokenCell.outPoint,
      },
    ],
    outputs: [
      {
        capacity: ccc.fixedPointFrom(160),
        lock: senderAddr.script,
        type: tokenType,
      },
      {
        capacity: ccc.fixedPointFrom(160),
        lock: senderAddr.script,
        type: tokenType,
      },
    ],
    outputsData: [encodeUdtAmount(sendWhole), encodeUdtAmount(changeWhole)],
  });

  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);

  const txHash = await signer.sendTransaction(tx);
  console.log("Transfer Tx    :", txHash);
  console.log("Explorer       :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);
  console.log("SSRI Token transfer confirmed on CKB Testnet!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Transfer failed:", err);
  process.exit(1);
});
