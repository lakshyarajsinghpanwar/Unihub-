const mongoose = require('mongoose');
const { ensureDefaultDocumentRequirements } = require('../utils/documentRequirementDefaults');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await ensureDefaultDocumentRequirements();
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
