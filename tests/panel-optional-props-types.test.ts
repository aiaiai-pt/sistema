// Panel documents `onclose` and `title` as optional (`| undefined`), and its
// markup handles both being absent: a persistent panel never calls onclose,
// and a `header` snippet stands in for the title. The published `.d.ts`
// made both REQUIRED, because neither had a default: the docs site's own
// persistent panel failed svelte-check for want of an onclose it never uses.
// This checks what a host's compiler sees.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  emitPublishedTypes,
  hostErrors,
  removePublishedTypes,
} from "./fixtures/published-types";

const PRELUDE = `
import type { ComponentProps } from "svelte";
import { Panel } from "./index.js";
type PanelProps = ComponentProps<typeof Panel>;
`;

let out = "";
let errors = new Map<string, string[]>();

beforeAll(async () => {
  out = await emitPublishedTypes();
  errors = hostErrors(out, {
    persistent: `${PRELUDE}
export const p: PanelProps = { open: true, persistent: true, side: "left", width: "narrow", title: "History" };
`,
    headerOnly: `${PRELUDE}
export const p: PanelProps = { open: true, onclose: () => {} };
`,
    both: `${PRELUDE}
export const p: PanelProps = { open: true, title: "Edit step", onclose: () => {} };
`,
  });
}, 120_000);

afterAll(() => removePublishedTypes(out));

describe("Panel's published props", () => {
  it("a persistent panel needs no onclose", () => {
    expect(errors.get("persistent")).toEqual([]);
  });

  it("a panel with its own header needs no title", () => {
    expect(errors.get("headerOnly")).toEqual([]);
  });

  it("still takes a title and an onclose", () => {
    expect(errors.get("both")).toEqual([]);
  });
});
