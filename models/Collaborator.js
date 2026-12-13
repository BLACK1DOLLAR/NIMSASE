const mongoose = require('mongoose');

const collaboratorSchema = new mongoose.Schema({
  name:  { type: String, required: true, trim: true },
  role:  { type: String, default: '' },   // e.g. "Web Developer", "Content Lead"
  bio:   { type: String, default: '' },
  photo: { type: String, default: '' },
  order: { type: Number, default: 0 },
  folder: { type: String, default: '' },   // Folder _id as string; '' = unfiled
}, { timestamps: true });

module.exports = mongoose.model('Collaborator', collaboratorSchema);
