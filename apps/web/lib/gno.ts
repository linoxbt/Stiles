// Read-only chain access: vm/qeval and vm/qrender over Tendermint JSON-RPC.
import { config } from "./config";
import { gnoString, parseString } from "./qeval";
import type { RealmListItem, RunView, Summary } from "./types";

export class ChainError extends Error {}

async function abciQuery(path: string, data: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(config.rpc, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "abci_query",
        params: { path, data: Buffer.from(data).toString("base64") },
      }),
      cache: "no-store",
    });
  } catch (e) {
    throw new ChainError("RPC unreachable at " + config.rpc);
  }
  const body = await res.json();
  const base = body?.result?.response?.ResponseBase;
  if (!base) throw new ChainError("bad RPC response");
  if (base.Error) {
    const log: string = base.Log || JSON.stringify(base.Error);
    throw new ChainError(log.split("\n")[0]);
  }
  return Buffer.from(base.Data ?? "", "base64").toString("utf8");
}

/** Evaluates expr inside the Stiles realm, e.g. StatusOf(`path`). */
export function qeval(expr: string, pkg = config.stiles): Promise<string> {
  return abciQuery("vm/qeval", pkg + "." + expr);
}

export async function qevalString(expr: string, pkg = config.stiles): Promise<string> {
  return parseString(await qeval(expr, pkg));
}

export function qrender(pkg: string, args = ""): Promise<string> {
  return abciQuery("vm/qrender", pkg + ":" + args);
}

export async function realms(): Promise<RealmListItem[]> {
  return JSON.parse(await qevalString("RealmsJSON()"));
}

export async function summary(path: string): Promise<Summary> {
  return JSON.parse(await qevalString("SummaryJSON(" + gnoString(path) + ")"));
}

export async function run(id: string): Promise<RunView | null> {
  return JSON.parse(await qevalString("RunJSON(" + gnoString(id) + ")"));
}

export async function simulate(path: string, scenario: string): Promise<string> {
  return qevalString("Simulate(" + gnoString(path) + ", " + gnoString(scenario) + ")");
}
