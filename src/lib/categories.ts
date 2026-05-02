// Bump on any prompt-library content change (per-option hints OR the
// gemini.ts wrapper); pairs with git history for rollback.
export const PROMPT_LIBRARY_VERSION = "v4";

export type CategoryId =
  | "roof"
  | "driveway"
  | "front-door"
  | "garage-door"
  | "windows";

export type Option = {
  id: string;
  label: string;
  referencePath: string;
  promptHint: string;
};

export type Category = {
  id: CategoryId;
  label: string;
  options: Option[];
};

export const CATEGORIES: Category[] = [
  {
    id: "roof",
    label: "Roof",
    options: [
      {
        id: "asphalt-black",
        label: "Black Asphalt Shingles",
        referencePath: "reference-images/roof/asphalt-black/image.png",
        promptHint:
          "deep charcoal-black architectural laminated asphalt shingles with a randomly staggered dimensional tab pattern, granulated matte texture, and crisp shadow lines between courses",
      },
      {
        id: "asphalt-brown",
        label: "Brown Asphalt Shingles",
        referencePath: "reference-images/roof/asphalt-brown/image.png",
        promptHint:
          "warm chestnut-brown architectural laminated asphalt shingles with a staggered three-dimensional tab pattern, granulated matte texture, and subtle copper-toned highlights along each tab edge",
      },
      {
        id: "asphalt-grey",
        label: "Grey Asphalt Shingles",
        referencePath: "reference-images/roof/asphalt-grey/image.png",
        promptHint:
          "medium cool-grey three-tab asphalt shingles in clean horizontal courses with evenly spaced rectangular tabs, granulated matte texture, and uniform tonal coverage",
      },
      {
        id: "metal-black",
        label: "Black Metal Tile",
        referencePath: "reference-images/roof/metal-black/image.png",
        promptHint:
          "matte-black tile-profile stamped metal roofing panels with a continuous wave shape mimicking clay barrel tiles, low-sheen finish, and visible exposed fasteners along each row",
      },
      {
        id: "metal-red",
        label: "Red Metal Tile",
        referencePath: "reference-images/roof/metal-red/image.png",
        promptHint:
          "warm orange-red tile-profile stamped metal roofing panels with a continuous wave shape mimicking clay barrel tiles, semi-gloss painted finish, and crisp horizontal seams between panels",
      },
    ],
  },
  {
    id: "driveway",
    label: "Driveway",
    options: [
      {
        id: "asphalt",
        label: "Asphalt",
        referencePath: "reference-images/driveway/asphalt/image.png",
        promptHint:
          "smooth jet-black asphalt paving with fine dark-grey aggregate texture, a uniform matte surface, and crisp clean edges where it meets adjacent surfaces",
      },
      {
        id: "brick-pavers",
        label: "Brick Pavers",
        referencePath: "reference-images/driveway/brick-pavers/image.png",
        promptHint:
          "tightly packed rectangular clay pavers in burnt-orange to terracotta tones laid in a 45-degree herringbone pattern with thin grey mortar lines and slightly worn corners",
      },
      {
        id: "concrete",
        label: "Concrete",
        referencePath: "reference-images/driveway/concrete/image.png",
        promptHint:
          "smooth light-grey poured-concrete driveway with a broom-finished matte surface, evenly spaced saw-cut control joints forming a grid of proportional rectangular slabs that correctly foreshorten as the surface recedes in perspective, subtle aggregate texture, and uniform tonal coverage",
      },
      {
        id: "stamped-concrete",
        label: "Stamped Concrete",
        referencePath: "reference-images/driveway/stamped-concrete/image.png",
        promptHint:
          "grey concrete driveway with a deeply imprinted random-ashlar slate pattern of irregular rectangular sections, chiseled-edge texture inside each panel, and a low-sheen finish",
      },
      {
        id: "stone-pavers",
        label: "Stone Pavers",
        referencePath: "reference-images/driveway/stone-pavers/image.png",
        promptHint:
          "interlocking grey-to-charcoal stone pavers in a random Roman pattern of mixed small, medium, and large rectangular cuts with a textured matte surface and tight sand-swept joints",
      },
    ],
  },
  {
    id: "front-door",
    label: "Front Door",
    options: [
      {
        id: "classic-white",
        label: "Classic White",
        referencePath: "reference-images/front-door/classic-white/image.png",
        promptHint:
          "crisp white painted six-panel solid front door with two tall upper rectangles over four smaller lower panels, an oil-rubbed-bronze handleset, and clean raised-panel detailing",
      },
      {
        id: "modern-black",
        label: "Modern Black",
        referencePath: "reference-images/front-door/modern-black/image.png",
        promptHint:
          "matte-black flush front door with four slim horizontal recessed accent grooves on the right half and a full-height brushed-stainless vertical pull handle running nearly the entire door height",
      },
      {
        id: "natural-wood",
        label: "Natural Wood",
        referencePath: "reference-images/front-door/natural-wood/image.png",
        promptHint:
          "warm honey-blonde stained oak two-panel front door with one tall upper rectangular panel above one shorter lower panel, visible vertical wood grain, and a dark oil-rubbed-bronze handleset",
      },
      {
        id: "navy-blue",
        label: "Navy Blue",
        referencePath: "reference-images/front-door/navy-blue/image.png",
        promptHint:
          "deep navy-blue painted six-panel front door with crisp raised-panel detailing arranged in two columns, an oil-rubbed-bronze handleset, and a satin enamel finish",
      },
      {
        id: "red",
        label: "Modern Red",
        referencePath: "reference-images/front-door/red/image.png",
        promptHint:
          "glossy red painted modern front door with a tall full-height vertical glass slot insert on the left side, a column of narrow horizontal recessed accent slots running down the right side, and a brushed-stainless handleset",
      },
    ],
  },
  {
    id: "garage-door",
    label: "Garage Door",
    options: [
      {
        id: "carriage-wood",
        label: "Carriage House Wood",
        referencePath: "reference-images/garage-door/carriage-wood/image.png",
        promptHint:
          "warm honey-stained cedar carriage-house garage door with arched top trim, a top row of small arched windows, and a decorative X-cross brace pattern of dark stained wood planks below",
      },
      {
        id: "glass-modern",
        label: "Modern Glass",
        referencePath: "reference-images/garage-door/glass-modern/image.png",
        promptHint:
          "contemporary black-aluminum-framed garage door with a full grid of frosted glass panels in four horizontal rows, a low-profile horizontal layout, and crisp matte-black sightlines between every panel",
      },
      {
        id: "modern-black",
        label: "Modern Black",
        referencePath: "reference-images/garage-door/modern-black/image.png",
        promptHint:
          "matte-black long-panel garage door with a single top row of clear-glass rectangular windows and three deeply recessed horizontal panel grooves spanning the full width below",
      },
      {
        id: "modern-white",
        label: "Modern White",
        referencePath: "reference-images/garage-door/modern-white/image.png",
        promptHint:
          "clean white short-panel garage door with a four-by-four grid of small raised rectangular panels plus a top row of rectangular windows, satin painted finish, and clean white trim",
      },
      {
        id: "traditional-white",
        label: "Traditional White",
        referencePath:
          "reference-images/garage-door/traditional-white/image.png",
        promptHint:
          "crisp white painted short-panel garage door with a four-by-four grid of identical raised rectangular panels framed by narrow recessed borders, no windows, and a clean satin finish",
      },
    ],
  },
  {
    id: "windows",
    label: "Windows",
    options: [
      {
        id: "black-frames",
        label: "Black Frames",
        referencePath: "reference-images/windows/black-frames/image.png",
        promptHint:
          "matte-black framed windows with thin sightlines, clear glazing, and tall narrow rectangular proportions matched as a coordinated set across the facade",
      },
      {
        id: "black-grid",
        label: "Black Grid",
        referencePath: "reference-images/windows/black-grid/image.png",
        promptHint:
          "matte-black framed double-hung window with a six-light divided grid on the upper sash, a single clear pane on the lower sash, slim sightlines, and clear glazing",
      },
      {
        id: "brown-frames",
        label: "Brown Frames",
        referencePath: "reference-images/windows/brown-frames/image.png",
        promptHint:
          "warm dark-brown framed two-panel sliding window with a single clear glass pane in each panel, a slim center meeting rail, and clean rectangular profiles",
      },
      {
        id: "white-frames",
        label: "White Frames",
        referencePath: "reference-images/windows/white-frames/image.png",
        promptHint:
          "crisp white framed multi-section casement window with two side-hinged outswing lower lights and a top awning transom above, clear glazing, and clean rectangular sightlines",
      },
      {
        id: "white-grid",
        label: "White Grid",
        referencePath: "reference-images/windows/white-grid/image.png",
        promptHint:
          "white-framed double-hung window with classic colonial six-over-six divided-light grid muntins, slim white sightlines, and clear glazing throughout",
      },
    ],
  },
];

export function getOption(
  categoryId: CategoryId,
  optionId: string,
): Option | null {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  if (!category) return null;
  return category.options.find((o) => o.id === optionId) ?? null;
}
