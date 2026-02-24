const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['student', 'faculty', 'staff', 'admin'], default: 'student' },
});

const User = mongoose.model('User', UserSchema);

const checkUser = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        const email = 'mahindra@university.edu';
        let user = await User.findOne({ email });

        if (user) {
            console.log('User found:', user);
            // Reset password to be sure (plain text, let model hash it)
            user.password = '21072004';
            await user.save();
            console.log('Password reset to 21072004');
        } else {
            console.log('User not found. Creating...');
            user = new User({
                name: 'Mahindra Choudhary',
                email: email,
                password: '21072004', // Plain text
                role: 'student'
            });
            await user.save();
            console.log('User created successfully');
        }
        process.exit();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
};

checkUser();
