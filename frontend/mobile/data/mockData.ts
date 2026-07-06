export interface Job {
  id: string;
  title: string;
  skill: string;
  contractorName: string;
  location: string;
  city: string;
  salary: number;
  salaryType: "day" | "month";
  postedDaysAgo: number;
  isVerified: boolean;
  isUrgent: boolean;
  workers: number;
  duration: string;
}

export interface Worker {
  id: string;
  name: string;
  skill: string;
  skills: string[];
  experience: number;
  location: string;
  city: string;
  dailyRate: number;
  rating: number;
  reviews: number;
  jobsDone: number;
  isVerified: boolean;
  isAvailable: boolean;
  languages: string[];
}

export interface Contractor {
  id: string;
  name: string;
  company: string;
  city: string;
  rating: number;
  reviews: number;
  projectsDone: number;
  specialties: string[];
  isVerified: boolean;
  minBudget: number;
  maxBudget: number;
  yearsActive: number;
}

export const SKILLS = [
  "All",
  "Mason",
  "Electrician",
  "Carpenter",
  "Plumber",
  "Painter",
  "Steel Fixer",
  "Welder",
  "Tile Worker",
  "Civil Sup.",
  "Foreman",
];

export const CITIES = [
  "All Cities",
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Pune",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Kochi",
];

export const JOBS: Job[] = [
  {
    id: "j1",
    title: "Senior Mason Required",
    skill: "Mason",
    contractorName: "Rajesh Builders",
    location: "Andheri West",
    city: "Mumbai",
    salary: 750,
    salaryType: "day",
    postedDaysAgo: 1,
    isVerified: true,
    isUrgent: true,
    workers: 3,
    duration: "3 months",
  },
  {
    id: "j2",
    title: "Electrician – Residential Project",
    skill: "Electrician",
    contractorName: "Green Homes Construction",
    location: "Koramangala",
    city: "Bengaluru",
    salary: 900,
    salaryType: "day",
    postedDaysAgo: 2,
    isVerified: true,
    isUrgent: false,
    workers: 2,
    duration: "45 days",
  },
  {
    id: "j3",
    title: "Carpenter – Interior Work",
    skill: "Carpenter",
    contractorName: "Skyline Infrastructure",
    location: "Dwarka",
    city: "Delhi",
    salary: 700,
    salaryType: "day",
    postedDaysAgo: 3,
    isVerified: true,
    isUrgent: false,
    workers: 4,
    duration: "60 days",
  },
  {
    id: "j4",
    title: "Plumber – Commercial Complex",
    skill: "Plumber",
    contractorName: "Premier Constructions",
    location: "T. Nagar",
    city: "Chennai",
    salary: 650,
    salaryType: "day",
    postedDaysAgo: 1,
    isVerified: false,
    isUrgent: true,
    workers: 2,
    duration: "30 days",
  },
  {
    id: "j5",
    title: "Civil Supervisor – Apartment",
    skill: "Civil Sup.",
    contractorName: "Metro Build Corp",
    location: "Banjara Hills",
    city: "Hyderabad",
    salary: 28000,
    salaryType: "month",
    postedDaysAgo: 4,
    isVerified: true,
    isUrgent: false,
    workers: 1,
    duration: "6 months",
  },
  {
    id: "j6",
    title: "Painter – Villa Project",
    skill: "Painter",
    contractorName: "Royal Homes Pvt Ltd",
    location: "Kalyani Nagar",
    city: "Pune",
    salary: 550,
    salaryType: "day",
    postedDaysAgo: 2,
    isVerified: true,
    isUrgent: false,
    workers: 5,
    duration: "20 days",
  },
  {
    id: "j7",
    title: "Steel Fixer – High Rise",
    skill: "Steel Fixer",
    contractorName: "Apex Structures",
    location: "Salt Lake",
    city: "Kolkata",
    salary: 800,
    salaryType: "day",
    postedDaysAgo: 0,
    isVerified: true,
    isUrgent: true,
    workers: 8,
    duration: "4 months",
  },
  {
    id: "j8",
    title: "Tile Worker – Hotel Interior",
    skill: "Tile Worker",
    contractorName: "Smart City Works",
    location: "SG Highway",
    city: "Ahmedabad",
    salary: 600,
    salaryType: "day",
    postedDaysAgo: 5,
    isVerified: true,
    isUrgent: false,
    workers: 3,
    duration: "25 days",
  },
];

