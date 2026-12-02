// The photos and words on the home page, menus and category headers.
// Swap a file in public/photos, or change a path here, to restyle the store.
const photo = (name: string) => `/photos/${name}.jpg`;

/** The two halves of the home page hero, left then right. */
export const hero = {
  title: "Winter, softly tailored",
  halves: [
    { image: photo("blazer-ivory-1"), alt: "Woman in an ivory wool blazer", label: "Shop new in", href: "/shop" },
    { image: photo("coat-blue-1"), alt: "Woman in a belted blue wrap coat", label: "Shop coats", href: "/shop?category=coats-jackets" },
  ],
};

/** Photo links in the Shop menu, and the two tiles at the top of the mobile menu. */
export const menus = [
  { image: photo("coat-camel-1"), label: "Coats & jackets", href: "/shop?category=coats-jackets" },
  { image: photo("shirtdress-cream-1"), label: "Dresses", href: "/shop?category=dresses" },
];

/** Category tiles on the home page, in order: one large, then three smaller. */
export const tiles = [
  { image: photo("coat-camel-1"), label: "Coats & jackets", href: "/shop?category=coats-jackets" },
  { image: photo("stripe-1"), label: "Shirts & blouses", href: "/shop?category=shirts-blouses" },
  { image: photo("jean-blue-1"), label: "Trousers & denim", href: "/shop?category=trousers-denim" },
  { image: photo("printdress-1"), label: "Dresses", href: "/shop?category=dresses" },
];

export const story = {
  image: photo("wide-knit"), title: "Layers for a short winter",
  text: "Our cold season is brief and unpredictable. These are the pieces that go on at dawn, come off by noon, and go back on after dark.",
  link: { label: "Shop sweats and knits", href: "/shop?category=sweats-knits" },
};

/** Hotspot positions are percentages of the photo. */
export const look = {
  image: photo("sweat-orange-1"), alt: "Woman in an orange sweatshirt and blue jeans", title: "Wear it together",
  items: [{ slug: "loopback-sweatshirt", x: 47, y: 52 }, { slug: "straight-jean", x: 57, y: 90 }],
};

export const festive = {
  title: "Colour for the occasion", text: "Embroidered, beaded and made to be seen moving.",
  link: { label: "Shop kameez and festive", href: "/shop?category=kameez-festive" },
  slugs: ["embroidered-kameez", "embroidered-long-dress", "net-anarkali"],
};

/** Header photo for a shop page, by category first, then department. focus is object-position. */
export const banners: Record<string, { image: string; focus?: string }> = {
  "sweats-knits": { image: photo("wide-knit") },
  "tailoring": { image: photo("wide-rack") },
  women: { image: photo("wide-light"), focus: "50% 60%" },
};

export const authPhoto = { image: photo("volume-1"), alt: "" };
