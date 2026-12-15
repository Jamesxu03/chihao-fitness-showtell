/**
 * Dish photographs, by recipe id. The first three are the ones in the Figma file
 * ("Tonight · 1440 · Final"), cut from its one image into a file each (public/dishes).
 * A recipe without a photo shows the pot on a quiet tile instead; to add one, drop a
 * square JPEG into public/dishes and add a line here. Safe to import from client code.
 */
export const DISH_PHOTO: Record<string, string> = {
  "hoisin-beef-noodles": "/dishes/hoisin-beef-noodles.jpg",
  "one-pan-lasagne": "/dishes/one-pan-lasagne.jpg",
  "cacciatore-orzo": "/dishes/cacciatore-orzo.jpg",
  // AI-generated illustration matched to the original dish photos.
  "marcella-bolognese": "/dishes/marcella-bolognese.jpg",
};