export const WORKERS: Worker[] = [
  {
    id: "w1",
    name: "Raju Kumar",
    skill: "Mason",
    skills: ["Mason", "Tile Work", "Plastering"],
    experience: 8,
    location: "Andheri East",
    city: "Mumbai",
    dailyRate: 700,
    rating: 4.8,
    reviews: 47,
    jobsDone: 52,
    isVerified: true,
    isAvailable: true,
    languages: ["Hindi", "Marathi"],
  },
  {
    id: "w2",
    name: "Mohan Das",
    skill: "Electrician",
    skills: ["Electrician", "Wireman", "Panel Work"],
    experience: 5,
    location: "Marathahalli",
    city: "Bengaluru",
    dailyRate: 850,
    rating: 4.6,
    reviews: 31,
    jobsDone: 38,
    isVerified: true,
    isAvailable: true,
    languages: ["Kannada", "Telugu", "Hindi"],
  },
  {
    id: "w3",
    name: "Suresh Singh",
    skill: "Plumber",
    skills: ["Plumber", "Sanitary", "Pipeline"],
    experience: 3,
    location: "Rohini",
    city: "Delhi",
    dailyRate: 600,
    rating: 4.4,
    reviews: 18,
    jobsDone: 22,
    isVerified: false,
    isAvailable: true,
    languages: ["Hindi", "Punjabi"],
  },
  {
    id: "w4",
    name: "Ramesh Nair",
    skill: "Carpenter",
    skills: ["Carpenter", "Furniture", "Flooring"],
    experience: 12,
    location: "Vytila",
    city: "Kochi",
    dailyRate: 900,
    rating: 4.9,
    reviews: 83,
    jobsDone: 91,
    isVerified: true,
    isAvailable: false,
    languages: ["Malayalam", "Tamil", "English"],
  },
  {
    id: "w5",
    name: "Vijay Patil",
    skill: "Painter",
    skills: ["Painter", "Texture", "Waterproofing"],
    experience: 6,
    location: "Shivajinagar",
    city: "Pune",
    dailyRate: 550,
    rating: 4.5,
    reviews: 29,
    jobsDone: 34,
    isVerified: true,
    isAvailable: true,
    languages: ["Marathi", "Hindi"],
  },
  {
    id: "w6",
    name: "Arun Selvam",
    skill: "Steel Fixer",
    skills: ["Steel Fixer", "Scaffolding", "Formwork"],
    experience: 9,
    location: "Guindy",
    city: "Chennai",
    dailyRate: 780,
    rating: 4.7,
    reviews: 41,
    jobsDone: 48,
    isVerified: true,
    isAvailable: true,
    languages: ["Tamil", "Telugu"],
  },
];

export const CONTRACTORS: Contractor[] = [
  {
    id: "c1",
    name: "Rajesh Sharma",
    company: "Rajesh Builders",
    city: "Mumbai",
    rating: 4.7,
    reviews: 89,
    projectsDone: 45,
    specialties: ["Residential", "Commercial", "Interior"],
    isVerified: true,
    minBudget: 500000,
    maxBudget: 5000000,
    yearsActive: 12,
  },
  {
    id: "c2",
    name: "Sunil Murthy",
    company: "Green Homes Construction",
    city: "Bengaluru",
    rating: 4.8,
    reviews: 67,
    projectsDone: 32,
    specialties: ["Green Building", "Residential", "Renovation"],
    isVerified: true,
    minBudget: 800000,
    maxBudget: 8000000,
    yearsActive: 8,
  },
  {
    id: "c3",
    name: "Harpreet Bedi",
    company: "Skyline Infrastructure",
    city: "Delhi",
    rating: 4.5,
    reviews: 112,
    projectsDone: 67,
    specialties: ["High Rise", "Commercial", "Industrial"],
    isVerified: true,
    minBudget: 2000000,
    maxBudget: 50000000,
    yearsActive: 18,
  },
  {
    id: "c4",
    name: "Karthik Rajan",
    company: "Premier Constructions",
    city: "Chennai",
    rating: 4.6,
    reviews: 54,
    projectsDone: 28,
    specialties: ["Residential", "Apartments"],
    isVerified: true,
    minBudget: 300000,
    maxBudget: 3000000,
    yearsActive: 7,
  },
  {
    id: "c5",
    name: "Venkat Reddy",
    company: "Metro Build Corp",
    city: "Hyderabad",
    rating: 4.9,
    reviews: 143,
    projectsDone: 89,
    specialties: ["Luxury", "Commercial", "IT Parks"],
    isVerified: true,
    minBudget: 5000000,
    maxBudget: 100000000,
    yearsActive: 22,
  },
];

export const APPLICATIONS = [
  {
    id: "a1",
    jobTitle: "Senior Mason Required",
    company: "Rajesh Builders",
    city: "Mumbai",
    salary: 750,
    salaryType: "day" as const,
    appliedDaysAgo: 2,
    status: "pending" as const,
  },
  {
    id: "a2",
    jobTitle: "Steel Fixer – High Rise",
    company: "Apex Structures",
    city: "Kolkata",
    salary: 800,
    salaryType: "day" as const,
    appliedDaysAgo: 5,
    status: "viewed" as const,
  },
  {
    id: "a3",
    jobTitle: "Electrician – Residential Project",
    company: "Green Homes Construction",
    city: "Bengaluru",
    salary: 900,
    salaryType: "day" as const,
    appliedDaysAgo: 8,
    status: "shortlisted" as const,
  },
  {
    id: "a4",
    jobTitle: "Tile Worker – Hotel Interior",
    company: "Smart City Works",
    city: "Ahmedabad",
    salary: 600,
    salaryType: "day" as const,
    appliedDaysAgo: 12,
    status: "rejected" as const,
  },
];
