const mongoose = require('mongoose');
require('dotenv').config();

// Assuming models are in UniHub/backend/models
const User = require('./models/User');
const bcrypt = require('bcryptjs');

const checkUser = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/unihub');
        
        console.log("Connected to DB");
        
        // Find by email or personalEmail or name matching mahindra
        const users = await User.find({
            $or: [
                { role: 'faculty', facultyPosition: 'HOD' },
                { email: /lakshyaraj/i }
            ]
        });
        
        console.log(`Found ${users.length} users matching criteria.`);
        for (const u of users) {
            console.log(`ID: ${u._id}`);
            console.log(`Name: ${u.name}`);
            console.log(`Role: ${u.role}`);
            console.log(`Email: ${u.email}`);
            console.log(`DOB: ${u.dob ? u.dob : 'N/A'}`);
            console.log(`Hashed Password: ${u.password}`);
            const testPassword = u.name === 'Mahindra Choudhary' ? '21072004' : '03071989';
            const isMatch = await bcrypt.compare(testPassword, u.password);
            console.log(`Password '${testPassword}' matches: ${isMatch}`);
            console.log(`Personal Email: ${u.personalEmail ? u.personalEmail : 'N/A'}`);
            console.log(`Admin ID: ${u.adminId ? u.adminId : 'N/A'}`);
            console.log("-----------------------");
        }
        
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkUser();
