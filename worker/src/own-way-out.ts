/**
 * HOW AN OWNER TAKES SOMETHING OUT THEMSELVES, named where the agent cannot
 * sell it for them.
 *
 * On the hosted service most owners were never given a key: what signs for them
 * is the wallet they sign in with, through “Take money out” (/withdraw), which
 * empties the agent's vault as well as its account. On their own machine it is
 * `merrymen recover` with the owner key. A sentence that names the wrong one
 * sends somebody looking for a key that does not exist.
 */
import { isHostedMode } from "../../packages/core/src/index";

export const ownWayOut = (hosted: boolean = isHostedMode()): string => (hosted ? "“Take money out” under Money in the app" : "`merrymen recover`");
