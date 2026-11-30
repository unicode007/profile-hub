export type RestaurantTaxCategory = "food" | "beverage" | "exempt";

export interface RestaurantTaxRateSplit {
  cgst: number;
  sgst: number;
}

export interface RestaurantGstRates {
  food: RestaurantTaxRateSplit;
  beverage: RestaurantTaxRateSplit;
}

export const DEFAULT_RESTAURANT_GST_RATES: RestaurantGstRates = {
  food: { cgst: 2.5, sgst: 2.5 },
  beverage: { cgst: 2.5, sgst: 2.5 },
};

export interface RestaurantTaxableItem {
  menuItem: {
    categoryId: string;
    price: number;
  };
  quantity: number;
  taxCategory?: RestaurantTaxCategory;
  cgstRate?: number;
  sgstRate?: number;
}

export interface RestaurantGstBreakdown {
  category: RestaurantTaxCategory;
  rate: number;
  cgstRate: number;
  sgstRate: number;
  taxableAmount: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
}

export interface RestaurantTotals {
  subtotal: number;
  tax: number;
  total: number;
  breakdown: RestaurantGstBreakdown[];
}

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const getRestaurantTaxCategory = (categoryId: string): RestaurantTaxCategory => {
  if (categoryId === "beverages") return "beverage";
  if (categoryId === "alcohol") return "exempt";
  return "food";
};

export const snapshotRestaurantTax = <T extends RestaurantTaxableItem>(
  items: T[],
  rates: RestaurantGstRates = DEFAULT_RESTAURANT_GST_RATES,
): Array<T & { taxCategory: RestaurantTaxCategory; cgstRate: number; sgstRate: number }> =>
  items.map((item) => {
    const taxCategory = item.taxCategory ?? getRestaurantTaxCategory(item.menuItem.categoryId);
    const categoryRates = taxCategory === "exempt" ? { cgst: 0, sgst: 0 } : rates[taxCategory];

    return {
      ...item,
      taxCategory,
      cgstRate: item.cgstRate ?? categoryRates.cgst,
      sgstRate: item.sgstRate ?? categoryRates.sgst,
    };
  });

export const calculateRestaurantTotals = (
  items: RestaurantTaxableItem[],
  rates: RestaurantGstRates = DEFAULT_RESTAURANT_GST_RATES,
): RestaurantTotals => {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0));
  const grouped = new Map<string, Omit<RestaurantGstBreakdown, "rate" | "taxAmount" | "cgst" | "sgst">>();

  for (const item of snapshotRestaurantTax(items, rates)) {
    if (item.taxCategory === "exempt" || (item.cgstRate <= 0 && item.sgstRate <= 0)) continue;

    const key = `${item.taxCategory}:${item.cgstRate}:${item.sgstRate}`;
    const current = grouped.get(key) ?? {
      category: item.taxCategory,
      cgstRate: item.cgstRate,
      sgstRate: item.sgstRate,
      taxableAmount: 0,
    };
    current.taxableAmount = roundMoney(current.taxableAmount + item.menuItem.price * item.quantity);
    grouped.set(key, current);
  }

  const breakdown: RestaurantGstBreakdown[] = [...grouped.values()].map((item) => {
    const cgst = roundMoney((item.taxableAmount * item.cgstRate) / 100);
    const sgst = roundMoney((item.taxableAmount * item.sgstRate) / 100);
    return {
      ...item,
      rate: roundMoney(item.cgstRate + item.sgstRate),
      cgst,
      sgst,
      taxAmount: roundMoney(cgst + sgst),
    };
  });
  const tax = roundMoney(breakdown.reduce((sum, item) => sum + item.taxAmount, 0));

  return { subtotal, tax, total: roundMoney(subtotal + tax), breakdown };
};