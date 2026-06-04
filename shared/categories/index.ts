// Source of truth for built-in categories. Pure data + types — safe to import
// from any platform (Next.js server, Next.js client, React Native).
//
// Reference images live on the web server's filesystem at
// reference-images/<categoryId>/<optionId>/image.png. Web reads them from
// disk via builtinReferenceDiskPath(). Mobile fetches them by URL via
// builtinReferenceUrl() which points at the web app's
// GET /api/reference/[category]/[option] route.

// Bump on any prompt-library content change (per-option hints OR the
// gemini.ts wrapper); pairs with git history for rollback.
export const PROMPT_LIBRARY_VERSION = "v8";

export type CategoryId =
  // Original 5 (bespoke prompt builders in web/src/lib/prompts/<id>.ts):
  | "roof"
  | "driveway"
  | "front-door"
  | "garage-door"
  | "windows"
  // New exterior:
  | "siding"
  | "exterior-paint"
  | "fence"
  | "walkway"
  | "shutters"
  // New backyard / outdoor:
  | "pool"
  | "patio"
  | "deck"
  | "landscaping"
  | "pergola"
  // New interior:
  | "flooring"
  | "carpet"
  | "interior-walls"
  | "stairs"
  | "kitchen-cabinets"
  | "kitchen-countertops";

export type Option = {
  id: string;
  label: string;
  promptHint: string;
  // Optional hex color (e.g. "#f5efe2"). When set, the reference-image
  // generator skips Gemini for this option and synthesizes a flat color
  // swatch via sharp instead — used for paint categories where Gemini
  // routinely refuses generic color samples with IMAGE_RECITATION.
  solidColor?: string;
};

// For non-bespoke categories — drives the generic prompt builder.
// `targetDescription` and `preserveHints` are the two slots the strict-scope
// frame depends on; `structureNote` / `coverageNote` get reasonable defaults
// when omitted.
export type CategoryScope = {
  kind: "exterior" | "interior";
  targetDescription: string;
  preserveHints: string;
  structureNote?: string;
  coverageNote?: string;
  specialHandling?: string;
};

export type Category = {
  id: CategoryId;
  label: string;
  options: Option[];
  // Bespoke categories (roof/driveway/front-door/garage-door/windows) have
  // dedicated prompt builders and leave this field undefined. All other
  // built-ins share the generic builder driven by `scope`.
  scope?: CategoryScope;
};

// Categories enabled by default for a new business. Picked to showcase the
// app's full range: exterior structural (roof), hardscape (driveway),
// focal points (front-door, garage-door, windows), large surface + color
// (siding, exterior-paint), outdoor living (patio), and interior remodel
// (flooring, kitchen-cabinets). Everything else is added to
// `hidden_categories` on business creation so the dashboard stays focused
// but every category is one click away in the Categories tab.
export const DEFAULT_VISIBLE_CATEGORIES: readonly CategoryId[] = [
  "roof",
  "driveway",
  "front-door",
  "garage-door",
  "windows",
  "siding",
  "exterior-paint",
  "patio",
  "flooring",
  "kitchen-cabinets",
] as const;

