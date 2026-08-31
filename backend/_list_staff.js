require('dotenv').config();
require('./config/db');
const User = require('./models/User');
setTimeout(async () => {
  const staff = await User.find({ role: 'staff' }).select('name email staffPosition staffDepartment').lean();
  staff.forEach(u => console.log(u._id.toString(), '|', u.staffPosition, '|', u.name, '|', u.email));
  process.exit(0);
}, 1500);
