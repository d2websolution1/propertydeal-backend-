// models/Location.js
import mongoose from 'mongoose';
import { applyMongoPlugin } from '../config/mongoPlugin.js';

const locationSchema = new mongoose.Schema({
  city: {
    type: String,
    required: true,
    trim: true,
  },
  state: {
    type: String,
    default: 'Rajasthan',
    trim: true,
  },
  areas: {
    type: [String],
    default: [],
  },
  townships: {
    type: [String],
    default: [],
  },
  subAreas: {
    type: [String],
    default: [],
  },
  // Optional Admin mapping: { [areaName]: [subAreaName1, subAreaName2, ...] }
  areaSubAreas: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  // Optional Admin mapping: { [subAreaName]: [townshipName1, townshipName2, ...] }
  subAreaTownships: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  isPopular: {
    type: Boolean,
    default: true,
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
  },
  order: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
  collection: 'locations',
});

applyMongoPlugin(locationSchema);

const Location = mongoose.models.Location || mongoose.model('Location', locationSchema);
export default Location;
