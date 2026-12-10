// T-W-1: the signing flow in a real browser, against a local chain.
//
// Adena itself is replaced by a stand-in injected as window.adena (a browser
// extension can't be driven headless). The stand-in answers like Adena does
// (AddEstablish, GetAccount, DoContract) and, on success, hands the exact
// transaction the app built to `gnokey maketx call`, which signs it with a
// local test key and broadcasts it. So the message, gas and fee are checked
// by the chain itself; only the wallet's approval popup is not exercised.
// A real Adena check in a desktop browser is still a manual step.
//
//   BASE=http://localhost:3100 STILES=gno.land/r/stilesdev/stiles \
//   REALM=gno.land/r/stilesdev/tavernpoints/v1 KEYS_HOME=<keybase with test1> \
//   CHAIN_ID=dev RPC=127.0.0.1:26657 node tests/wallet.e2e.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const env = (k, d) => process.env[k] ?? d;
const BASE = env("BASE", "http://localhost:3100");
const STILES = env("STILES", "gno.land/r/stilesdev/stiles");
const REALM = env("REALM", "gno.land/r/stilesdev/tavernpoints/v1");
const CHAIN_ID = env("CHAIN_ID", "dev");
const RPC = env("RPC", "127.0.0.1:26657");
const KEY = env("KEY", "test1");
const KEYS_HOME = process.env.KEYS_HOME;
const ADDRESS = env("ADDRESS", "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"); // test1

/** Signs and broadcasts one /vm.m_call with gnokey; answers like Adena. */
function broadcast(tx) {
  const m = tx.messages[0];
  assert.equal(m.type, "/vm.m_call");
  const args = ["maketx", "call", "-pkgpath", m.value.pkg_path, "-func", m.value.func,
    ...m.value.args.flatMap((a) => ["-args", a]),
    "-gas-wanted", String(tx.gasWanted), "-gas-fee", tx.gasFee + "ugnot",
    "-broadcast", "-chainid", CHAIN_ID, "-remote", RPC, "-insecure-password-stdin"];
  if (KEYS_HOME) args.push("-home", KEYS_HOME);
  args.push(KEY);
  return new Promise((resolve) => {
    const p = execFile("gnokey", args, { timeout: 60_000 }, (err, stdout, stderr) => {
      const out = String(stdout);
      if (err) {
        resolve({ status: "success", data: { deliverTx: { ResponseBase: { Error: { "@type": "x" }, Log: String(stderr) + out } } } });
        return;
      }
      const ret = out.split("OK!")[0];
      resolve({
        status: "success",
        data: {
          hash: out.match(/TX HASH:\s*(\S+)/)?.[1],
          height: out.match(/HEIGHT:\s*(\d+)/)?.[1],
          deliverTx: {
            ResponseBase: { Data: Buffer.from(ret).toString("base64"), Error: null, Log: "" },
            GasUsed: out.match(/GAS USED:\s*(\d+)/)?.[1],
            GasWanted: out.match(/GAS WANTED:\s*(\d+)/)?.[1],
          },
        },
      });
    });
    p.stdin.end("\n"); // test keys have an empty password
  });
}

/** Opens the tests page with a stand-in wallet in the given mode. */
async function open(browser, mode) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const sent = [];
  await page.exposeFunction("__broadcast", async (tx) => { sent.push(tx); return broadcast(tx); });
  if (mode !== "none") {
    await page.addInitScript(({ mode, address, chainId }) => {
      let connected = mode !== "disconnected-reject";
      window.adena = {
        async AddEstablish() {
          if (mode === "disconnected-reject") return { code: 4000, status: "failure", type: "CONNECTION_REJECTED", message: "User rejected the connection" };
          connected = true;
          return { code: 0, status: "success", type: "CONNECTION_SUCCESS", message: "" };
        },
        async GetAccount() {
          if (!connected) return { code: 1000, status: "failure", type: "NOT_CONNECTED", message: "" };
          return { status: "success", data: { address, chainId: mode === "wrong-chain" ? "test5" : chainId } };
        },
        async DoContract(tx) {
          if (mode === "reject") return { code: 4000, status: "failure", type: "TRANSACTION_REJECTED", message: "The transaction has been rejected by the user." };
          return window.__broadcast(tx);
        },
      };
    }, { mode, address: ADDRESS, chainId: CHAIN_ID });
  }
  await page.goto(`${BASE}/r/${REALM}/-/tests`, { waitUntil: "networkidle" });
  return { ctx, page, sent, errors };
}

