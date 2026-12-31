/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Duckrow",
  /** Short, lower case. Used for cookies and file names. */
  slug: "duckrow",
  port: 5215,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 50, rooms: 14, staff: 50 } } as Plan,
  plans: [
    { id: "small", name: "Small center", monthly: 29, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SMALL", limits: { members: 3, storageMb: 100, rooms: 4, staff: 15 } },
    { id: "center", name: "Center", monthly: 49, currency: "USD", stripePriceEnv: "STRIPE_PRICE_CENTER", limits: { members: 10, storageMb: 500, rooms: 14, staff: 50 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};
