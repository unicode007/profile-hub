import { describe, expect, test } from "bun:test";
import {
  calculateRestaurantTotals,
  DEFAULT_RESTAURANT_GST_RATES,
  snapshotRestaurantTax,
} from "../src/components/hotel/restaurantTax.ts";

describe("Restaurant POS GST", () => {
  test("food uses 2.5% CGST and 2.5% SGST by default", () => {
    const totals = calculateRestaurantTotals([
      { menuItem: { categoryId: "starters", price: 100 }, quantity: 2 },
    ]);

    expect(totals.subtotal).toBe(200);
    expect(totals.breakdown[0]?.cgst).toBe(5);
    expect(totals.breakdown[0]?.sgst).toBe(5);
    expect(totals.total).toBe(210);
  });

  test("beverages use 2.5% CGST and 2.5% SGST by default", () => {
    const totals = calculateRestaurantTotals([
      { menuItem: { categoryId: "beverages", price: 100 }, quantity: 1 },
    ]);

    expect(totals.breakdown[0]?.cgst).toBe(2.5);
    expect(totals.breakdown[0]?.sgst).toBe(2.5);
    expect(totals.total).toBe(105);
  });

  test("an order keeps its saved rates when settings change later", () => {
    const items = snapshotRestaurantTax(
      [{ menuItem: { categoryId: "starters", price: 100 }, quantity: 1 }],
      DEFAULT_RESTAURANT_GST_RATES,
    );
    const laterRates = {
      food: { cgst: 10, sgst: 10 },
      beverage: { cgst: 10, sgst: 10 },
    };
    const totals = calculateRestaurantTotals(items, laterRates);

    expect(totals.breakdown[0]?.cgst).toBe(2.5);
    expect(totals.breakdown[0]?.sgst).toBe(2.5);
    expect(totals.total).toBe(105);
  });
});