require('dotenv').config({ path: '/Users/mahindrachoudhary/UniHub/backend/.env' });
const mongoose = require('mongoose');
const User = require('/Users/mahindrachoudhary/UniHub/backend/models/User');
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const admin = await User.findOne({ role: 'admin' }).lean();
  console.log(JSON.stringify({ email: admin.email, role: admin.role, adminRole: admin.adminRole, permissions: admin.permissions, name: admin.name }, null, 2));
  await mongoose.disconnect();
})();
