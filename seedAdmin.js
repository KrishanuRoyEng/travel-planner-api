// Run with: npm run seed:admin
// Registration only creates customers, so this is how we get the first admin.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');

const seedAdmin = async () => {
  await connectDB();

  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();

  const existing = await User.findOne({ email });
  if (existing) {
    console.log('Admin already exists with this email, nothing to do.');
    await mongoose.disconnect();
    return;
  }

  await User.create({
    name: process.env.ADMIN_NAME || 'Super Admin',
    email,
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
    role: 'admin'
  });

  console.log(`Admin created: ${email}`);
  await mongoose.disconnect();
};

seedAdmin().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});
