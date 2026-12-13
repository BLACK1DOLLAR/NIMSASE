const mongoose = require('mongoose');

const folderSchema = new mongoose.Schema({
  section: { type: String, required: true, enum: ['events','news','bulletins','gallery','schools','acknowledgement','executives'] },
  parent:  { type: String, default: '' },   // executives only: the category key, e.g. 'rec'
  name:    { type: String, required: true, trim: true },
  linkKind:  { type: String, enum: ['', 'school', 'event'], default: '' },
  linkRef:   { type: String, default: '' },   // Institution or Event _id as string
  linkLabel: { type: String, default: '' },   // cached display text (school acronym or event title)
  order:   { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Folder', folderSchema);
