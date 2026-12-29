/**
 * A POSTGRES THAT MISBEHAVES ON REQUEST, for tests of what happens when the
 * database goes away: just enough of the wire protocol (version 3) that the
 * real `pg` driver connects and gets its answers, and a switch to stop
 * answering, to never greet, or to drop every connection.
 *
 * It holds no data and parses no SQL. A statement is answered by what
 * `answer` returns for its text: a text in a column named `v`, a truth in a
 * column of the name given, or null for no row. What a real database answers
 * is tested against a real one, in the *.postgres.test.ts files.
 */
import { createServer, type Server, type Socket } from "node:net";

export type Answer = string | { name: string; is: boolean } | null;

export interface SilentPostgres {
  url: string;
  /** Every statement that arrived, in order, whether or not it was answered. */
  seen: string[];
  /** Connections open right now. */
  open(): number;
  /** Connections ever greeted. */
  greeted(): number;
  /** From now on: "answer" everything, take statements and say nothing ("mute"), or do not even greet ("deaf"). */
  mode: "answer" | "mute" | "deaf";
  /** One value per statement to answer with, or null for no row. */
  answer: (sql: string) => Answer;
  /** Close every connection from the server's side, as a restart does. */
  drop(): void;
  close(): Promise<void>;
}

const message = (type: string, body: Buffer): Buffer => {
  const head = Buffer.alloc(5);
  head.write(type, 0, "latin1");
  head.writeInt32BE(body.length + 4, 1);
  return Buffer.concat([head, body]);
};
const int16 = (n: number) => { const b = Buffer.alloc(2); b.writeInt16BE(n); return b; };
const int32 = (n: number) => { const b = Buffer.alloc(4); b.writeInt32BE(n); return b; };
const text = (s: string) => Buffer.from(`${s}\0`, "utf8");

const READY = message("Z", Buffer.from("I"));
const TEXT_OID = 25;
const BOOL_OID = 16;
const rowDescription = (a: NonNullable<Answer>) => message("T", Buffer.concat([
  int16(1), text(typeof a === "string" ? "v" : a.name), int32(0), int16(0),
  int32(typeof a === "string" ? TEXT_OID : BOOL_OID), int16(-1), int32(-1), int16(0),
]));
const dataRow = (a: NonNullable<Answer>) => {
  const value = Buffer.from(typeof a === "string" ? a : a.is ? "t" : "f", "utf8");
  return message("D", Buffer.concat([int16(1), int32(value.length), value]));
};
const done = (rows: number) => message("C", text(`SELECT ${rows}`));

export async function silentPostgres(): Promise<SilentPostgres> {
  const sockets = new Set<Socket>();
  let greetings = 0;
  const pg: SilentPostgres = {
    url: "",
    seen: [],
    open: () => sockets.size,
    greeted: () => greetings,
    mode: "answer",
    answer: () => null,
    drop: () => { for (const s of sockets) s.destroy(); },
    close: () => new Promise<void>((resolve) => { pg.drop(); server.close(() => resolve()); }),
  };

  const server: Server = createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => {});
    let buffer = Buffer.alloc(0);
    let started = false;
    let prepared = "";
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        if (!started) {
          if (buffer.length < 4 || buffer.length < buffer.readInt32BE(0)) return;
          buffer = buffer.subarray(buffer.readInt32BE(0));
          if (pg.mode === "deaf") return;
          started = true;
          greetings++;
          // AuthenticationOk, then ready.
          socket.write(Buffer.concat([message("R", int32(0)), READY]));
          continue;
        }
        if (buffer.length < 5 || buffer.length < buffer.readInt32BE(1) + 1) return;
        const type = String.fromCharCode(buffer[0]!);
        const body = buffer.subarray(5, buffer.readInt32BE(1) + 1);
        buffer = buffer.subarray(buffer.readInt32BE(1) + 1);
        if (type === "X") { socket.end(); return; }
        if (type === "Q" || type === "P") {
          const parts = body.toString("utf8").split("\0");
          const sql = type === "Q" ? parts[0]! : parts[1]!;
          pg.seen.push(sql);
          if (type === "P") { prepared = sql; continue; }
          if (pg.mode !== "answer") continue;
          const v = pg.answer(sql);
          socket.write(Buffer.concat([...(v === null ? [] : [rowDescription(v), dataRow(v)]), done(v === null ? 0 : 1), READY]));
        } else if (type === "S" && pg.mode === "answer") {
          // The extended protocol: parse, bind, describe, execute were taken in
          // silence, and are all answered at the sync.
          const v = pg.answer(prepared);
          socket.write(Buffer.concat([
            message("1", Buffer.alloc(0)), message("2", Buffer.alloc(0)),
            v === null ? message("n", Buffer.alloc(0)) : rowDescription(v),
            ...(v === null ? [] : [dataRow(v)]), done(v === null ? 0 : 1), READY,
          ]));
        }
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no port");
  pg.url = `postgres://nobody@127.0.0.1:${address.port}/nothing`;
  return pg;
}
