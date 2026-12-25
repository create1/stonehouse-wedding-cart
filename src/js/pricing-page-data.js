/**
 * Machine-readable extract of pricing.html.
 * Catering, beverage, floral, and add-on names, descriptions, options, and prices
 * in the package builder come from this file, which mirrors that page.
 */

export const PRICING_PAGE = {
  source: "pricing.html",
  venue: {
    name: "Full Building Buyout",
    description:
      "Exclusive full-building buyout includes our full AV system, built-in bar, bridal suite, and on-site coordination support. All 6 spaces: Lounge, Great Hall, Show Room, Courtyard, Cavern & Parlour.",
    includes: "Exclusive all-day access · All 6 spaces",
    // Weekend rate is the pricing-page weekend rate. Weekday rates follow the
    // current venue schedule: Monday–Thursday $6,000, Friday $6,500.
    rates: {
      monThu: 6000,
      friday: 6500,
      saturday: 10000,
      sunday: 10000,
    },
  },
  catering: {
    lead:
      "All packages include a salad course. Choose 1 or 2 proteins — when 2 are selected, the per-person price is the average of both. A 25% service fee is applied to all food services.",
    includesNote: "All catering prices include plates, flatware, and all necessary catering rentals.",
    proteins: [
      {
        id: "vegetarian",
        name: "Vegetarian",
        pricePerPerson: 45,
        description: "Seasonal vegetable entree",
        includes: ["Salad course included", "All rentals included"],
        image: "src/images/food/vegan-entree.avif",
      },
      {
        id: "chicken",
        name: "Chicken",
        pricePerPerson: 55,
        description: "Expertly prepared chicken",
        includes: ["Salad course included", "All rentals included"],
        image: "src/images/food/Food1.avif",
      },
      {
        id: "fish",
        name: "Fish",
        pricePerPerson: 65,
        description: "Fresh fish selection",
        includes: ["Salad course included", "All rentals included"],
        image: "src/images/food/fish-plate.avif",
      },
      {
        id: "steak",
        name: "Steak",
        pricePerPerson: 75,
        description: "Premium steak cuts",
        includes: ["Salad course included", "All rentals included"],
        image: "src/images/food/steak-dish.avif",
        badge: "Premium",
      },
    ],
    serviceStyles: [
      { id: "buffet", name: "Buffet", upcharge: 0, priceLabel: "Included", description: "Self-serve stations" },
      {
        id: "familyStyle",
        name: "Family Style",
        upcharge: 10,
        priceLabel: "+$10/person",
        description: "Shared platters served at each table",
      },
      {
        id: "plated",
        name: "Plated",
        upcharge: 10,
        priceLabel: "+$10/person",
        description: "Full table service · highest entree price applies to all guests",
        usesMaxProteinPrice: true,
      },
    ],
    sides: {
      name: "Additional Side Dishes",
      pricePerPerson: 6,
      unitLabel: "per side",
      description:
        "Garlic Mashed Potatoes, Truffle Mac & Cheese, Roasted Vegetables, Rice Pilaf, Grilled Asparagus & more — final selections confirmed during planning",
      options: [
        "Garlic Mashed Potatoes",
        "Truffle Mac & Cheese",
        "Roasted Vegetables",
        "Rice Pilaf",
        "Grilled Asparagus",
      ],
    },
    appetizers: {
      name: "Passed Appetizers",
      pricePerPerson: 5,
      unitLabel: "per appetizer",
      description:
        "Bruschetta, Shrimp Cocktail, Caprese Skewers, Mini Sliders, Stuffed Mushrooms, Spring Rolls & more — final selections confirmed during planning",
      options: [
        "Bruschetta",
        "Shrimp Cocktail",
        "Caprese Skewers",
        "Mini Sliders",
        "Stuffed Mushrooms",
        "Spring Rolls",
      ],
    },
    dessert: {
      name: "Dessert Course",
      pricePerPerson: 10,
      description: "Cake Cutting Service, Plated Dessert, or Dessert Bar — final selection confirmed during planning",
      options: ["Cake Cutting Service", "Plated Dessert", "Dessert Bar"],
    },
    outsideCatering: {
      id: "outside",
      name: "Outside Catering",
      price: 1000,
      priceLabel: "$1,000 flat",
      description: "Approved vendors only · Includes kitchen access & coordination. Replaces in-house catering.",
    },
  },
  beverages: {
    lead: "Optional but highly recommended. A 25% service fee applies to all bar packages.",
    packages: [
      {
        id: "beer-wine",
        name: "Beer & Wine",
        pricePerPerson: 40,
        description: "4-hour bar service",
        includes: ["Domestic & imported beer", "Red & white wine", "4-hour bar service", "Professional bartender"],
        image: "src/images/beverage/beer-wine.png",
      },
      {
        id: "premium",
        name: "Premium",
        pricePerPerson: 50,
        description: "4-hour bar service",
        includes: ["Premium beer selection", "Premium wine selection", "Full liquor bar", "4-hour bar service"],
        image: "src/images/beverage/BeverageCatering.avif",
        badge: "Most Popular",
      },
      {
        id: "top-shelf",
        name: "Top Shelf",
        pricePerPerson: 60,
        description: "5-hour bar service",
        includes: ["Craft beer selection", "Premium wine selection", "Top-shelf liquor", "5-hour bar service"],
        image: "src/images/beverage/BeverageCatering2.avif",
      },
    ],
  },
  florals: {
    lead: "Curated floral packages through our preferred vendor. Custom requests available upon inquiry.",
    taxNote: "Tax-Exempt",
    image: "src/images/floral/classic-wedding-floral.png",
    packages: [
      {
        id: "intimate",
        name: "Intimate",
        price: 1500,
        includes: ["Bridal bouquet", "4 bridesmaid bouquets", "5 boutonnieres", "Centerpieces (10 tables)"],
      },
      {
        id: "classic",
        name: "Classic",
        price: 2500,
        includes: [
          "Everything in Intimate",
          "Ceremony arch flowers",
          "Cocktail arrangements",
          "Centerpieces (15 tables)",
        ],
      },
      {
        id: "elegant",
        name: "Elegant",
        price: 5000,
        includes: [
          "Everything in Classic",
          "Premium flower varieties",
          "Large ceremony installations",
          "Centerpieces (25 tables)",
        ],
        badge: "Popular",
      },
      {
        id: "luxury",
        name: "Luxury",
        price: 10000,
        includes: [
          "Everything in Elegant",
          "Premium imported flowers",
          "Room transformations",
          "Ceiling installations",
        ],
        badge: "Luxury",
      },
    ],
  },
  addOns: {
    lead: "Preferred vendor pricing — exclusive rates and seamless coordination. You may bring your own vendors.",
    taxNote: "All Tax-Exempt",
    services: [
      {
        id: "photography",
        name: "Professional Photography",
        price: 4500,
        icon: "fa-camera",
        includes: ["8 hours of coverage", "2 photographers", "500+ edited images"],
        note: "Tax-exempt service",
      },
      {
        id: "weddingPlanner",
        name: "Event Planning",
        price: 2500,
        icon: "fa-clipboard-list",
        includes: ["Day-of coordination", "Timeline creation", "Vendor management"],
        note: "Tax-exempt service",
      },
      {
        id: "dj",
        name: "DJ Entertainment",
        price: 2500,
        icon: "fa-music",
        includes: ["5 hours of service", "Professional sound system", "Dance floor lighting"],
        note: "Tax-exempt service",
      },
    ],
  },
  fees: {
    serviceFeeRate: 0.25,
    serviceFeeLabel: "Service Fee — 25%",
    serviceFeeNote: "Applied to all food & beverage services before tax is calculated.",
    salesTaxRate: 0.08875,
    salesTaxLabel: "Sales Tax — 8.875%",
    salesTaxNote: "Nevada City rate. Applied to taxable items only.",
  },
};

export function venueRateForISO(iso) {
  const [year, month, day] = String(iso).split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (weekday === 6) return PRICING_PAGE.venue.rates.saturday;
  if (weekday === 0) return PRICING_PAGE.venue.rates.sunday;
  if (weekday === 5) return PRICING_PAGE.venue.rates.friday;
  return PRICING_PAGE.venue.rates.monThu;
}

export function formatUSD(amount) {
  return `$${Number(amount || 0).toLocaleString("en-US")}`;
}
