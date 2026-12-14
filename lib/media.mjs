// All site media is served same-origin from /media/<key>, backed by the SUPHY_MEDIA R2 binding.
export const MEDIA_PATH = "/media/";
// Fallback while SUPHY_MEDIA is not bound: the bucket's public r2.dev address.
// Override with SUPHY_MEDIA_BASE (for example a custom domain) without changing pages.
export const LEGACY_MEDIA_BASE = "https://pub-a886d783a3d846509b925a6f46147540.r2.dev/";
export const MEDIA_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*(?:\/[a-z0-9][a-z0-9_-]*)*\.(?:png|webp|jpe?g|mp3|m4a|ogg|wav)$/i;
