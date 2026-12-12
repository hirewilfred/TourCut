/**
 * The real TourCut film shown on the landing page.
 * Assets live in public/films/french-river/ (web encode of the original promo:
 * 1600x900 H.264, ~8 MB, faststart; stills pulled from the film).
 */
const base = "/films/french-river";

export const SHOWCASE = {
  title: "Private Waterfront Timber A-Frame",
  location: "French River, Ontario",
  listingUrl: "https://www.airbnb.ca/rooms/654994343925289792",
  film: `${base}/film.mp4`,
  poster: `${base}/poster.jpg`,
  stills: {
    aerialDusk: { src: `${base}/aerial-dusk.jpg`, alt: "A-frame cabin lit up at dusk among the trees, from above" },
    greatRoom: { src: `${base}/great-room.jpg`, alt: "Timber great room with dining table and green kitchen island" },
    primaryBedroom: { src: `${base}/primary-bedroom.jpg`, alt: "King bed with yellow and navy pillows" },
    loftBedroom: { src: `${base}/loft-bedroom.jpg`, alt: "Bright A-frame bedroom with twin beds and a hanging chair" },
    washroom: { src: `${base}/washroom.jpg`, alt: "White washroom with walk-in shower and round mirrors" },
    coffee: { src: `${base}/coffee.jpg`, alt: "Coffee being poured into a mug by the window" },
    hotTub: { src: `${base}/hot-tub.jpg`, alt: "Hot tub in the snow beside the A-frame" },
    duskExterior: { src: `${base}/dusk-exterior.jpg`, alt: "A-frame roofline with string lights at dusk" },
  },
} as const;

export type Still = { src: string; alt: string };
