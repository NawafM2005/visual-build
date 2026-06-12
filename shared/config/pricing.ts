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
  monthly: 150,
  generations: 150,
  features: [
    "150 generations / month — shared across your whole team",
    "Direct founder support — request features, report bugs, get answers any time",
    "21 built-in categories across exterior, outdoor & interior + Custom Prompt for anything else",
    "Find by Address — Street View pulls a photo when you don't have one",
    "AI Photo Cleanup auto-fixes messy photos before generating",
    "Enhance — sharpens soft, low-res, or grainy photos before generating",
    "Custom material library — upload your own paver brands, shingle lines, doors",
    "Custom categories — add anything we don't ship built-in",
    "Unlimited team members on one account, usage rolls up to the business",
    "Shareable before/after links + branded PDF download",
    "Usage resets on the 1st of every month",
  ],
  ctaLabel: "Get set up",
};

export const PRICING_FAQ: FaqItem[] = [
  {
    q: "What if the customer didn't send a photo?",
    a: "Type their address — we pull a Street View shot of the house automatically. An autocomplete dropdown helps you land on the right place. You pick the best angle, and we move on.",
  },
  {
    q: "What if the photo has trees, neighbors, or clutter?",
    a: "Our AI cleanup step runs automatically on Street View shots and is one click away on uploaded photos. It removes foliage and side houses, centers the subject, and upscales the image before any material generation runs.",
  },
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
    q: "Can we add our own materials or categories?",
    a: "Yes — and both. Any employee can upload a custom reference image inside an existing category (your proprietary shingle line, a specific paver brand). They can also spin up brand-new categories your team needs that aren't built in. Both show up for everyone on your account.",
  },
  {
    q: "How do the customer share links work?",
    a: "After generating a visual, you get a shareable link you can text or email to the customer. They see the before/after on their phone, branded with your business name. You can revoke the link any time, or hand over a branded PDF download instead.",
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
