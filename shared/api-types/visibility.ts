// Per-business visibility toggles for the picker.
//
// POST /api/visibility/category — built-in category hide/show
// POST /api/visibility/option — built-in option hide/show
// POST /api/visibility/custom-category — per-business custom category hide/show

export type SetCategoryVisibilityRequest = {
  categoryId: string;
  hidden: boolean;
};
export type SetOptionVisibilityRequest = {
  categoryId: string;
  optionId: string;
  hidden: boolean;
};
export type SetCustomCategoryVisibilityRequest = {
  customCategoryId: string;
  hidden: boolean;
};

export type VisibilityResponse = { ok: true };
export type VisibilityError = { error: string };
