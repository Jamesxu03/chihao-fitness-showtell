import { describe, it, expect } from "vitest";
import { RECIPES } from "../recipes/data";
import { RECIPE_EN, recipeText } from "../recipes/en";
import { CHINESE } from "../i18n";

const INITIALS = /\b[JY]\b/;

describe("English recipe text", () => {
  for (const r of RECIPES) {
    describe(r.id, () => {
      const en = RECIPE_EN[r.id];

      it("has an English entry", () => {
        expect(en).toBeDefined();
      });

      it("has the same number of steps and pantry items as the Chinese", () => {
        expect(en.steps.length).toBe(r.steps.length);
        expect(en.pantry.length).toBe(r.pantry.length);
      });

      it("has a tip only when the Chinese has one", () => {
        expect(en.tip === undefined).toBe(r.tip === undefined);
      });

      it("contains no Chinese characters or full-width punctuation", () => {
        const values = [en.name, en.meta, ...en.steps, en.tip ?? "", ...en.pantry, en.sourceLabel ?? "", recipeText(r, "en").sourceLabel];
        for (const v of values) expect(v, v).not.toMatch(CHINESE);
      });

      it("names no real person by initial", () => {
        for (const v of [en.meta, ...en.steps, en.tip ?? ""]) expect(v, v).not.toMatch(INITIALS);
      });
    });
  }

  it("has no entries for unknown recipe ids", () => {
    const ids = new Set(RECIPES.map((r) => r.id));
    expect(Object.keys(RECIPE_EN).filter((id) => !ids.has(id))).toEqual([]);
  });
});
