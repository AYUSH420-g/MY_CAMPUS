import User from '../models/User.js';
import MarketplaceItem from '../models/MarketplaceItem.js';
import LostFoundItem from '../models/LostFoundItem.js';

export const seedDatabase = async () => {
  // Automatically migrate legacy Western demo records if present (e.g. persistent Atlas DB)
  const legacyUsers = await User.find({
    email: { $in: ['alex@campus.edu', 'maya@campus.edu', 'jordan@campus.edu'] },
  });

  if (legacyUsers.length > 0) {
    console.log('[Seed] Migrating legacy demo accounts and items to Indian campus seed...');
    const legacyIds = legacyUsers.map((u) => u._id);
    await MarketplaceItem.deleteMany({ seller: { $in: legacyIds } });
    await LostFoundItem.deleteMany({ reporter: { $in: legacyIds } });
    await User.deleteMany({ _id: { $in: legacyIds } });
  }

  const existingUsers = await User.countDocuments();
  const hasIndianDemo = await User.exists({ email: 'aarav@campus.edu' });
  if (existingUsers > 0 && hasIndianDemo) {
    console.log('[Seed] Database already contains records. Skipping seed.');
    return;
  }

  console.log('[Seed] Seeding sample campus data...');

  // 1. Create Demo Indian Student Accounts
  const user1 = await User.create({
    name: 'Aarav Mehta',
    email: 'aarav@campus.edu',
    password: 'password123',
    campus: 'Dhirubhai Ambani University',
    studentId: 'DAU-2024-108',
    phone: '+91 98765 43210',
    avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Aarav%20Mehta&backgroundColor=059669',
  });

  const user2 = await User.create({
    name: 'Diya Patel',
    email: 'diya@campus.edu',
    password: 'password123',
    campus: 'Dhirubhai Ambani University',
    studentId: 'DAU-2025-214',
    phone: '+91 98123 45678',
    avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Diya%20Patel&backgroundColor=0d9488',
  });

  const user3 = await User.create({
    name: 'Rohan Deshmukh',
    email: 'rohan@campus.edu',
    password: 'password123',
    campus: 'Dhirubhai Ambani University',
    studentId: 'DAU-2023-076',
    phone: '+91 98234 56789',
    avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Rohan%20Deshmukh&backgroundColor=0284c7',
  });

  // 2. Create Marketplace Listings (Rentals and Purchases in INR)
  await MarketplaceItem.create([
    {
      title: 'Higher Engineering Mathematics (B.S. Grewal, 44th Ed)',
      description: 'Clean textbook in great condition. No pen marks inside. Essential for Engineering Maths I & II. Pick up near Resource Centre or Central Foyer.',
      category: 'Books',
      listingType: 'buy',
      price: 450,
      rentalPeriod: 'flat purchase',
      condition: 'Like New',
      location: 'Resource Centre / Central Foyer',
      campus: 'Dhirubhai Ambani University',
      images: [
        'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        email: 'aarav@campus.edu',
        phone: '+91 98765 43210',
        preferredMethod: 'Campus Meetup',
      },
      seller: user1._id,
      status: 'active',
      views: 42,
    },
    {
      title: 'Casio fx-991EX Classwiz Scientific Calculator',
      description: 'Rent for the whole semester! Crisp natural display, solar + battery backup, allowed in end-sem exams. Ideal for Signals, Maths, and Circuits courses.',
      category: 'Calculators & Tech',
      listingType: 'rent',
      price: 250,
      rentalPeriod: 'per semester',
      deposit: 500,
      condition: 'Gently Used',
      location: 'Academic Block 2',
      campus: 'Dhirubhai Ambani University',
      images: [
        'https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        email: 'diya@campus.edu',
        phone: '+91 98123 45678',
        preferredMethod: 'WhatsApp',
      },
      seller: user2._id,
      status: 'active',
      views: 78,
    },
    {
      title: 'Hostel Study Chair & Desk Cushion Set',
      description: 'Comfortable study chair for late-night coding and exam prep. Available for semester rental in Hostel Block B with refundable security deposit.',
      category: 'Dorm & Room Gear',
      listingType: 'rent',
      price: 600,
      rentalPeriod: 'per semester',
      deposit: 1000,
      condition: 'Like New',
      location: 'Hostel Block B',
      campus: 'Dhirubhai Ambani University',
      images: [
        'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        email: 'rohan@campus.edu',
        phone: '+91 98234 56789',
        preferredMethod: 'Campus Meetup',
      },
      seller: user3._id,
      status: 'active',
      views: 115,
    },
    {
      title: 'Lab Coat, Safety Goggles & Molecular Model Kit',
      description: 'Complete lab kit with crisp cotton lab coat (Size M), anti-fog goggles, and 240-piece molecular kit. Saves over ₹1,200 compared to retail!',
      category: 'Lab & Stationery',
      listingType: 'buy',
      price: 350,
      rentalPeriod: 'flat purchase',
      condition: 'Brand New',
      location: 'CEP Lab Wing',
      campus: 'Dhirubhai Ambani University',
      images: [
        'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        email: 'aarav@campus.edu',
        phone: '+91 98765 43210',
        preferredMethod: 'Campus Meetup',
      },
      seller: user1._id,
      status: 'active',
      views: 31,
    },
    {
      title: 'Wooden Hostel Study Table & Chair',
      description: 'Sturdy study setup, barely used for one semester. Great for hostel rooms; pick up near Hostel Block K gate.',
      category: 'Dorm & Room Gear',
      listingType: 'rent',
      price: 300,
      rentalPeriod: 'per semester',
      deposit: 400,
      condition: 'Gently Used',
      location: 'Hostel Block K',
      campus: 'Dhirubhai Ambani University',
      images: [
        'https://images.unsplash.com/photo-1592078615290-033ee584e267?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        email: 'diya@campus.edu',
        phone: '+91 98123 45678',
        preferredMethod: 'Campus Meetup',
      },
      seller: user2._id,
      status: 'active',
      views: 54,
    },
    {
      title: 'Portronics 65W GaN Fast Charger & 2x USB-C Cables',
      description: 'Charges both laptop and phone simultaneously. Compact Indian plug GaN adapter. Selling because I upgraded to a desktop hub.',
      category: 'Electronics',
      listingType: 'buy',
      price: 499,
      rentalPeriod: 'flat purchase',
      condition: 'Like New',
      location: 'Student Canteen / SAC',
      campus: 'Dhirubhai Ambani University',
      images: [
        'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        email: 'rohan@campus.edu',
        phone: '+91 98234 56789',
        preferredMethod: 'Campus Meetup',
      },
      seller: user3._id,
      status: 'active',
      views: 63,
    },
  ]);

  // 3. Create Lost & Found Reports (with distinct non-identical images per side)
  await LostFoundItem.create([
    // Pair 1: Casio Calculator in Resource Centre
    {
      type: 'lost',
      title: 'Casio fx-991EX Scientific Calculator',
      description: 'Lost my black Casio fx-991EX scientific calculator. It has a blue ISRO sticker on the sliding cover and initials A.M. etched lightly on the back.',
      category: 'Calculators',
      location: 'Resource Centre 2nd Floor Quiet Study Area',
      campus: 'Dhirubhai Ambani University',
      dateOccurred: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      identifyingMarks: 'Blue ISRO sticker on sliding back cover, small scratch near battery slot',
      tags: ['calculator', 'casio', 'fx-991ex', 'scientific', 'resource', 'centre', 'black'],
      images: [
        'https://images.unsplash.com/photo-1648201637025-1c77b9be3013?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        name: 'Aarav Mehta',
        email: 'aarav@campus.edu',
        phone: '+91 98765 43210',
        notes: 'Need it urgently for Thursday mid-sem exam!',
      },
      reporter: user1._id,
      status: 'open',
    },
    {
      type: 'found',
      title: 'Found Black Casio Scientific Calculator with Blue Sticker',
      description: 'Found a black Casio fx-991EX scientific calculator left behind on a study desk near the printer station in Resource Centre.',
      category: 'Calculators',
      location: 'Resource Centre 2nd Floor near Printer Station',
      campus: 'Dhirubhai Ambani University',
      dateOccurred: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      identifyingMarks: 'Sliding cover has a blue sticker, working solar panel',
      tags: ['casio', 'fx-991ex', 'calculator', 'resource', 'centre', 'blue', 'printer'],
      images: [
        'https://images.unsplash.com/photo-1707902665498-a202981fb5ac?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        name: 'Rohan Deshmukh',
        email: 'rohan@campus.edu',
        phone: '+91 98234 56789',
        notes: 'Submitted at the Resource Centre front desk, or message me directly.',
      },
      reporter: user3._id,
      status: 'open',
    },

    // Pair 2: Milton Thermosteel Bottle in Lecture Theatre
    {
      type: 'lost',
      title: 'Navy Blue 1L Milton Thermosteel Bottle',
      description: 'Left my navy blue Milton Thermosteel insulated water bottle after Electronics lecture. Has a yellow campus fest sticker on the side.',
      category: 'Bottles & Containers',
      location: 'Lecture Theatre 2 Physics Wing',
      campus: 'Dhirubhai Ambani University',
      dateOccurred: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      identifyingMarks: 'Navy blue matte finish, yellow Synapse fest sticker, slight dent on base',
      tags: ['milton', 'thermosteel', 'bottle', 'navy', 'blue', 'stickers', 'lecture'],
      images: [
        'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        name: 'Diya Patel',
        email: 'diya@campus.edu',
        phone: '+91 98123 45678',
      },
      reporter: user2._id,
      status: 'open',
    },
    {
      type: 'found',
      title: 'Found Navy Blue Milton Water Bottle',
      description: 'Found a 1L navy blue Milton Thermosteel bottle with a yellow sticker on the corridor bench outside Lecture Theatre 2.',
      category: 'Bottles & Containers',
      location: 'Lecture Theatre 2 Corridor Bench',
      campus: 'Dhirubhai Ambani University',
      dateOccurred: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      identifyingMarks: 'Yellow fest sticker, steel screw cap',
      tags: ['milton', 'thermosteel', 'bottle', 'navy', 'blue', 'lecture', 'bench'],
      images: [
        'https://images.unsplash.com/photo-1795255807041-a06e51b40f42?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        name: 'Rohan Deshmukh',
        email: 'rohan@campus.edu',
        phone: '+91 98234 56789',
      },
      reporter: user3._id,
      status: 'open',
    },

    // Pair 3: OnePlus Buds Pro in Student Canteen
    {
      type: 'lost',
      title: 'OnePlus Buds Pro White Charging Case',
      description: 'Lost my white OnePlus wireless earbuds charging case during lunch break. Might have slipped out of my hoodie pocket at the canteen table.',
      category: 'Electronics & Gadgets',
      location: 'Student Canteen Cafeteria Booths',
      campus: 'Dhirubhai Ambani University',
      dateOccurred: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      identifyingMarks: 'Initials "D.P." written inside the lid with fine marker',
      tags: ['oneplus', 'earbuds', 'white', 'canteen', 'cafeteria'],
      images: [
        'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        name: 'Diya Patel',
        email: 'diya@campus.edu',
        phone: '+91 98123 45678',
      },
      reporter: user2._id,
      status: 'open',
    },
    {
      type: 'found',
      title: 'Found White OnePlus Earbuds Case in Canteen',
      description: 'Found a white wireless earbuds charging case near the corner seating in the Student Canteen.',
      category: 'Electronics & Gadgets',
      location: 'Student Canteen Dining Corner',
      campus: 'Dhirubhai Ambani University',
      dateOccurred: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      identifyingMarks: 'White case with initials inside the lid',
      tags: ['oneplus', 'earbuds', 'case', 'canteen', 'dining'],
      images: [
        'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80',
      ],
      contactInfo: {
        name: 'Aarav Mehta',
        email: 'aarav@campus.edu',
        phone: '+91 98765 43210',
      },
      reporter: user1._id,
      status: 'open',
    },
  ]);

  console.log('[Seed] Database successfully seeded with 3 users, 6 marketplace items, and 6 lost & found items (3 auto-matchable pairs)!');
};
