const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title:            { type: String, required: true },
  date:             { type: String, required: true },
  time:             { type: String, default: '' },
  type:             { type: String, enum: ['Webinar','Convention','Workshop','Campaign','Seminar','Summit'], default: 'Webinar' },
  location:         { type: String, default: '' },
  description:      { type: String, default: '' },
  image:            { type: String, default: '' },
  registrationLink: { type: String, default: '#' },
  status:           { type: String, enum: ['upcoming','past'], default: 'upcoming' },
  folder:           { type: String, default: '' },   // Folder _id as string; '' = unfiled
}, { timestamps: true });

// Keep "upcoming"/"past" in step with the date (dates are stored as YYYY-MM-DD strings).
// Throttled so it runs at most once every few minutes.
let lastSync = 0;
eventSchema.statics.syncStatus = async function (force) {
  if (!force && Date.now() - lastSync < 5 * 60 * 1000) return;
  lastSync = Date.now();
  const d = new Date();
  const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  await Promise.all([
    this.updateMany({ status: 'upcoming', date: { $lt: today } }, { status: 'past' }),
    this.updateMany({ status: 'past', date: { $gte: today } }, { status: 'upcoming' })
  ]);
};

module.exports = mongoose.model('Event', eventSchema);