export const CATEGORIES: Category[] = [
  // ─── EXTERIOR (bespoke) ──────────────────────────────────────────────────
  {
    id: "roof",
    label: "Roof",
    options: [
      { id: "charcoal-architectural", label: "Charcoal Architectural Asphalt", promptHint: "deep charcoal-grey architectural laminated asphalt shingles with a randomly staggered dimensional tab pattern, granulated matte texture, and crisp shadow lines between courses" },
      { id: "weathered-wood-asphalt", label: "Weathered Wood Asphalt", promptHint: "warm grey-brown architectural laminated asphalt shingles with mixed driftwood tones, a dimensional staggered tab pattern, granulated matte texture, and subtle tonal blending across courses" },
      { id: "slate-grey-architectural", label: "Slate Grey Architectural Asphalt", promptHint: "cool mid-grey architectural laminated asphalt shingles with a subtle blue undertone, staggered dimensional tab pattern, granulated matte texture, and crisp shadow lines between courses" },
      { id: "standing-seam-black", label: "Black Standing-Seam Metal", promptHint: "matte-black standing-seam metal roofing with continuous narrow vertical seams every 16 inches, smooth painted finish, low-sheen surface, and crisp shadow lines along each seam" },
      { id: "terracotta-clay-tile", label: "Terracotta Clay Tile", promptHint: "warm terracotta-orange clay barrel-tile roofing in evenly curved S-shape profile, low-sheen weathered finish, mixed tonal variation across tiles, and visible shadow lines between courses" },
    ],
  },
  {
    id: "driveway",
    label: "Driveway",
    options: [
      { id: "smooth-asphalt", label: "Smooth Asphalt", promptHint: "freshly laid jet-black asphalt paving with a fine speckled grey-and-charcoal aggregate texture, faint random surface variation, occasional tiny lighter-grey stone flecks scattered through the dark binder, low-sheen matte finish, and a subtle warm-cool tonal shift across the surface" },
      { id: "exposed-aggregate-concrete", label: "Exposed-Aggregate Concrete", promptHint: "light-grey exposed-aggregate concrete driveway with embedded mixed-tone pebbles in cream-tan-grey range, uneven pebble texture across the surface, and uniform tonal coverage" },
      { id: "charcoal-concrete-pavers", label: "Charcoal Concrete Pavers", promptHint: "interlocking charcoal-grey rectangular concrete pavers in a tight running-bond pattern with thin sand-swept joints, slight tonal variation across pavers, and a low-sheen matte finish" },
      { id: "herringbone-clay-brick", label: "Herringbone Clay Brick", promptHint: "warm red-to-terracotta clay bricks laid in a 45-degree herringbone pattern with narrow grey mortar joints, slightly varied brick faces, and a textured matte surface" },
      { id: "slate-stamped-concrete", label: "Slate Stamped Concrete", promptHint: "grey concrete driveway with a deeply imprinted random-slate stamped pattern of irregular rectangular sections, chiseled-edge texture inside each panel, and a low-sheen finish" },
    ],
  },
  {
    id: "front-door",
    label: "Front Door",
    options: [
      { id: "matte-black-modern", label: "Matte-Black Modern", promptHint: "matte-black flush front door with a full-height brushed-stainless vertical pull handle running nearly the entire door height and four slim horizontal recessed accent grooves on the right half" },
      { id: "white-craftsman", label: "White Craftsman", promptHint: "crisp white painted craftsman front door with three small square upper-light windows above a single tall recessed panel, satin painted finish, and an oil-rubbed-bronze handleset" },
      { id: "walnut-stained-vertical-lite", label: "Walnut with Vertical Lite", promptHint: "warm walnut-stained solid wood front door with visible vertical grain, a single tall narrow vertical glass lite running down one side, and a brushed-stainless handleset" },
      { id: "forest-green-six-panel", label: "Forest Green Six-Panel", promptHint: "deep forest-green painted six-panel solid front door with crisp raised-panel detailing arranged in two columns, satin enamel finish, and an oil-rubbed-bronze handleset" },
      { id: "charcoal-flush-modern", label: "Charcoal Flush Modern", promptHint: "charcoal-grey flush front door with a single horizontal frosted-glass slot at eye level, a slim horizontal brushed-stainless pull handle, and a low-sheen painted finish" },
    ],
  },
  {
    id: "garage-door",
    label: "Garage Door",
    options: [
      { id: "matte-black-long-panel", label: "Matte-Black Long-Panel", promptHint: "matte-black long-panel garage door with three deeply recessed horizontal panel grooves spanning the full width, a single top row of clear-glass rectangular windows, and a low-sheen finish" },
      { id: "walnut-carriage", label: "Walnut Carriage", promptHint: "warm walnut-stained faux-wood carriage-house garage door with arched top trim, a top row of small arched windows, and a decorative X-cross brace pattern of darker stained planks below" },
      { id: "white-carriage-windowed", label: "White Carriage with Windows", promptHint: "crisp white painted carriage-house garage door with arched top trim, a top row of four arched-top windows, decorative dark strap hinges, and a satin painted finish" },
      { id: "frosted-glass-aluminum", label: "Frosted Glass Aluminum", promptHint: "contemporary black-aluminum-framed garage door with a full grid of frosted-glass panels in four horizontal rows, low-profile horizontal layout, and crisp matte-black sightlines between every panel" },
      { id: "charcoal-modern-flush", label: "Charcoal Modern Flush", promptHint: "charcoal-grey flush long-panel garage door with no visible seams between panels, a single top row of narrow horizontal frosted-glass windows, and a low-sheen painted finish" },
    ],
  },
  {
    id: "windows",
    label: "Windows",
    options: [
      { id: "black-slim-modern", label: "Black Slim Modern", promptHint: "matte-black framed windows with very thin sightlines, clear glazing, and tall narrow rectangular proportions matched as a coordinated set across the facade" },
      { id: "white-double-hung-grid", label: "White Double-Hung Grid", promptHint: "white-framed double-hung window with classic colonial six-over-six divided-light grid muntins, slim white sightlines, and clear glazing throughout" },
      { id: "bronze-warm-modern", label: "Bronze Warm Modern", promptHint: "warm bronze-painted aluminum-framed casement windows with slim sightlines, clear glazing, and clean rectangular proportions" },
      { id: "black-colonial-grid", label: "Black Colonial Grid", promptHint: "matte-black framed double-hung window with a six-over-six divided-light grid on both sashes, slim black sightlines, and clear glazing throughout" },
      { id: "white-casement", label: "White Casement", promptHint: "crisp white framed multi-section casement window with side-hinged outswing lower lights and a top awning transom above, slim white sightlines, and clear glazing" },
    ],
  },

  // ─── EXTERIOR (generic builder) ───────────────────────────────────────────
  {
    id: "siding",
    label: "Siding",
    scope: {
      kind: "exterior",
      targetDescription: "the primary exterior wall siding/cladding of the main subject house — the material that covers the bulk of the visible wall area between the foundation and the roofline",
      preserveHints: "the roof, gutters, fascia, soffits, windows, window frames, shutters, doors, door frames, trim, corner boards, foundation, chimney, porches, railings, lights, landscaping, lawn, driveway, walkways, and any neighboring property",
      coverageNote: "- Cover every visible section of the wall siding edge-to-edge, including gables, second-story walls, and sections in shadow. Stop cleanly at trim, corner boards, windows, doors, and the roofline.",
    },
    options: [
      { id: "vinyl-white", label: "White Vinyl Lap", promptHint: "crisp warm-white horizontal vinyl lap siding with 4-inch-exposure clapboard reveal, slight bevel shadow under each course, low-sheen matte finish, and uniformly spaced courses" },
      { id: "brick-veneer-red", label: "Red Brick Veneer", promptHint: "running-bond red clay brick veneer with mixed warm-red and burnt-orange tones, narrow recessed light-grey mortar joints, slightly varied brick faces, and a textured matte surface" },
      { id: "stucco-cream", label: "Cream Stucco", promptHint: "smooth-troweled cream-beige stucco wall finish with subtle hand-applied texture, soft warm tone, no patterning, and a uniform matte appearance" },
      { id: "fiber-cement-grey", label: "Grey Fiber Cement", promptHint: "horizontal fiber-cement lap siding painted soft slate-grey with crisp 6-inch-exposure courses, very low-sheen finish, faint wood-grain embossing, and sharp shadow lines between courses" },
      { id: "board-batten-black", label: "Black Board & Batten", promptHint: "matte-black vertical board-and-batten siding with wide painted panels separated by narrow raised vertical battens, low-sheen finish, and crisp shadow lines along every batten" },
    ],
  },
  {
    id: "exterior-paint",
    label: "Exterior Paint",
    scope: {
      kind: "exterior",
      targetDescription: "the painted color of the primary exterior wall surface on the main subject house — only the wall-paint color changes, the underlying material/texture stays exactly the same",
      preserveHints: "the underlying siding texture and pattern (clapboard reveal, brick face, stucco texture, etc.), the roof, gutters, soffits, windows, doors, trim, shutters, foundation, porches, landscaping, and any neighboring property",
      structureNote: "- Preserve every existing wall texture and pattern exactly — only the color of the painted finish on the walls changes. Trim, fascia, corner boards, and accent elements keep their original color unless they share the same painted surface as the wall.",
      coverageNote: "- Recolor every visible section of the painted wall siding edge-to-edge. Stop cleanly at trim, windows, doors, the roofline, and the foundation.",
    },
    options: [
      { id: "warm-white", label: "Warm White", promptHint: "soft warm-white exterior paint finish with a neutral creamy undertone, low-sheen satin finish, and uniform tonal coverage", solidColor: "#f1ebdc" },
      { id: "charcoal", label: "Charcoal", promptHint: "deep charcoal-grey exterior paint finish with a slightly cool undertone, matte finish, and even pigment coverage", solidColor: "#3a3d42" },
      { id: "sage-green", label: "Sage Green", promptHint: "muted sage-green exterior paint finish with a soft grey-green undertone, low-sheen satin finish, and even coverage", solidColor: "#9aa78a" },
      { id: "navy-blue", label: "Navy Blue", promptHint: "rich navy-blue exterior paint finish with deep blue saturation, satin finish, and uniform pigment coverage", solidColor: "#1f2b46" },
    ],
  },
  {
    id: "fence",
    label: "Fence",
    scope: {
      kind: "exterior",
      targetDescription: "the perimeter fence around the property — the dominant fencing material visible along the property line",
      preserveHints: "the house, garage, roof, driveway, walkways, lawn, garden beds, trees, shrubs, sky, sidewalks, road, and any neighboring property or structure",
      coverageNote: "- Replace every visible section of the fence with the new material, edge-to-edge, including post caps, rails, and panels. Preserve gates as fence sections unless they are clearly a separate structure.",
    },
    options: [
      { id: "wood-privacy", label: "Wood Privacy", promptHint: "vertical cedar wood-privacy fence with tight-butted 6-inch boards, natural honey-brown wood-grain tone, dog-eared tops, and a horizontal capping rail" },
      { id: "vinyl-white", label: "White Vinyl", promptHint: "crisp white vinyl privacy fence with smooth tongue-and-groove panels, decorative scalloped top trim, low-sheen finish, and clean rectangular post caps" },
      { id: "metal-black", label: "Black Metal", promptHint: "matte-black aluminum picket fence with evenly spaced vertical bars, slim rectangular top and bottom rails, decorative pyramid post caps, and a low-sheen finish" },
      { id: "chain-link", label: "Chain Link", promptHint: "galvanized silver-grey chain-link fence with diamond-mesh weave, slim round metal posts and top rail, no slats, and a clean utilitarian appearance" },
    ],
  },
  {
    id: "walkway",
    label: "Walkway",
    scope: {
      kind: "exterior",
      targetDescription: "the paved walkway from the public sidewalk/driveway to the front entry of the house — the pedestrian path only, not the driveway",
      preserveHints: "the driveway, lawn, landscaping, garden beds, planters, porch, steps, house walls, foundation, doors, and any neighboring property",
      coverageNote: "- Replace the entire walkway surface with the new material edge-to-edge. Stop cleanly at the lawn, driveway, sidewalk, and front step or porch.",
    },
    options: [
      { id: "pavers", label: "Brick Pavers", promptHint: "rectangular clay pavers in warm terracotta tones laid in a tight herringbone pattern with thin sand-swept joints and slightly varied brick faces" },
      { id: "flagstone", label: "Flagstone", promptHint: "irregular natural flagstone slabs in mixed grey, sand, and slate tones with random-shape jigsaw layout, hand-chipped edges, and earth-toned mortar joints" },
      { id: "concrete", label: "Poured Concrete", promptHint: "smooth light-grey poured-concrete walkway with a broom-finished matte surface, saw-cut control joints, and uniform tonal coverage" },
      { id: "gravel", label: "Pea Gravel", promptHint: "warm-toned pea-gravel walkway with rounded mixed-tone pebbles in soft cream-tan-grey range, even loose-fill surface, and slightly compacted appearance" },
    ],
  },
  {
    id: "shutters",
    label: "Shutters",
    scope: {
      kind: "exterior",
      targetDescription: "the decorative window shutters flanking each window on the main subject house — only the shutter panels themselves, not the windows or wall",
      preserveHints: "the windows themselves, window frames, sashes, glass, mullions, sills, wall siding, trim, roof, doors, garage, landscaping, and any neighboring property",
      structureNote: "- Preserve the exact outline, position, and proportion of every existing shutter. Do not add shutters to windows that have none, and do not remove shutters from windows that have them.",
      coverageNote: "- Apply the new shutter style identically to every shutter on the house so the result reads as a coordinated set.",
    },
    options: [
      { id: "vinyl-black", label: "Black Vinyl Louvered", promptHint: "matte-black vinyl louvered shutter panels with closely spaced horizontal louver slats, low-sheen finish, slim flat outer frame, and uniform proportions" },
      { id: "wood-natural", label: "Natural Wood Board", promptHint: "warm honey-stained vertical wood-board shutter panels with visible vertical grain, two slim horizontal back-batten cross-pieces, and a low-sheen oiled finish" },
      { id: "raised-panel-white", label: "White Raised Panel", promptHint: "crisp white painted raised-panel shutter panels with two stacked rectangular raised panels per shutter, slim flat outer frame, and a satin painted finish" },
      { id: "louvered-bronze", label: "Bronze Louvered", promptHint: "warm bronze-painted louvered shutter panels with closely spaced horizontal louver slats, satin metallic finish, and slim flat outer frame" },
    ],
  },

  // ─── BACKYARD / OUTDOOR (generic builder) ────────────────────────────────
  {
    id: "pool",
    label: "Pool",
    scope: {
      kind: "exterior",
      targetDescription: "the in-ground swimming pool — the water surface, pool finish/liner, and pool coping edge",
      preserveHints: "the surrounding patio, deck, lawn, landscaping, fence, house, sky, furniture, planters, and any other backyard features",
      structureNote: "- Preserve the exact pool shape, position, and footprint. Do not resize or reshape the pool.",
      coverageNote: "- Apply the new pool finish to every visible portion of the water surface, the pool walls visible beneath the water, and the coping edge that frames the pool.",
    },
    options: [
      { id: "in-ground-concrete", label: "Concrete Plaster", promptHint: "in-ground swimming pool with classic light-blue plaster finish, slightly textured matte surface beneath crystal-clear water, smooth concrete coping in light grey, and gentle water ripples" },
      { id: "fiberglass-blue", label: "Fiberglass Aqua", promptHint: "in-ground fiberglass swimming pool with smooth glossy aqua-blue gelcoat finish, sharp clean pool edges, crystal-clear water with subtle reflections, and a matching wide aqua-blue tile coping" },
      { id: "vinyl-liner", label: "Vinyl Liner Mosaic", promptHint: "in-ground swimming pool with a printed vinyl liner showing a soft blue mosaic-tile pattern, smooth waterline, gentle ripples on clear water, and a flat concrete coping in light beige" },
      { id: "plunge-dark", label: "Dark Plunge", promptHint: "small rectangular plunge pool with a deep charcoal-grey plaster finish that makes the water appear deep teal-black, sharp modern square coping in matte stone, and minimal ripples" },
    ],
  },
  {
    id: "patio",
    label: "Patio",
    scope: {
      kind: "exterior",
      targetDescription: "the paved patio surface adjacent to or behind the house — the contiguous outdoor flooring used for seating and entertaining",
      preserveHints: "the house walls, doors, windows, roof, lawn, garden beds, landscaping, fence, pool, deck, outdoor furniture (preserved in place), planters, and any neighboring property",
      coverageNote: "- Cover the entire patio surface edge-to-edge with the new material. Paint the new material around and underneath any furniture, planters, or fixtures that remain in place.",
    },
    options: [
      { id: "stamped-concrete-grey", label: "Stamped Concrete", promptHint: "grey concrete patio with a deeply imprinted random-ashlar slate pattern of irregular rectangular sections, chiseled-edge texture inside each panel, and a low-sheen finish" },
      { id: "pavers-warm", label: "Warm Pavers", promptHint: "rectangular concrete pavers in mixed warm cream-tan-brown tones laid in a tight running-bond pattern with thin sand-swept joints and slightly varied surface texture" },
      { id: "flagstone-natural", label: "Natural Flagstone", promptHint: "irregular natural flagstone slabs in mixed grey-sand-slate tones with random-shape jigsaw layout, hand-chipped edges, and earth-toned mortar joints" },
      { id: "porcelain-tile-large", label: "Large Porcelain Tile", promptHint: "large-format outdoor porcelain tile in soft warm grey with a subtle stone-look texture, thin uniform dark grout lines forming a clean grid, and a low-sheen matte finish" },
    ],
  },
  {
    id: "deck",
    label: "Deck",
    scope: {
      kind: "exterior",
      targetDescription: "the raised wooden or composite deck surface attached to the house — the deck boards and visible railing posts/balusters",
      preserveHints: "the house walls, doors, windows, roof, lawn, landscaping, fence, pool, patio, outdoor furniture (preserved in place), planters, and any neighboring property",
      coverageNote: "- Replace every deck board, fascia, riser, and railing element with the new material. Stop cleanly where the deck meets the house wall, the ground, or the patio.",
    },
    options: [
      { id: "composite-grey", label: "Grey Composite", promptHint: "modern composite deck boards in cool slate-grey with subtle wood-grain embossing, hidden fasteners, slim consistent gaps between boards, and matching slate-grey railings with horizontal stainless cable rails" },
      { id: "pressure-treated-natural", label: "Pressure-Treated Wood", promptHint: "classic pressure-treated pine deck boards with a natural honey-tan tone, visible knots and wood grain, slim gaps between boards, and matching wood balusters and rails" },
      { id: "ipe-hardwood", label: "Ipe Hardwood", promptHint: "premium ipe hardwood deck boards with rich deep-brown chocolate tones, fine straight wood grain, oiled satin finish, slim consistent gaps, and matching ipe railings" },
      { id: "painted-grey", label: "Painted Grey", promptHint: "deck boards painted soft warm-grey with a satin enamel finish, faint wood-grain showing through, slim gaps between boards, and matching painted balusters with white capping rails" },
    ],
  },
  {
    id: "landscaping",
    label: "Landscaping",
    scope: {
      kind: "exterior",
      targetDescription: "the landscaping in front of the main subject house — the lawn, garden beds, mulch, gravel, and ornamental plant areas around the foundation and along the walkway",
      preserveHints: "the house walls, doors, windows, roof, driveway, walkways, fences, mailbox, lighting fixtures, large mature trees, and any neighboring property",
      coverageNote: "- Apply the new landscaping treatment to the lawn area, foundation beds, and parking-strip areas. Preserve large mature trees and any existing hardscape elements.",
    },
    options: [
      { id: "manicured-lawn", label: "Manicured Lawn", promptHint: "macro top-down photograph of a manicured Kentucky-bluegrass lawn surface — fine even-cut grass blades 2 inches tall, deep saturated green color with subtle yellow-green highlights, individual blade detail visible across the whole frame, no soil patches, no weeds" },
      { id: "mulch-beds-shrubs", label: "Mulch Beds with Shrubs", promptHint: "tidy dark-brown shredded hardwood mulch in clean curved foundation beds, low evergreen boxwood and azalea shrubs planted at even intervals, and crisp spade-cut edges separating mulch from lawn" },
      { id: "xeriscape-gravel", label: "Xeriscape Gravel", promptHint: "drought-tolerant xeriscape with warm tan and rust-colored crushed-rock ground cover, scattered ornamental grasses and small succulents in clusters, and large smooth river stones placed as accents" },
      { id: "river-rock", label: "River Rock", promptHint: "decorative river-rock ground cover in mixed grey, slate, and sand tones with rounded rocks ranging from golf-ball to fist size, evenly spread across the bed, and clean edges along the lawn" },
    ],
  },
  {
    id: "pergola",
    label: "Pergola / Gazebo",
    scope: {
      kind: "exterior",
      targetDescription: "the freestanding or attached pergola/gazebo structure over the patio, deck, or garden — its posts, beams, and roof rafters",
      preserveHints: "the house, patio, deck, pool, lawn, landscaping, fence, sky, outdoor furniture beneath the pergola, and any neighboring property",
      structureNote: "- Preserve the existing footprint, height, and silhouette of the pergola. Do not resize or relocate posts, beams, or the roof.",
      coverageNote: "- Replace every post, beam, rafter, and decorative element of the pergola with the new material and finish.",
    },
    options: [
      { id: "cedar-natural", label: "Natural Cedar", promptHint: "freestanding pergola built from natural cedar timbers with warm honey-brown wood-grain tone, square chunky posts, doubled cross-beams, evenly spaced top rafters with curved decorative ends, and an oiled satin finish" },
      { id: "white-painted", label: "White Painted", promptHint: "freestanding pergola painted crisp warm-white with square posts, doubled cross-beams, evenly spaced top rafters with clean square ends, and a satin enamel finish" },
      { id: "black-aluminum-modern", label: "Black Aluminum", promptHint: "modern matte-black aluminum pergola with slim square posts, thin clean horizontal beams, closely spaced slim rafters forming a louvered top, and a low-sheen powder-coat finish" },
      { id: "stained-walnut", label: "Stained Walnut", promptHint: "freestanding pergola built from rich walnut-stained heavy timbers with deep cocoa-brown tones, prominent wood-grain, chunky posts, doubled cross-beams, decoratively shaped rafter ends, and a satin oiled finish" },
    ],
  },

  // ─── INTERIOR (generic builder, frame-interior) ──────────────────────────
  {
    id: "flooring",
    label: "Flooring",
    scope: {
      kind: "interior",
      targetDescription: "the floor surface of the room — the contiguous walkable flooring material covering the room floor",
      preserveHints: "the walls, baseboards, doors, doorframes, ceiling, windows, window trim, furniture, rugs (preserved in place), cabinets, fixtures, lighting, and any decor",
      coverageNote: "- Cover the entire floor edge-to-edge with the new material. Paint the new flooring around and underneath any furniture, rugs, or fixtures that remain in place.",
    },
    options: [
      { id: "oak-hardwood", label: "Oak Hardwood", promptHint: "classic 4-inch-wide white-oak hardwood plank flooring with warm honey-natural tone, visible straight wood grain, satin polyurethane finish, and tight uniform plank joints" },
      { id: "walnut-hardwood", label: "Walnut Hardwood", promptHint: "wide 5-inch walnut hardwood plank flooring with rich deep cocoa-brown tones, visible wood grain with occasional knots, satin matte finish, and tight plank joints" },
      { id: "lvp-grey", label: "Grey LVP", promptHint: "luxury vinyl plank flooring with cool greige-grey wood-look surface, slim plank format, micro-beveled edges, subtle wood-grain texture, and a low-sheen matte finish" },
      { id: "porcelain-tile", label: "Porcelain Tile", promptHint: "large-format porcelain floor tile with a soft warm-grey stone-look finish, thin uniform light-grey grout lines forming a clean rectangular grid, and a low-sheen matte finish" },
      { id: "polished-concrete", label: "Polished Concrete", promptHint: "polished concrete floor with cool light-grey base color, smooth glassy surface, faint trowel-pattern variation, subtle aggregate showing through, and a low-sheen sealed finish" },
    ],
  },
  {
    id: "carpet",
    label: "Carpet",
    scope: {
      kind: "interior",
      targetDescription: "the carpeted floor surface of the room — the contiguous carpet material covering the room floor",
      preserveHints: "the walls, baseboards, doors, doorframes, ceiling, windows, window trim, furniture, area rugs (preserved in place), cabinets, fixtures, lighting, and any decor",
      coverageNote: "- Cover the entire carpeted floor edge-to-edge with the new style. Paint the new carpet around and underneath any furniture or fixtures that remain in place.",
    },
    options: [
      { id: "plush-beige", label: "Plush Beige", promptHint: "wall-to-wall plush cut-pile carpet in soft warm-beige tone, dense even pile, slight surface sheen from light, and a uniform luxurious appearance" },
      { id: "berber-grey", label: "Berber Grey", promptHint: "macro close-up texture sample of grey berber loop-pile carpet — densely packed uncut yarn loops in mixed warm-grey and cream tones, tight uniform loop pattern, visible looped fiber detail filling the entire frame" },
      { id: "frieze-cream", label: "Frieze Cream", promptHint: "wall-to-wall frieze twisted-pile carpet in soft creamy off-white tone with relaxed twisted yarns, soft texture, slight irregularity, and a casual matte appearance" },
      { id: "patterned-geometric", label: "Geometric Patterned", promptHint: "wall-to-wall low-pile patterned carpet with a subtle geometric diamond-trellis pattern in soft greige and ivory tones, smooth flat surface, and a tailored designer appearance" },
    ],
  },
  {
    id: "interior-walls",
    label: "Interior Walls",
    scope: {
      kind: "interior",
      targetDescription: "the painted color of the main interior wall surfaces in the room — only the wall-paint color changes, the underlying wall texture stays the same",
      preserveHints: "the floor, ceiling, baseboards, trim, crown molding, doors, doorframes, windows, window trim, furniture, fixtures, lighting, art, and any decor",
      structureNote: "- Preserve every existing wall texture and architectural detail exactly — only the color of the painted finish on the walls changes. Trim, baseboards, crown molding, and doors keep their original color.",
      coverageNote: "- Recolor every visible section of the main wall surface edge-to-edge. Stop cleanly at trim, baseboards, crown molding, windows, doors, and the ceiling.",
    },
    options: [
      { id: "soft-white", label: "Soft White", promptHint: "soft warm-white interior wall paint finish with a neutral creamy undertone, low-sheen eggshell finish, and uniform color coverage", solidColor: "#f5f0e6" },
      { id: "warm-greige", label: "Warm Greige", promptHint: "soft warm-greige interior wall paint finish with balanced grey-beige undertone, eggshell finish, and uniform color coverage", solidColor: "#cbc1b3" },
      { id: "deep-charcoal", label: "Deep Charcoal", promptHint: "deep charcoal-grey interior wall paint finish with a slightly cool undertone, matte finish, and uniform pigment coverage", solidColor: "#3a3e44" },
      { id: "sage-green", label: "Sage Green", promptHint: "muted sage-green interior wall paint finish with a soft grey-green undertone, eggshell finish, and uniform pigment coverage", solidColor: "#a5b29a" },
    ],
  },
  {
    id: "stairs",
    label: "Stairs",
    scope: {
      kind: "interior",
      targetDescription: "the stairs — the treads, risers, and stringers of the staircase",
      preserveHints: "the handrail and balusters (unless they are clearly painted/stained the same as the treads), walls, floor at the top and bottom of the stairs, baseboards, trim, light fixtures, and any decor",
      structureNote: "- Preserve the exact step count, dimensions, geometry, and overall staircase shape. Replace surface materials/finishes only.",
      coverageNote: "- Apply the new finish to every tread, riser, and visible stringer consistently across all steps.",
    },
    options: [
      { id: "oak-natural", label: "Natural Oak Treads", promptHint: "stair treads in 1-inch-thick natural white-oak wood with honey-toned satin finish and visible straight grain, paired with crisp warm-white painted risers and matching white stringers" },
      { id: "walnut-stained", label: "Walnut Stained", promptHint: "stair treads in walnut-stained hardwood with rich deep-brown tones, visible grain, satin finish, paired with white painted risers and walnut-toned stringers" },
      { id: "painted-white", label: "Painted White", promptHint: "stair treads, risers, and stringers all painted crisp warm-white with a satin enamel finish for a unified clean look" },
      { id: "carpet-runner", label: "Carpet Runner", promptHint: "stair treads in natural oak with a centered patterned grey-and-cream wool-look carpet runner held down by polished brass stair rods, paired with painted white risers" },
    ],
  },
  {
    id: "kitchen-cabinets",
    label: "Kitchen Cabinets",
    scope: {
      kind: "interior",
      targetDescription: "the kitchen cabinetry — every visible cabinet door, drawer front, and end panel for both the lower and upper cabinet runs",
      preserveHints: "the countertops, backsplash, flooring, walls, ceiling, windows, appliances, sink, faucet, lighting, hardware (unless replaced as part of the new cabinet style), and any decor",
      structureNote: "- Preserve the exact cabinet layout, door/drawer positions, and overall kitchen geometry. Replace cabinet finishes only.",
      coverageNote: "- Apply the new cabinet style identically to every door, drawer front, and visible end panel so the result reads as a coordinated set.",
    },
    options: [
      { id: "shaker-white", label: "Shaker White", promptHint: "classic Shaker-style kitchen cabinet doors with crisp recessed center panels and slim flat outer rails, painted warm-white satin finish, and slim polished-nickel pull hardware" },
      { id: "dark-walnut-flat", label: "Dark Walnut Flat", promptHint: "modern flat-slab kitchen cabinet doors in dark-walnut wood-grain veneer with rich cocoa-brown tones, prominent straight grain, low-sheen finish, and slim brushed-bronze edge pulls" },
      { id: "two-tone-navy-white", label: "Two-Tone Navy & White", promptHint: "two-tone kitchen cabinets with crisp warm-white Shaker uppers and deep navy-blue Shaker lowers, satin paint finish on both, and slim polished-brass cup-and-bar pull hardware" },
      { id: "modern-flat-white", label: "Modern Flat White", promptHint: "macro close-up of a single ultra-modern flat-slab kitchen cabinet door panel painted crisp warm-white with a satin finish, perfectly smooth uninterrupted surface, no visible pulls or hardware, slight reveal shadow line along the door edge", solidColor: "#f5f0e6" },
    ],
  },
  {
    id: "kitchen-countertops",
    label: "Kitchen Countertops",
    scope: {
      kind: "interior",
      targetDescription: "the kitchen countertop surfaces — every visible horizontal counter run, island top, and integrated backsplash ledge where present",
      preserveHints: "the cabinets, backsplash (unless integrated with the countertop), flooring, walls, ceiling, windows, appliances, sink, faucet, lighting, and any decor",
      structureNote: "- Preserve the exact countertop footprint, edge profile, and overall kitchen layout. Replace the surface material only.",
      coverageNote: "- Apply the new countertop material identically to every counter run, island, and integrated splash so the result reads as a coordinated set.",
    },
    options: [
      { id: "white-quartz", label: "White Quartz", promptHint: "engineered-quartz countertop with a crisp warm-white background and subtle grey veining, smooth polished surface, slight depth and shimmer, and crisp eased edges" },
      { id: "calacatta-marble", label: "Calacatta Marble", promptHint: "Calacatta marble countertop with a bright-white background and bold dramatic grey-and-gold veining, smooth honed surface, and crisp eased edges" },
      { id: "black-granite", label: "Black Granite", promptHint: "deep-black granite countertop with subtle silver and tan flecking, smooth polished surface, slight reflective sheen, and crisp eased edges" },
      { id: "butcher-block", label: "Butcher Block", promptHint: "warm honey-toned maple butcher-block countertop with end-grain rectangular block pattern, visible wood grain, satin oiled finish, and slim rounded edges" },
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

// Disk path (relative to web app's working dir) where the built-in reference
// image lives. Web reads from disk in API routes; mobile never calls this.
export function builtinReferenceDiskPath(
  categoryId: CategoryId | string,
  optionId: string,
): string {
  return `reference-images/${categoryId}/${optionId}/image.png`;
}

// URL for fetching the built-in reference image from the web app's
// GET /api/reference/[category]/[option] route. Used by mobile (and by
// any web client that needs a fetchable URL rather than a disk path).
export function builtinReferenceUrl(
  apiBase: string,
  categoryId: CategoryId | string,
  optionId: string,
): string {
  return `${apiBase.replace(/\/$/, "")}/api/reference/${categoryId}/${optionId}`;
}
