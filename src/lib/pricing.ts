export type Plan = {
  name: string;
  monthly: number;
  generations: number;
  features: string[];
  ctaLabel: string;
};

export type FaqItem = {
  q: string;
  a: string;
};

export const PLAN: Plan = {
  name: "Business",
  monthly: 149,
  generations: 100,
  features: [
    "100 generations / month — shared across your whole team",
    "All 6 categories included: Roof, Driveway, Front Door, Garage Door, Windows, and more as they ship",
    "Unlimited team members under one account",
    "Custom material library — upload your own reference images",
    "Generation history saved to every project",
    "Shareable before/after links for customers",
    "Usage resets on the 1st of every month",
  ],
  ctaLabel: "Get set up",
};

export const PRICING_FAQ: FaqItem[] = [
  {
    q: "What counts as a generation?",
    a: "Each successful AI-generated image counts as one generation. If a generation fails on our end, it doesn't count against your monthly total.",
  },
  {
    q: "How does the monthly cap work?",
    a: `Your business gets ${PLAN.generations} generations per calendar month. The counter resets on the 1st. If you're quoting heavily and hit the cap early, reach out — we can adjust your limit.`,
  },
  {
    q: "Can my whole crew use it?",
    a: "Yes — every employee logs in under the same business account and the generation count rolls up together. Add as many team members as you want at no extra cost.",
  },
  {
    q: "Can we add our own materials?",
    a: "Yes. Any employee can upload a custom reference image for any category — your proprietary shingle line, a specific paver brand, whatever you sell. It shows up in the configurator for everyone on your account.",
  },
  {
    q: "How do the customer share links work?",
    a: "After generating a visual, you get a shareable link you can text or email to the customer. They see the before/after on their phone. You can revoke the link any time.",
  },
  {
    q: "How do I get started?",
    a: "Call us — account creation is manual and we set you up personally. No self-serve sign-up keeps things simple and means every account is configured correctly from day one.",
  },
  {
    q: "Can we cancel?",
    a: "Yes, anytime. No annual lock-in, no cancellation fee. Just let us know before your next billing date.",
  },
];
