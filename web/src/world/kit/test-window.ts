/**
 * Imported before anything else in a test that types into a field: React decides how it listens to a field at the
 * moment it is loaded, and without a page there it takes a way meant for browsers nobody has any more.
 */
import { JSDOM } from "jsdom";
const boot = new JSDOM("<!doctype html><p></p>"), all = globalThis as Record<string, unknown>;
if (all.document === undefined) for (const name of ["window", "document"]) Object.defineProperty(all, name, { configurable: true, writable: true, value: name === "window" ? boot.window : boot.window.document });
