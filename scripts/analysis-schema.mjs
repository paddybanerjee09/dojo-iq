import { z } from "zod";
import * as contract from "../src/features/workspace/analysis/contract.ts";

const keys = ["mode", "config", "correct", "reprocess", "optIn", "frame", "job", "report", "media"];
process.stdout.write(JSON.stringify(Object.fromEntries(
  keys.map((key) => [key, z.toJSONSchema(contract[key], { reused: "ref" })]),
)));
