// Demo donor registry. In production this is replaced by an opt-in donor
// database; every record here is fictional and labelled as demo data.
export const DONORS = [
  { id: "D-101", name: "Adaeze O.", bloodType: "O-", city: "Lagos", area: "Ikeja", lastDonationDaysAgo: 140, phone: "+2348000000101" },
  { id: "D-102", name: "Tunde B.", bloodType: "O-", city: "Lagos", area: "Surulere", lastDonationDaysAgo: 95, phone: "+2348000000102" },
  { id: "D-103", name: "Fatima S.", bloodType: "O+", city: "Lagos", area: "Lekki", lastDonationDaysAgo: 210, phone: "+2348000000103" },
  { id: "D-104", name: "Chidi E.", bloodType: "A+", city: "Lagos", area: "Yaba", lastDonationDaysAgo: 61, phone: "+2348000000104" },
  { id: "D-105", name: "Blessing A.", bloodType: "B+", city: "Abuja", area: "Wuse", lastDonationDaysAgo: 180, phone: "+2348000000105" },
  { id: "D-106", name: "Ibrahim M.", bloodType: "O+", city: "Abuja", area: "Garki", lastDonationDaysAgo: 45, phone: "+2348000000106" },
  { id: "D-107", name: "Ngozi K.", bloodType: "AB+", city: "Lagos", area: "Ajah", lastDonationDaysAgo: 300, phone: "+2348000000107" },
  { id: "D-108", name: "Segun A.", bloodType: "A-", city: "Lagos", area: "Ikorodu", lastDonationDaysAgo: 120, phone: "+2348000000108" },
  { id: "D-109", name: "Halima Y.", bloodType: "B-", city: "Abuja", area: "Maitama", lastDonationDaysAgo: 88, phone: "+2348000000109" },
  { id: "D-110", name: "Emeka N.", bloodType: "O+", city: "Port Harcourt", area: "GRA", lastDonationDaysAgo: 160, phone: "+2348000000110" },
];

// Red-cell compatibility: recipient type -> donor types that can give.
export const COMPATIBLE = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};
