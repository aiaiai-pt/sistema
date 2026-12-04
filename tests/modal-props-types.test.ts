// Modal always draws its close button, and Escape and a backdrop click both
// call `onclose`. A modal with no onclose has a dead "×" and no way out, so
// `onclose` is required, as the published `.d.ts` already says. The title is
// different: a `header` snippet stands in for it, and the markup renders
// with neither. The `.d.ts` made the title REQUIRED anyway, because it had
// no default. This checks what a host's compiler sees.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  emitPublishedTypes,
  hostErrors,
  removePublishedTypes,
} from "./fixtures/published-types";

const PRELUDE = `
import type { ComponentProps } from "svelte";
import { Modal } from "./index.js";
type ModalProps = ComponentProps<typeof Modal>;
`;

let out = "";
let errors = new Map<string, string[]>();

beforeAll(async () => {
  out = await emitPublishedTypes();
  errors = hostErrors(out, {
    headerOnly: `${PRELUDE}
export const p: ModalProps = { open: true, onclose: () => {} };
`,
    noClose: `${PRELUDE}
export const p: ModalProps = { open: true, title: "Rename" };
`,
    both: `${PRELUDE}
export const p: ModalProps = { open: true, title: "Rename", onclose: () => {} };
`,
  });
}, 120_000);

afterAll(() => removePublishedTypes(out));

describe("Modal's published props", () => {
  it("a modal with its own header needs no title", () => {
    expect(errors.get("headerOnly")).toEqual([]);
  });

  it("a modal with no onclose does not type-check: its close button would be dead", () => {
    expect(errors.get("noClose")).toEqual([
      expect.stringMatching(/^TS2322: [^]*\n\s*Property 'onclose' is missing in type/),
    ]);
  });

  it("takes a title and an onclose", () => {
    expect(errors.get("both")).toEqual([]);
  });
});
