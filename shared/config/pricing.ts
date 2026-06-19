export type Plan = {
  name: string;
  monthly: number;
  /** Display label for the generation allowance shown across web + mobile. */
  generationsLabel: string;
  /** Invisible fair-use ceiling enforced server-side only — never surfaced in the UI. */
  fairUseCap: number;
  /** Length of the free trial, in days. */
  trialDays: number;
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
  generationsLabel: "Unlimited",
  fairUseCap: 200,
  trialDays: 14,
  features: [
    "Unlimited generations (fair use) — shared across your whole team",
    "Direct founder support — request features, report bugs, get answers any time",
    "21 built-in categories across exterior, outdoor & interior + Custom Prompt for anything else",
    "Find by Address — Street View pulls a photo when you don't have one",
    "AI Photo Cleanup auto-fixes messy photos before generating",
    "Enhance — sharpens soft, low-res, or grainy photos before generating",
    "Custom material library — upload your own paver brands, shingle lines, doors",
    "Custom categories — add anything we don't ship built-in",
    "Unlimited team members on one account, usage rolls up to the business",
    "Shareable before/after links + branded PDF download",
    "2 weeks free to start — no credit card",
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
    a: "Each successful AI-generated image counts as one generation. If a generation fails on our end, it doesn't count.",
  },
  {
    q: "Is it really unlimited?",
    a: "Yes — generate as much as you need, for your whole team, on one flat price. There's a fair-use policy in the background to stop abuse (like shared logins running automated bulk jobs), but normal contractor usage will never come close to it.",
  },
  {
    q: "Is there a free trial?",
    a: `Yes — your first ${PLAN.trialDays} days are free, no credit card required. We set you up personally so you're generating on real customer photos from day one.`,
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
