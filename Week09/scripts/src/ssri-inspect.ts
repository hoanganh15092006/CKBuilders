import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  DeploymentInfo,
  ssriMethodPathHex,
  TYPE_ID_CODE_HASH,
} from "./config.js";

async function main() {
  const deployPath = path.resolve(process.cwd(), "deployment.json");
  if (!fs.existsSync(deployPath)) {
    throw new Error("deployment.json not found. Run 'npm run deploy' first.");
  }
  const deployment = JSON.parse(
    fs.readFileSync(deployPath, "utf8")
  ) as DeploymentInfo;

  const client = new ccc.ClientPublicTestnet();
  const typeIdScript = ccc.Script.from({
    codeHash: TYPE_ID_CODE_HASH,
    hashType: "type",
    args: deployment.typeIdArgs,
  });

  const liveCell = await client.findSingletonCellByType(typeIdScript, false);
  if (!liveCell) {
    throw new Error("Deployed SSRI contract cell not found on CKB Testnet");
  }

  const onChainBytes = ccc.bytesFrom(liveCell.outputData).length;
  console.log("=== Live On-Chain SSRI Contract Verification (CKB Testnet) ===");
  console.log("Contract Name  :", deployment.contractName);
  console.log("Live OutPoint  :", `${liveCell.outPoint.txHash}:${liveCell.outPoint.index}`);
  console.log("Code Hash      :", deployment.codeHash);
  console.log("On-Chain Size  :", `${onChainBytes} bytes`);
  console.log("");
  console.log("=== Exposed SSRI Method Paths (Blake2b-256 LE 8 bytes) ===");

  const methods = [
    "SSRI.version",
    "SSRI.get_methods",
    "SSRI.has_methods",
    "UDT.name",
    "UDT.symbol",
    "UDT.decimals",
    "UDT.icon",
  ];
  for (const m of methods) {
    console.log(`  ${m.padEnd(18)} => ${ssriMethodPathHex(m)}`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("SSRI inspect failed:", err);
  process.exit(1);
});
