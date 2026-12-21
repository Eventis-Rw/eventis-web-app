import type { IconName } from "../web/icons";

type AdvertisementFact = {
  icon: IconName;
  title: string;
  description: string;
  promoCode?: boolean;
};

export type Advertisement = {
  slug: string;
  badge: string;
  offer: string;
  title: string;
  description: string;
  action: string;
  image: string;
  imageAlt: string;
  heroTitle: string;
  heroDescription: string;
  seller: string;
  sellerDescription: string;
  offerTitle: string;
  offerDescription: string;
  promoCode?: string;
  fields: { label: string; value: string }[];
  detailAction: string;
  detailHref: string;
  finePrint: string;
  facts: AdvertisementFact[];
};

export const advertisements: Advertisement[] = [
  {
    slug: "travalis-rides",
    badge: "Sponsored Partner",
    offer: "20% Off Tonight",
    title: "Travalis Rides",
    description:
      "Book a ride with Travalis and save 20% on your BK Arena trip with code EVENTIS20.",
    action: "Get rides",
    image: "/rides-ad.jpeg",
    imageAlt: "Travalis Rides logo",
    heroTitle: "Travalis Event Rides",
    heroDescription:
      "Skip parking queues at BK Arena, Kigali Convention Centre, and Kimihurura venues. Book a dedicated evening ride with upfront pricing and priority drop-off zones near the main gate.",
    seller: "Travalis technologies",
    sellerDescription: "Official Eventis Mobility Partner",
    offerTitle: "20% Off Ride",
    offerDescription: "Applied automatically tonight",
    promoCode: "EVENTIS20",
    fields: [
      { label: "Pickup location", value: "KG 541 Street, Kimihurura" },
      {
        label: "Event destination",
        value: "BK Arena — Kigali Sunset Sessions",
      },
    ],
    detailAction: "Book a Ride",
    detailHref: "/events",
    finePrint:
      "Fulfilled by Travalis technologies · Cancel anytime before pickup",
    facts: [
      {
        icon: "pin",
        title: "Priority Gate Drop-off",
        description: "BK Arena & KCC",
      },
      {
        icon: "clock",
        title: "Evening Hours",
        description: "5:00 PM – 2:00 AM",
      },
      {
        icon: "ticket",
        title: "Promo Code",
        description: "EVENTIS20",
        promoCode: true,
      },
    ],
  },
  {
    slug: "sell-out-faster",
    badge: "Eventis Pro",
    offer: "0% Fees",
    title: "Sell Out Faster",
    description: "Zero platform fees on your next event.",
    action: "Launch Event",
    image: "/event-poster-3.jpg",
    imageAlt: "Iteka African Cultural Festival poster",
    heroTitle: "Sell Out Faster",
    heroDescription:
      "Publish your next event with Eventis Pro. Reach local audiences, share event details, and keep platform fees at zero for your next event.",
    seller: "Eventis Pro",
    sellerDescription: "Event publishing tools for organisers",
    offerTitle: "0% Platform Fees",
    offerDescription: "For your next event",
    fields: [],
    detailAction: "Launch Event",
    detailHref: "/business/create",
    finePrint: "Create an event in Eventis Pro and share it with your audience.",
    facts: [
      {
        icon: "ticket",
        title: "Platform Fees",
        description: "0% on your next event",
      },
      {
        icon: "clock",
        title: "Quick Setup",
        description: "Add details and publish",
      },
      {
        icon: "people",
        title: "Reach More People",
        description: "Share with Eventis audiences",
      },
    ],
  },
  {
    slug: "kigali-rooftop-tables",
    badge: "Sponsored Partner",
    offer: "Tonight · 7 PM",
    title: "Kigali Rooftop Tables",
    description: "Pre-show dinner and skyline views near the venue.",
    action: "Reserve Table",
    image: "/event-poster-2.jpg",
    imageAlt: "Africa's Business Heroes summit poster",
    heroTitle: "Kigali Rooftop Tables",
    heroDescription:
      "Enjoy pre-show dinner and Kigali skyline views before the evening's event. Reserve a table for a relaxed meal near Kigali Convention Centre.",
    seller: "Kigali Rooftop Tables",
    sellerDescription: "Official Eventis hospitality partner",
    offerTitle: "Tonight at 7 PM",
    offerDescription: "Pre-show dinner reservations",
    fields: [
      { label: "Venue", value: "Kigali Rooftop Tables" },
      { label: "Reservation time", value: "Tonight · 7:00 PM" },
    ],
    detailAction: "Reserve Table",
    detailHref: "/events",
    finePrint: "Reservation details are provided by the venue partner.",
    facts: [
      {
        icon: "pin",
        title: "Near the Venue",
        description: "Kigali Convention Centre",
      },
      {
        icon: "clock",
        title: "Dinner Service",
        description: "Tonight from 7:00 PM",
      },
      {
        icon: "people",
        title: "Rooftop Seating",
        description: "Skyline dining",
      },
    ],
  },
];
