// Every centre below is invented for the demo. Names, areas, and phone numbers are not real.
const CENTRES = [
  {
    id: "demo-blr-samsung",
    name: "Nagara Demo Care — Samsung (sample)",
    brands: ["Samsung"],
    categories: ["phone", "television", "refrigerator", "washing_machine", "air_conditioner"],
    city: "Bengaluru",
    area: "Indiranagar (demo area)",
    distanceKm: 2.4,
    phone: "080-0000-1101",
    hours: "10:00–19:00 (sample hours)",
  },
  {
    id: "demo-blr-voltas",
    name: "Nagara Demo Care — Voltas (sample)",
    brands: ["Voltas"],
    categories: ["air_conditioner"],
    city: "Bengaluru",
    area: "Koramangala (demo area)",
    distanceKm: 4.2,
    phone: "080-0000-1102",
    hours: "10:00–18:30 (sample hours)",
  },
  {
    id: "demo-blr-multi",
    name: "Nagara Demo Care — Home appliances (sample)",
    brands: ["Multi-brand"],
    categories: ["television", "refrigerator", "washing_machine", "air_conditioner"],
    city: "Bengaluru",
    area: "Jayanagar (demo area)",
    distanceKm: 5.1,
    phone: "080-0000-1103",
    hours: "10:00–19:00 (sample hours)",
  },
  {
    id: "demo-mum-lg",
    name: "Nagara Demo Care — LG (sample)",
    brands: ["LG"],
    categories: ["television", "refrigerator", "washing_machine", "air_conditioner"],
    city: "Mumbai",
    area: "Andheri (demo area)",
    distanceKm: 3.2,
    phone: "022-0000-1104",
    hours: "10:00–19:00 (sample hours)",
  },
  {
    id: "demo-mum-apple",
    name: "Nagara Demo Care — Apple (sample)",
    brands: ["Apple"],
    categories: ["phone", "laptop"],
    city: "Mumbai",
    area: "Bandra (demo area)",
    distanceKm: 6.4,
    phone: "022-0000-1105",
    hours: "11:00–20:00 (sample hours)",
  },
  {
    id: "demo-del-voltas",
    name: "Nagara Demo Care — Voltas (sample)",
    brands: ["Voltas"],
    categories: ["air_conditioner"],
    city: "Delhi",
    area: "Karol Bagh (demo area)",
    distanceKm: 4,
    phone: "011-0000-1106",
    hours: "10:00–18:30 (sample hours)",
  },
  {
    id: "demo-del-multi",
    name: "Nagara Demo Care — Electronics (sample)",
    brands: ["Multi-brand"],
    categories: ["phone", "laptop", "television"],
    city: "Delhi",
    area: "Nehru Place (demo area)",
    distanceKm: 7.5,
    phone: "011-0000-1107",
    hours: "10:30–19:30 (sample hours)",
  },
  {
    id: "demo-hyd-sony",
    name: "Nagara Demo Care — Sony (sample)",
    brands: ["Sony"],
    categories: ["television"],
    city: "Hyderabad",
    area: "Banjara Hills (demo area)",
    distanceKm: 3.8,
    phone: "040-0000-1108",
    hours: "10:00–19:00 (sample hours)",
  },
  {
    id: "demo-hyd-ifb",
    name: "Nagara Demo Care — IFB (sample)",
    brands: ["IFB"],
    categories: ["washing_machine"],
    city: "Hyderabad",
    area: "Madhapur (demo area)",
    distanceKm: 8.2,
    phone: "040-0000-1109",
    hours: "10:00–18:30 (sample hours)",
  },
  {
    id: "demo-pun-dell",
    name: "Nagara Demo Care — Dell (sample)",
    brands: ["Dell"],
    categories: ["laptop"],
    city: "Pune",
    area: "Kothrud (demo area)",
    distanceKm: 4.4,
    phone: "020-0000-1110",
    hours: "10:00–19:00 (sample hours)",
  },
  {
    id: "demo-che-multi",
    name: "Nagara Demo Care — Household (sample)",
    brands: ["Multi-brand"],
    categories: ["phone", "laptop", "television", "refrigerator", "washing_machine", "air_conditioner"],
    city: "Chennai",
    area: "T. Nagar (demo area)",
    distanceKm: 2.9,
    phone: "044-0000-1111",
    hours: "10:00–19:00 (sample hours)",
  },
];

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"];

const DISCLAIMER = "Fictional demo listing. Not a real service centre. Do not call this number.";

function present(centre) {
  return { ...centre, disclaimer: DISCLAIMER };
}

function findCentres({ city, brand, category } = {}) {
  return CENTRES.filter((centre) => {
    if (city && centre.city !== city) return false;
    if (category && !centre.categories.includes(category)) return false;
    if (brand) {
      const wanted = brand.toLowerCase();
      const matches = centre.brands.some((item) => item.toLowerCase() === wanted || item === "Multi-brand");
      if (!matches) return false;
    }
    return true;
  })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .map(present);
}

module.exports = {
  CENTRES,
  CITIES,
  DISCLAIMER,
  findCentres,
};
