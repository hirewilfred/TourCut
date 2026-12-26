export const DEFAULT_CLOSING_TEXT = "Your next getaway starts here.";
export const DEFAULT_OFFER_PRICE = "$249 CAD";
export const SUPPORT_EMAIL = "agreco@getcrewforgeai.com";
export const CANONICAL_APP_URL = "https://www.tourcut.app";

export const MAX_LISTINGS_PER_COMMISSION = 20;
export const MAX_CLOSING_TEXT = 180;
export const MAX_NOTES = 2000;
export const MAX_URL_LENGTH = 2000;
export const MAX_HOST_NAME = 160;
export const MAX_HOST_EMAIL = 254;
export const MAX_OFFER_PRICE = 80;
export const MAX_PITCH_NOTES = 2000;

// Render pipeline (see worker/): photos live in the private "listing-photos" bucket.
export const PHOTO_BUCKET = "listing-photos";
export const PREVIEW_PHOTOS = 3; // free watermarked preview uses exactly 3 photos
export const MIN_FULL_PHOTOS = 4;
export const MAX_FULL_PHOTOS = 12;
export const MAX_ENHANCE_PHOTOS = 12; // "Enhance photos" takes 1 to 12
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_PATH_PATTERN = /^uploads\/[0-9a-f-]{36}\/\d{2}\.(jpg|png)$/;
// Hosts upload into their own folder: hosts/<user id>/<batch id>/<nn>.jpg
export const HOST_MIN_PHOTOS = 3;
export const HOST_MAX_PHOTOS = 12;
export const MIN_PASSWORD_LENGTH = 8;

export const SUPABASE_URL_FALLBACK = "https://bmwlwrondakkgyppppox.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY_FALLBACK =
  "sb_publishable_Ywwca3yYJM9E1r47wAzHVg_qPic4y0p";