/** Types a scenario, previews it, and presses the on-chain button. */
async function previewAndSign(page, scenario) {
  await page.fill("#scenario-text", scenario);
  await page.getByRole("button", { name: "Simulate, free" }).click();
  await page.getByRole("button", { name: "Run it on-chain" }).waitFor();
  await page.getByRole("button", { name: "Run it on-chain" }).click();
}

const unique = () => "alice quest w" + Date.now().toString(36);

test("T-W-1: wallet states, rejection, and a real broadcast", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());

  await t.test("no wallet: explains and shows the gnokey command", async () => {
    const { ctx, page, errors } = await open(browser, "none");
    await previewAndSign(page, unique());
    await page.getByRole("alert").filter({ hasText: "No Adena wallet found" }).waitFor();
    const cmd = await page.locator("pre.code").last().textContent();
    assert.match(cmd, /gnokey maketx call -pkgpath \S+ -func Run -args \S+ -args 'alice quest w[a-z0-9]+' -gas-wanted 150000000 -gas-fee 150000ugnot/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test("wrong chain: asks to switch and sends nothing", async () => {
    const { ctx, page, sent, errors } = await open(browser, "wrong-chain");
    await previewAndSign(page, unique());
    await page.getByRole("alert").filter({ hasText: `Adena is on test5; switch it to ${CHAIN_ID}` }).waitFor();
    assert.equal(sent.length, 0);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test("connection refused: says so and sends nothing", async () => {
    const { ctx, page, sent, errors } = await open(browser, "disconnected-reject");
    await previewAndSign(page, unique());
    await page.getByRole("alert").filter({ hasText: "Adena didn't connect: User rejected the connection" }).waitFor();
    assert.equal(sent.length, 0);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test("signature rejected: not included, button usable again", async () => {
    const { ctx, page, errors } = await open(browser, "reject");
    await previewAndSign(page, unique());
    await page.getByText("Not included: The signature was rejected in the wallet.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Run it on-chain" }).isEnabled(), true);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test("signed: the chain accepts the app's transaction and the run page opens", async () => {
    const { ctx, page, sent, errors } = await open(browser, "connected");
    const scenario = unique();
    await previewAndSign(page, scenario);
    await page.waitForURL(/\/runs\/run-\d+$/, { timeout: 90_000 });
    assert.equal(sent.length, 1);
    const v = sent[0].messages[0].value;
    assert.deepEqual({ caller: v.caller, pkg: v.pkg_path, func: v.func, args: v.args, send: v.send, max_deposit: v.max_deposit },
      { caller: ADDRESS, pkg: STILES, func: "Run", args: [REALM, scenario], send: "", max_deposit: "" });
    assert.equal(sent[0].gasWanted, 150_000_000);
    assert.equal(sent[0].gasFee, 150_000);
    await page.getByRole("heading", { level: 1 }).filter({ hasText: /^run-\d+$/ }).waitFor();
    await page.getByText(scenario).first().waitFor();
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test("same scenario again: the chain's refusal reads plainly", async () => {
    const { ctx, page, errors } = await open(browser, "connected");
    await previewAndSign(page, "attacker quest q1; attacker quest q2; attacker claim 100; attacker claim 100");
    await page.getByText(/Not included: This scenario already ran under the active rules/).waitFor({ timeout: 90_000 });
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
