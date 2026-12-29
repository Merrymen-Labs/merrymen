/**
 * The copy of Robinhood Chain that a rehearsal trades on. Hardhat is the one of contracts/; its own settings there
 * stay as they are. Everything comes from main.ts: the source to copy, the block, the one key it may pay with.
 */
const { REHEARSE_SOURCE, REHEARSE_BLOCK, REHEARSE_PAYER, REHEARSE_FOLDER } = process.env;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(REHEARSE_SOURCE ?? "")) throw new Error("The copy is started by worker/rehearse/main.ts only.");

// Hardhat hangs a record of every step of every read on a small object, so the collector sees no need to come: a few
// quotes in thin pools held 4 GB. Asked for, it comes and frees them.
require("node:v8").setFlagsFromString("--expose-gc");
setInterval(require("node:vm").runInNewContext("gc"), 150).unref();

// Whatever ends the rehearsal ends the copy too.
const parent = process.ppid;
setInterval(() => { if (process.ppid !== parent) process.exit(); }, 1_000).unref();

module.exports = {
  solidity: "0.8.28",
  paths: { root: REHEARSE_FOLDER, cache: `${REHEARSE_FOLDER}/cache`, artifacts: `${REHEARSE_FOLDER}/artifacts` },
  networks: {
    hardhat: {
      chainId: 4663,
      hardfork: "prague",
      chains: { 4663: { hardforkHistory: { cancun: 0 } } },
      forking: { url: REHEARSE_SOURCE, blockNumber: Number(REHEARSE_BLOCK) },
      accounts: [{ privateKey: REHEARSE_PAYER, balance: "1000000000000000000000" }],
      // main.ts makes a block a second, at the network fee of the real chain. Here blocks come with a trade only.
      mining: { auto: true, interval: 0 },
      // Also what a read may use, and each step of it is recorded: more would fill the memory.
      blockGasLimit: 30_000_000,
      loggingEnabled: false,
    },
  },
};
